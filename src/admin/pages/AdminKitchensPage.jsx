import { useCallback, useEffect, useState } from "react";
import { Edit2, PauseCircle, PlayCircle, Plus, Power, Trash2, X } from "lucide-react";
import { apiRequest, resolveMediaUrl } from "../../api/client";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { useCatalog } from "../../context/CatalogContext";
import { useToast } from "../../context/ToastContext";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { usePageTitle } from "../../utils/usePageTitle";

const EMPTY_FORM = {
  name: "",
  description: "",
  image: "/images/about-kitchen.webp",
  ownerName: "",
  phone: "",
  address: "",
  serviceArea: "",
  deliveryRadiusKm: 5,
  operatingHours: "10 PM – 6 AM",
  isOpen: true,
  isPaused: false,
  isActive: true,
};

export function AdminKitchensPage() {
  usePageTitle("Kitchens — Midnight Monk Admin", "Manage Midnight Monk kitchens.");
  const { user } = useAdminAuth();
  const { refreshCatalog } = useCatalog();
  const { showToast } = useToast();

  const isMaster = user?.role === "master_admin";

  const [kitchens, setKitchens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const loadKitchens = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest("/admin/kitchens");
      setKitchens(data.kitchens || []);
    } catch (err) {
      showToast(err.message || "Failed to load kitchens.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadKitchens();
  }, [loadKitchens]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (k) => {
    setEditing(k);
    setForm({
      name: k.name || "",
      description: k.description || "",
      image: k.image || "",
      ownerName: k.ownerName || "",
      phone: k.phone || "",
      address: k.address || "",
      serviceArea: k.serviceArea || "",
      deliveryRadiusKm: k.deliveryRadiusKm ?? 5,
      operatingHours: k.operatingHours || "10 PM – 6 AM",
      isOpen: Boolean(k.isOpen),
      isPaused: Boolean(k.isPaused),
      isActive: Boolean(k.isActive),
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
      setForm((prev) => ({ ...prev, image: res.url }));
      showToast("Kitchen image uploaded.");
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
      if (editing) {
        await apiRequest(`/admin/kitchens/${editing.id}`, {
          method: "PUT",
          body: form,
        });
        showToast("Kitchen updated.");
      } else {
        await apiRequest("/admin/kitchens", {
          method: "POST",
          body: form,
        });
        showToast("Kitchen created.");
      }
      setModalOpen(false);
      await loadKitchens();
      refreshCatalog();
    } catch (err) {
      showToast(err.message || "Failed to save kitchen.", "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (kitchen, field) => {
    try {
      await apiRequest(`/admin/kitchens/${kitchen.id}`, {
        method: "PUT",
        body: { [field]: !kitchen[field] },
      });
      showToast(
        field === "isOpen"
          ? `${kitchen.name} is now ${!kitchen.isOpen ? "Open" : "Closed"}.`
          : `${kitchen.name} ${!kitchen.isPaused ? "paused" : "resumed"}.`
      );
      await loadKitchens();
      refreshCatalog();
    } catch (err) {
      showToast(err.message || "Failed to update kitchen status.", "error");
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmTarget) return;
    setSaving(true);
    try {
      const res = await apiRequest(`/admin/kitchens/${confirmTarget.id}`, {
        method: "DELETE",
      });
      showToast(res.message || "Kitchen updated.");
      setConfirmTarget(null);
      await loadKitchens();
      refreshCatalog();
    } catch (err) {
      showToast(err.message || "Action failed.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Kitchen Management</h1>
          <p className="admin-page-sub">
            Manage partner kitchens, service zones, and live opening/pause status.
          </p>
        </div>
        {isMaster && (
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <Plus size={16} />
            Add Kitchen
          </button>
        )}
      </div>

      <div className="admin-panel">
        {loading ? (
          <div className="admin-panel-body">Loading kitchens...</div>
        ) : kitchens.length === 0 ? (
          <div className="admin-panel-body">No kitchens configured yet.</div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Kitchen</th>
                  <th>Service Area &amp; Hours</th>
                  <th>Contact</th>
                  <th>Items</th>
                  <th>Live Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {kitchens.map((k) => (
                  <tr key={k.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <img
                          src={resolveMediaUrl(k.image || "/images/about-kitchen.webp")}
                          alt=""
                          className="table-thumb"
                        />
                        <div>
                          <div style={{ fontWeight: 600 }}>{k.name}</div>
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                            {k.serviceArea || k.address}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="mono" style={{ fontSize: "0.8125rem" }}>
                        {k.operatingHours}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                        Radius: {k.deliveryRadiusKm} km
                      </div>
                    </td>
                    <td>
                      <div>{k.ownerName || "—"}</div>
                      <div className="mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                        {k.phone || "—"}
                      </div>
                    </td>
                    <td className="mono">{k.menuItemCount ?? 0}</td>
                    <td>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {!k.isActive ? (
                          <span className="status-badge is-danger">Inactive</span>
                        ) : k.isPaused ? (
                          <span className="status-badge is-warning">Paused</span>
                        ) : k.isOpen ? (
                          <span className="status-badge is-success">Open</span>
                        ) : (
                          <span className="status-badge is-danger">Closed</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title={k.isOpen ? "Close kitchen" : "Open kitchen"}
                          onClick={() => toggleStatus(k, "isOpen")}
                          aria-label={k.isOpen ? `Close ${k.name}` : `Open ${k.name}`}
                        >
                          <Power size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title={k.isPaused ? "Resume kitchen" : "Pause temporarily"}
                          onClick={() => toggleStatus(k, "isPaused")}
                          aria-label={k.isPaused ? `Resume ${k.name}` : `Pause ${k.name}`}
                        >
                          {k.isPaused ? <PlayCircle size={15} /> : <PauseCircle size={15} />}
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit kitchen"
                          onClick={() => openEdit(k)}
                          aria-label={`Edit ${k.name}`}
                        >
                          <Edit2 size={15} />
                        </button>
                        {isMaster && (
                          <button
                            type="button"
                            className="icon-btn is-danger"
                            title="Deactivate or delete kitchen"
                            onClick={() => setConfirmTarget(k)}
                            aria-label={`Delete or deactivate ${k.name}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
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
          <div className="modal-card" role="dialog" aria-modal="true" aria-label="Kitchen form">
            <div className="modal-head">
              <h2 className="modal-title">
                {editing ? "Edit Kitchen" : "Add Kitchen"}
              </h2>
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
                    <label htmlFor="k-name">Kitchen Name *</label>
                    <input
                      id="k-name"
                      className="admin-input"
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      required
                      disabled={!isMaster}
                    />
                  </div>
                  <div className="admin-field is-full">
                    <label htmlFor="k-desc">Description</label>
                    <textarea
                      id="k-desc"
                      className="admin-textarea"
                      rows={2}
                      value={form.description}
                      onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                      disabled={!isMaster}
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="k-owner">Owner / Contact Name</label>
                    <input
                      id="k-owner"
                      className="admin-input"
                      value={form.ownerName}
                      onChange={(e) => setForm((p) => ({ ...p, ownerName: e.target.value }))}
                      disabled={!isMaster}
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="k-phone">Phone Number</label>
                    <input
                      id="k-phone"
                      className="admin-input"
                      value={form.phone}
                      onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                      disabled={!isMaster}
                    />
                  </div>
                  <div className="admin-field is-full">
                    <label htmlFor="k-address">Kitchen Address</label>
                    <input
                      id="k-address"
                      className="admin-input"
                      value={form.address}
                      onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                      disabled={!isMaster}
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="k-area">Service Area</label>
                    <input
                      id="k-area"
                      className="admin-input"
                      value={form.serviceArea}
                      onChange={(e) => setForm((p) => ({ ...p, serviceArea: e.target.value }))}
                      disabled={!isMaster}
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="k-radius">Delivery Radius (km)</label>
                    <input
                      id="k-radius"
                      type="number"
                      step="0.5"
                      min="0.5"
                      className="admin-input"
                      value={form.deliveryRadiusKm}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, deliveryRadiusKm: e.target.value }))
                      }
                      disabled={!isMaster}
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="k-hours">Operating Hours</label>
                    <input
                      id="k-hours"
                      className="admin-input"
                      value={form.operatingHours}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, operatingHours: e.target.value }))
                      }
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="k-image">Image URL or Upload</label>
                    <input
                      id="k-image"
                      className="admin-input"
                      value={form.image}
                      onChange={(e) => setForm((p) => ({ ...p, image: e.target.value }))}
                      disabled={!isMaster}
                    />
                    {isMaster && (
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleImageUpload}
                        disabled={uploading}
                        style={{ fontSize: "0.75rem", marginTop: 4 }}
                      />
                    )}
                  </div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={form.isOpen}
                      onChange={(e) => setForm((p) => ({ ...p, isOpen: e.target.checked }))}
                    />
                    Kitchen Open
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={form.isPaused}
                      onChange={(e) => setForm((p) => ({ ...p, isPaused: e.target.checked }))}
                    />
                    Temporarily Paused
                  </label>
                  {isMaster && (
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={form.isActive}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, isActive: e.target.checked }))
                        }
                      />
                      Active in System
                    </label>
                  )}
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
                  {saving ? "Saving..." : "Save Kitchen"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Deactivate or Delete Kitchen"
        message={`Proceed with "${confirmTarget?.name}"? If menu items or historical orders exist, the kitchen will be safely deactivated while preserving all order history.`}
        confirmLabel="Proceed"
        busy={saving}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
