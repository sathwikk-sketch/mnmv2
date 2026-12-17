import { useCallback, useEffect, useState } from "react";
import { Edit2, Plus, Trash2, X } from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { useToast } from "../../context/ToastContext";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { usePageTitle } from "../../utils/usePageTitle";

const EMPTY_USER = {
  name: "",
  email: "",
  password: "",
  role: "kitchen_admin",
  assignedKitchenId: "",
  phone: "",
  isActive: true,
};

export function AdminUsersPage() {
  usePageTitle("Users & Permissions — Midnight Monk Admin", "Manage admin roles.");
  const { user: currentUser } = useAdminAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [kitchens, setKitchens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_USER);
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, kRes] = await Promise.all([
        apiRequest("/admin/users"),
        apiRequest("/admin/kitchens"),
      ]);
      setUsers(uRes.users || []);
      setKitchens(kRes.kitchens || []);
    } catch (err) {
      showToast(err.message || "Failed to load users.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_USER, assignedKitchenId: kitchens[0]?.id || "" });
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      name: u.name || "",
      email: u.email || "",
      password: "",
      role: u.role || "kitchen_admin",
      assignedKitchenId: u.assignedKitchenId || kitchens[0]?.id || "",
      phone: u.phone || "",
      isActive: Boolean(u.isActive),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (editing && !payload.password) delete payload.password;
      if (payload.role !== "kitchen_admin") payload.assignedKitchenId = null;

      if (editing) {
        await apiRequest(`/admin/users/${editing.id}`, {
          method: "PUT",
          body: payload,
        });
        showToast("User updated.");
      } else {
        await apiRequest("/admin/users", {
          method: "POST",
          body: payload,
        });
        showToast("Staff account created.");
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(err.message || "Failed to save user.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmTarget) return;
    setSaving(true);
    try {
      await apiRequest(`/admin/users/${confirmTarget.id}`, { method: "DELETE" });
      showToast("User deleted.");
      setConfirmTarget(null);
      await loadData();
    } catch (err) {
      showToast(err.message || "Failed to delete user.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Users &amp; Permissions</h1>
          <p className="admin-page-sub">
            Create Master Admins, Kitchen Admins (scoped to one kitchen), and Delivery Partners.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
          <Plus size={16} />
          Add Staff Account
        </button>
      </div>

      <div className="admin-panel">
        {loading ? (
          <div className="admin-panel-body">Loading staff users...</div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name &amp; Email</th>
                  <th>Role</th>
                  <th>Assigned Kitchen</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{u.name}</div>
                      <div className="mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                        {u.email}
                      </div>
                    </td>
                    <td>
                      <span className="status-badge is-warning">{u.role}</span>
                    </td>
                    <td>{u.assignedKitchenName || "—"}</td>
                    <td>
                      <span
                        className={`status-badge ${
                          u.isActive ? "is-success" : "is-danger"
                        }`}
                      >
                        {u.isActive ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => openEdit(u)}
                          aria-label={`Edit ${u.email}`}
                        >
                          <Edit2 size={15} />
                        </button>
                        {u.id !== currentUser?.id && (
                          <button
                            type="button"
                            className="icon-btn is-danger"
                            onClick={() => setConfirmTarget(u)}
                            aria-label={`Delete ${u.email}`}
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
          <div className="modal-card is-sm" role="dialog" aria-modal="true" aria-label="Staff account form">
            <div className="modal-head">
              <h2 className="modal-title">{editing ? "Edit Staff User" : "Add Staff User"}</h2>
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
                  <label htmlFor="u-name">Full Name *</label>
                  <input
                    id="u-name"
                    className="admin-input"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="u-email">Email *</label>
                  <input
                    id="u-email"
                    type="email"
                    className="admin-input"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    disabled={Boolean(editing)}
                    required
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="u-pwd">
                    {editing ? "New Password (leave blank to keep)" : "Password (8+ chars) *"}
                  </label>
                  <input
                    id="u-pwd"
                    type="password"
                    className="admin-input"
                    value={form.password}
                    onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                    required={!editing}
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="u-role">Role *</label>
                  <select
                    id="u-role"
                    className="admin-select"
                    value={form.role}
                    onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                  >
                    <option value="master_admin">Master Admin</option>
                    <option value="kitchen_admin">Kitchen Admin</option>
                    <option value="delivery_partner">Delivery Partner</option>
                  </select>
                </div>
                {form.role === "kitchen_admin" && (
                  <div className="admin-field">
                    <label htmlFor="u-kitchen">Assigned Kitchen *</label>
                    <select
                      id="u-kitchen"
                      className="admin-select"
                      value={form.assignedKitchenId}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, assignedKitchenId: e.target.value }))
                      }
                      required
                    >
                      {kitchens.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="admin-field">
                  <label htmlFor="u-phone">Phone (Optional)</label>
                  <input
                    id="u-phone"
                    className="admin-input"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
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
                  Account Active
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
                  {saving ? "Saving..." : "Save User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Delete Staff User"
        message={`Permanently delete staff account "${confirmTarget?.email}"?`}
        confirmLabel="Delete"
        busy={saving}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
