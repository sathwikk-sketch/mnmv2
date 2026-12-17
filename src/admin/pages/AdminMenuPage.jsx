import { useCallback, useEffect, useMemo, useState } from "react";
import { Edit2, Plus, Trash2, X } from "lucide-react";
import { apiRequest, resolveMediaUrl } from "../../api/client";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { useCatalog } from "../../context/CatalogContext";
import { useToast } from "../../context/ToastContext";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { formatPrice } from "../../utils/whatsapp";
import { usePageTitle } from "../../utils/usePageTitle";

const EMPTY_ITEM = {
  name: "",
  description: "",
  kitchenId: "",
  categoryId: "",
  image: "/images/meal-butter-chicken.webp",
  sellingPrice: "",
  discountedPrice: "",
  stockCount: "",
  lowStockThreshold: 5,
  prepTimeMinutes: 20,
  displayOrder: 0,
  isVeg: false,
  isFeatured: false,
  available: true,
};

export function AdminMenuPage() {
  usePageTitle("Menu & Prices — Midnight Monk Admin", "Manage dishes, prices, and stock.");
  const { user } = useAdminAuth();
  const { refreshCatalog } = useCatalog();
  const { showToast } = useToast();

  const [items, setItems] = useState([]);
  const [kitchens, setKitchens] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [filterKitchen, setFilterKitchen] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterStock, setFilterStock] = useState("all");

  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkMode, setBulkMode] = useState("percent");
  const [bulkAmount, setBulkAmount] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_ITEM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [menuRes, kRes, cRes] = await Promise.all([
        apiRequest("/admin/menu"),
        apiRequest("/admin/kitchens"),
        apiRequest("/admin/categories"),
      ]);
      setItems(menuRes.items || []);
      setKitchens(kRes.kitchens || []);
      setCategories(cRes.categories || []);
    } catch (err) {
      showToast(err.message || "Failed to load menu catalog.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filterKitchen && item.kitchenId !== filterKitchen) return false;
      if (filterCategory && item.categoryId !== filterCategory) return false;
      if (filterStock === "available" && !item.available) return false;
      if (filterStock === "soldout" && item.available) return false;
      if (
        filterStock === "low" &&
        !(
          item.stockCount !== null &&
          item.stockCount !== undefined &&
          item.stockCount <= (item.lowStockThreshold ?? 5)
        )
      ) {
        return false;
      }
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !(item.kitchenName || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, search, filterKitchen, filterCategory, filterStock]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    const visibleIds = filteredItems.map((i) => i.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : visibleIds);
  };

  const handleBulkPrice = async () => {
    const num = Number(bulkAmount);
    if (!selectedIds.length || !num) {
      showToast("Select items and enter a non-zero price adjustment.", "info");
      return;
    }
    setBulkBusy(true);
    try {
      const res = await apiRequest("/admin/menu/bulk-price", {
        method: "POST",
        body: { itemIds: selectedIds, mode: bulkMode, amount: num },
      });
      showToast(`Updated prices for ${res.updatedCount} item(s).`);
      setSelectedIds([]);
      setBulkAmount("");
      await loadAll();
      refreshCatalog();
    } catch (err) {
      showToast(err.message || "Bulk update failed.", "error");
    } finally {
      setBulkBusy(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_ITEM,
      kitchenId: user?.assignedKitchenId || kitchens[0]?.id || "",
      categoryId: categories[0]?.id || "",
      displayOrder: items.length + 1,
    });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name || "",
      description: item.description || "",
      kitchenId: item.kitchenId || "",
      categoryId: item.categoryId || "",
      image: item.image || "",
      sellingPrice: item.sellingPrice ?? "",
      discountedPrice: item.discountedPrice ?? "",
      stockCount: item.stockCount ?? "",
      lowStockThreshold: item.lowStockThreshold ?? 5,
      prepTimeMinutes: item.prepTimeMinutes ?? 20,
      displayOrder: item.displayOrder ?? 0,
      isVeg: Boolean(item.isVeg),
      isFeatured: Boolean(item.isFeatured),
      available: Boolean(item.available),
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiRequest("/admin/uploads", {
        method: "POST",
        body: fd,
        isFormData: true,
      });
      setForm((p) => ({ ...p, image: res.url }));
      showToast("Dish image uploaded.");
    } catch (err) {
      showToast(err.message || "Image upload failed.", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        sellingPrice: Number(form.sellingPrice),
        discountedPrice:
          form.discountedPrice === "" || form.discountedPrice === null
            ? null
            : Number(form.discountedPrice),
        stockCount:
          form.stockCount === "" || form.stockCount === null
            ? null
            : Number(form.stockCount),
        lowStockThreshold: Number(form.lowStockThreshold) || 0,
        prepTimeMinutes: Number(form.prepTimeMinutes) || 20,
        displayOrder: Number(form.displayOrder) || 0,
      };
      if (editing) {
        await apiRequest(`/admin/menu/${editing.id}`, {
          method: "PUT",
          body: payload,
        });
        showToast("Menu item updated.");
      } else {
        await apiRequest("/admin/menu", {
          method: "POST",
          body: payload,
        });
        showToast("Menu item added.");
      }
      setModalOpen(false);
      await loadAll();
      refreshCatalog();
    } catch (err) {
      showToast(err.message || "Failed to save dish.", "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailability = async (item) => {
    try {
      await apiRequest(`/admin/menu/${item.id}`, {
        method: "PUT",
        body: { available: !item.available },
      });
      showToast(
        `${item.name} marked as ${!item.available ? "Available" : "Sold Out"}.`
      );
      await loadAll();
      refreshCatalog();
    } catch (err) {
      showToast(err.message || "Update failed.", "error");
    }
  };

  const handleDelete = async () => {
    if (!confirmTarget) return;
    setSaving(true);
    try {
      await apiRequest(`/admin/menu/${confirmTarget.id}`, { method: "DELETE" });
      showToast("Menu item deleted.");
      setConfirmTarget(null);
      await loadAll();
      refreshCatalog();
    } catch (err) {
      showToast(err.message || "Failed to delete item.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Menu, Prices &amp; Inventory</h1>
          <p className="admin-page-sub">
            Changes sync immediately to the live customer menu and checkout validation.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
          <Plus size={16} />
          Add Dish
        </button>
      </div>

      <div className="admin-toolbar">
        <input
          type="search"
          className="admin-input admin-search-input"
          placeholder="Search dish name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {user?.role === "master_admin" && (
          <select
            className="admin-select"
            value={filterKitchen}
            onChange={(e) => setFilterKitchen(e.target.value)}
          >
            <option value="">All Kitchens</option>
            {kitchens.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        )}
        <select
          className="admin-select"
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className="admin-select"
          value={filterStock}
          onChange={(e) => setFilterStock(e.target.value)}
        >
          <option value="all">All Availability</option>
          <option value="available">Available Only</option>
          <option value="soldout">Sold Out Only</option>
          <option value="low">Low Stock</option>
        </select>
      </div>

      {selectedIds.length > 0 && (
        <div
          className="notice-banner"
          style={{ marginBottom: 16, alignItems: "center", flexWrap: "wrap" }}
        >
          <span>
            <strong>{selectedIds.length}</strong> item(s) selected for bulk price update:
          </span>
          <select
            className="admin-select"
            value={bulkMode}
            onChange={(e) => setBulkMode(e.target.value)}
          >
            <option value="percent">% Change (e.g. 10 or -10)</option>
            <option value="fixed">Fixed ₹ Change (e.g. 20 or -15)</option>
          </select>
          <input
            type="number"
            className="admin-input"
            style={{ width: 130 }}
            placeholder={bulkMode === "percent" ? "+/- %" : "+/- ₹"}
            value={bulkAmount}
            onChange={(e) => setBulkAmount(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleBulkPrice}
            disabled={bulkBusy}
          >
            {bulkBusy ? "Updating..." : "Apply Bulk Price"}
          </button>
        </div>
      )}

      <div className="admin-panel">
        {loading ? (
          <div className="admin-panel-body">Loading menu items...</div>
        ) : filteredItems.length === 0 ? (
          <div className="admin-panel-body">No menu items match your filters.</div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Select all visible dishes"
                      checked={
                        filteredItems.length > 0 &&
                        filteredItems.every((i) => selectedIds.includes(i.id))
                      }
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th>Dish</th>
                  <th>Kitchen / Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const lowStock =
                    item.stockCount !== null &&
                    item.stockCount !== undefined &&
                    item.stockCount <= (item.lowStockThreshold ?? 5);
                  return (
                    <tr key={item.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${item.name}`}
                          checked={selectedIds.includes(item.id)}
                          onChange={() => toggleSelect(item.id)}
                        />
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <img
                            src={resolveMediaUrl(item.image)}
                            alt=""
                            className="table-thumb"
                          />
                          <div>
                            <div style={{ fontWeight: 600 }}>
                              {item.name}{" "}
                              {item.isFeatured && (
                                <span className="status-badge is-warning" style={{ marginLeft: 4 }}>
                                  Popular
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                              {item.isVeg ? "Veg" : "Non-Veg"} &middot; {item.prepTimeMinutes}m &middot; Order #{item.displayOrder}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div>{item.kitchenName}</div>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                          {item.categoryName}
                        </div>
                      </td>
                      <td className="mono">
                        {item.discountedPrice ? (
                          <div>
                            <span style={{ color: "var(--accent)", fontWeight: 600 }}>
                              {formatPrice(item.discountedPrice)}
                            </span>{" "}
                            <span
                              style={{
                                textDecoration: "line-through",
                                color: "var(--text-muted)",
                                fontSize: "0.75rem",
                              }}
                            >
                              {formatPrice(item.sellingPrice)}
                            </span>
                          </div>
                        ) : (
                          formatPrice(item.sellingPrice)
                        )}
                      </td>
                      <td className="mono">
                        {item.stockCount === null || item.stockCount === undefined ? (
                          <span style={{ color: "var(--text-muted)" }}>Untracked</span>
                        ) : (
                          <span
                            className={`status-badge ${
                              item.stockCount === 0
                                ? "is-danger"
                                : lowStock
                                  ? "is-warning"
                                  : "is-info"
                            }`}
                          >
                            {item.stockCount} left
                          </span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`status-badge ${
                            item.available ? "is-success" : "is-danger"
                          }`}
                          onClick={() => toggleAvailability(item)}
                        >
                          {item.available ? "Available" : "Sold Out"}
                        </button>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit ${item.name}`}
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn is-danger"
                            onClick={() => setConfirmTarget(item)}
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal-card" role="dialog" aria-modal="true" aria-label="Menu item form">
            <div className="modal-head">
              <h2 className="modal-title">{editing ? "Edit Dish" : "Add New Dish"}</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="admin-form-grid">
                  <div className="admin-field is-full">
                    <label htmlFor="m-name">Dish Name *</label>
                    <input
                      id="m-name"
                      className="admin-input"
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="admin-field is-full">
                    <label htmlFor="m-desc">Description</label>
                    <textarea
                      id="m-desc"
                      className="admin-textarea"
                      rows={2}
                      value={form.description}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, description: e.target.value }))
                      }
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="m-kitchen">Kitchen *</label>
                    <select
                      id="m-kitchen"
                      className="admin-select"
                      value={form.kitchenId}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, kitchenId: e.target.value }))
                      }
                      disabled={user?.role === "kitchen_admin"}
                      required
                    >
                      {kitchens.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="admin-field">
                    <label htmlFor="m-category">Category *</label>
                    <select
                      id="m-category"
                      className="admin-select"
                      value={form.categoryId}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, categoryId: e.target.value }))
                      }
                      required
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="admin-field">
                    <label htmlFor="m-price">Selling Price (INR) *</label>
                    <input
                      id="m-price"
                      type="number"
                      min="1"
                      step="1"
                      className="admin-input"
                      value={form.sellingPrice}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, sellingPrice: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="m-discount">Discounted Price (Optional)</label>
                    <input
                      id="m-discount"
                      type="number"
                      min="1"
                      step="1"
                      className="admin-input"
                      placeholder="Leave blank if none"
                      value={form.discountedPrice}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, discountedPrice: e.target.value }))
                      }
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="m-stock">Stock Count (Blank = Unlimited)</label>
                    <input
                      id="m-stock"
                      type="number"
                      min="0"
                      className="admin-input"
                      value={form.stockCount}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, stockCount: e.target.value }))
                      }
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="m-low">Low Stock Warning At</label>
                    <input
                      id="m-low"
                      type="number"
                      min="0"
                      className="admin-input"
                      value={form.lowStockThreshold}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, lowStockThreshold: e.target.value }))
                      }
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="m-prep">Prep Time (Minutes)</label>
                    <input
                      id="m-prep"
                      type="number"
                      min="1"
                      className="admin-input"
                      value={form.prepTimeMinutes}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, prepTimeMinutes: e.target.value }))
                      }
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="m-order">Display Order</label>
                    <input
                      id="m-order"
                      type="number"
                      min="0"
                      className="admin-input"
                      value={form.displayOrder}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, displayOrder: e.target.value }))
                      }
                    />
                  </div>
                  <div className="admin-field is-full">
                    <label htmlFor="m-img">Food Image URL or Upload</label>
                    <input
                      id="m-img"
                      className="admin-input"
                      value={form.image}
                      onChange={(e) => setForm((p) => ({ ...p, image: e.target.value }))}
                    />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageUpload}
                      disabled={uploading}
                      style={{ fontSize: "0.75rem", marginTop: 4 }}
                    />
                  </div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={form.available}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, available: e.target.checked }))
                      }
                    />
                    Available for Ordering
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={form.isVeg}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, isVeg: e.target.checked }))
                      }
                    />
                    Vegetarian
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, isFeatured: e.target.checked }))
                      }
                    />
                    Featured / Popular
                  </label>
                </div>
              </div>

              <div className="modal-foot">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  {saving ? "Saving..." : "Save Dish"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Delete Menu Item"
        message={`Delete "${confirmTarget?.name}"? Existing historical orders will keep their original snapshot name and price.`}
        confirmLabel="Delete Dish"
        busy={saving}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
