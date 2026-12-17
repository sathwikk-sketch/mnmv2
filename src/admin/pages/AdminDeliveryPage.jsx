import { useCallback, useEffect, useState } from "react";
import { Edit2, Plus, Trash2, X } from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { useToast } from "../../context/ToastContext";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { usePageTitle } from "../../utils/usePageTitle";

const EMPTY_PARTNER = {
  name: "",
  phone: "",
  vehicleInfo: "",
  isActive: true,
};

export function AdminDeliveryPage() {
  usePageTitle("Delivery Partners — Midnight Monk Admin", "Manage delivery riders.");
  const { user } = useAdminAuth();
  const { showToast } = useToast();
  const isMaster = user?.role === "master_admin";

  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_PARTNER);
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const loadPartners = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest("/admin/delivery-partners");
      setPartners(data.partners || []);
    } catch (err) {
      showToast(err.message || "Failed to load delivery partners.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPartners();
  }, [loadPartners]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_PARTNER);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name || "",
      phone: p.phone || "",
      vehicleInfo: p.vehicleInfo || "",
      isActive: Boolean(p.isActive),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiRequest(`/admin/delivery-partners/${editing.id}`, {
          method: "PUT",
          body: form,
        });
        showToast("Delivery partner updated.");
      } else {
        await apiRequest("/admin/delivery-partners", {
          method: "POST",
          body: form,
        });
        showToast("Delivery partner added.");
      }
      setModalOpen(false);
      await loadPartners();
    } catch (err) {
      showToast(err.message || "Failed to save partner.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmTarget) return;
    setSaving(true);
    try {
      await apiRequest(`/admin/delivery-partners/${confirmTarget.id}`, {
        method: "DELETE",
      });
      showToast("Delivery partner updated.");
      setConfirmTarget(null);
      await loadPartners();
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
          <h1 className="admin-page-title">Delivery Partners</h1>
          <p className="admin-page-sub">
            Manage late-night delivery riders and track active assignments.
          </p>
        </div>
        {isMaster && (
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <Plus size={16} />
            Add Rider
          </button>
        )}
      </div>

      <div className="admin-panel">
        {loading ? (
          <div className="admin-panel-body">Loading delivery partners...</div>
        ) : partners.length === 0 ? (
          <div className="admin-panel-body">
            No delivery partners added yet.
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Vehicle / Notes</th>
                  <th>Active Deliveries</th>
                  <th>Status</th>
                  {isMaster && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {partners.map((p) => (
                  <tr key={p.id}>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td className="mono">{p.phone}</td>
                    <td>{p.vehicleInfo || "—"}</td>
                    <td className="mono">{p.activeDeliveriesCount ?? 0}</td>
                    <td>
                      <span
                        className={`status-badge ${
                          p.isActive ? "is-success" : "is-danger"
                        }`}
                      >
                        {p.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    {isMaster && (
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => openEdit(p)}
                            aria-label={`Edit ${p.name}`}
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn is-danger"
                            onClick={() => setConfirmTarget(p)}
                            aria-label={`Deactivate ${p.name}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal-card is-sm" role="dialog" aria-modal="true" aria-label="Rider form">
            <div className="modal-head">
              <h2 className="modal-title">{editing ? "Edit Rider" : "Add Rider"}</h2>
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
                  <label htmlFor="dp-name">Full Name *</label>
                  <input
                    id="dp-name"
                    className="admin-input"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="dp-phone">Mobile Number *</label>
                  <input
                    id="dp-phone"
                    className="admin-input"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="dp-veh">Vehicle Info</label>
                  <input
                    id="dp-veh"
                    className="admin-input"
                    value={form.vehicleInfo}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, vehicleInfo: e.target.value }))
                    }
                    placeholder="e.g. Scooter GJ-06-XX-1234"
                  />
                </div>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isActive: e.target.checked }))
                    }
                  />
                  Active for assignments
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
                  {saving ? "Saving..." : "Save Rider"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Remove / Deactivate Rider"
        message={`Proceed with "${confirmTarget?.name}"? Riders with historical orders are safely deactivated.`}
        confirmLabel="Proceed"
        busy={saving}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
