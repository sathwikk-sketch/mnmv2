import { useCallback, useEffect, useState } from "react";
import { Edit2, Plus, Trash2, X } from "lucide-react";
import { apiRequest, resolveMediaUrl } from "../../api/client";
import { useCatalog } from "../../context/CatalogContext";
import { useToast } from "../../context/ToastContext";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { usePageTitle } from "../../utils/usePageTitle";

const EMPTY_CAT = {
  name: "",
  image: "",
  displayOrder: 0,
  isEnabled: true,
};

export function AdminCategoriesPage() {
  usePageTitle("Categories — Midnight Monk Admin", "Manage food categories.");
  const { refreshCatalog } = useCatalog();
  const { showToast } = useToast();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_CAT);
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest("/admin/categories");
      setCategories(data.categories || []);
    } catch (err) {
      showToast(err.message || "Failed to load categories.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_CAT, displayOrder: categories.length + 1 });
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({
      name: cat.name || "",
      image: cat.image || "",
      displayOrder: cat.displayOrder ?? 0,
      isEnabled: Boolean(cat.isEnabled),
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiRequest("/admin/uploads", {
        method: "POST",
        body: fd,
        isFormData: true,
      });
      setForm((p) => ({ ...p, image: res.url }));
      showToast("Category image uploaded.");
    } catch (err) {
      showToast(err.message || "Upload failed.", "error");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        displayOrder: Number(form.displayOrder) || 0,
      };
      if (editing) {
        await apiRequest(`/admin/categories/${editing.id}`, {
          method: "PUT",
          body: payload,
        });
        showToast("Category updated.");
      } else {
        await apiRequest("/admin/categories", {
          method: "POST",
          body: payload,
        });
        showToast("Category created.");
      }
      setModalOpen(false);
      await loadCategories();
      refreshCatalog();
    } catch (err) {
      showToast(err.message || "Failed to save category.", "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleEnabled = async (cat) => {
    try {
      await apiRequest(`/admin/categories/${cat.id}`, {
        method: "PUT",
        body: { isEnabled: !cat.isEnabled },
      });
      showToast(`Category '${cat.name}' ${!cat.isEnabled ? "enabled" : "disabled"}.`);
      await loadCategories();
      refreshCatalog();
    } catch (err) {
      showToast(err.message || "Failed to update category.", "error");
    }
  };

  const handleDelete = async () => {
    if (!confirmTarget) return;
    setSaving(true);
    try {
      await apiRequest(`/admin/categories/${confirmTarget.id}`, { method: "DELETE" });
      showToast("Category deleted.");
      setConfirmTarget(null);
      await loadCategories();
      refreshCatalog();
    } catch (err) {
      showToast(err.message || "Cannot delete category.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Category Management</h1>
          <p className="admin-page-sub">
            Create, reorder, enable, or disable menu categories shown on the website.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
          <Plus size={16} />
          Add Category
        </button>
      </div>

      <div className="admin-panel">
        {loading ? (
          <div className="admin-panel-body">Loading categories...</div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Category</th>
                  <th>Items</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td className="mono">{cat.displayOrder}</td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        {cat.image && (
                          <img
                            src={resolveMediaUrl(cat.image)}
                            alt=""
                            className="table-thumb"
                          />
                        )}
                        <span style={{ fontWeight: 600 }}>{cat.name}</span>
                      </div>
                    </td>
                    <td className="mono">{cat.menuItemCount ?? 0}</td>
                    <td>
                      <button
                        type="button"
                        className={`status-badge ${cat.isEnabled ? "is-success" : "is-danger"}`}
                        onClick={() => toggleEnabled(cat)}
                      >
                        {cat.isEnabled ? "Enabled" : "Disabled"}
                      </button>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => openEdit(cat)}
                          aria-label={`Edit ${cat.name}`}
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn is-danger"
                          onClick={() => setConfirmTarget(cat)}
                          aria-label={`Delete ${cat.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal-card is-sm" role="dialog" aria-modal="true" aria-label="Category form">
            <div className="modal-head">
              <h2 className="modal-title">{editing ? "Edit Category" : "Add Category"}</h2>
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
                <div className="admin-field">
                  <label htmlFor="cat-name">Category Name *</label>
                  <input
                    id="cat-name"
                    className="admin-input"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="cat-order">Display Order</label>
                  <input
                    id="cat-order"
                    type="number"
                    min="0"
                    className="admin-input"
                    value={form.displayOrder}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, displayOrder: e.target.value }))
                    }
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="cat-image">Image URL or Upload (Optional)</label>
                  <input
                    id="cat-image"
                    className="admin-input"
                    value={form.image}
                    onChange={(e) => setForm((p) => ({ ...p, image: e.target.value }))}
                  />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageUpload}
                    style={{ fontSize: "0.75rem", marginTop: 4 }}
                  />
                </div>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.isEnabled}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isEnabled: e.target.checked }))
                    }
                  />
                  Enabled on public menu
                </label>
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
                  {saving ? "Saving..." : "Save Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Delete Category"
        message={`Delete category "${confirmTarget?.name}"? Categories with menu items cannot be deleted until items are moved or removed.`}
        confirmLabel="Delete"
        busy={saving}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
