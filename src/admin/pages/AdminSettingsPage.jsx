import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Save } from "lucide-react";
import { apiRequest } from "../../api/client";
import { useCatalog } from "../../context/CatalogContext";
import { useToast } from "../../context/ToastContext";
import { isValidIndianWhatsappNumber, sanitizeWhatsappNumber } from "../../utils/whatsapp";
import { usePageTitle } from "../../utils/usePageTitle";

export function AdminSettingsPage() {
  usePageTitle("Business Settings — Midnight Monk Admin", "Manage Midnight Monk settings.");
  const { refreshCatalog } = useCatalog();
  const { showToast } = useToast();

  const [form, setForm] = useState(null);
  const [waError, setWaError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const data = await apiRequest("/admin/settings");
      setForm(data.settings);
    } catch (err) {
      showToast(err.message || "Failed to load settings.", "error");
    }
  }, [showToast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleLogoUpload = async (e) => {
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
      setForm((p) => ({ ...p, logoUrl: res.url }));
      showToast("Logo uploaded.");
    } catch (err) {
      showToast(err.message || "Logo upload failed.", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form) return;
    setWaError("");

    if (!isValidIndianWhatsappNumber(form.whatsappNumber)) {
      const msg =
        "Enter a valid Indian WhatsApp number: 91 followed by a 10-digit mobile starting with 6-9 (12 digits total, e.g. 919876543210).";
      setWaError(msg);
      showToast(msg, "error");
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest("/admin/settings", {
        method: "PUT",
        body: {
          ...form,
          whatsappNumber: sanitizeWhatsappNumber(form.whatsappNumber),
          deliveryFee: Number(form.deliveryFee) || 0,
          minOrderValue: Number(form.minOrderValue) || 0,
        },
      });
      setForm(res.settings);
      refreshCatalog();
      showToast("Business settings saved and synced to public website.");
    } catch (err) {
      showToast(err.message || "Failed to save settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (!form) {
    return <p style={{ color: "var(--text-secondary)" }}>Loading business settings...</p>;
  }

  const storedNumberInvalid = !isValidIndianWhatsappNumber(form.whatsappNumber);

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Business Settings</h1>
          <p className="admin-page-sub">
            Changes here update the live WhatsApp checkout number, fees, hours,
            and announcements across the public website.
          </p>
        </div>
      </div>

      {storedNumberInvalid && (
        <div className="notice-banner" style={{ marginBottom: 18 }}>
          <AlertTriangle size={18} className="notice-icon" aria-hidden="true" />
          <p>
            <strong>WhatsApp Number Needs Verification:</strong> The saved value{" "}
            <code className="mono">{form.whatsappNumber || "(empty)"}</code> does
            not match a valid 12-digit Indian WhatsApp number (
            <code className="mono">91</code> + 10 digits starting with 6–9).
          </p>
        </div>
      )}

      <form onSubmit={handleSave} className="admin-panel" noValidate>
        <div className="admin-panel-body" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div className="admin-form-grid">
            <div className="admin-field">
              <label htmlFor="s-name">Business Name</label>
              <input
                id="s-name"
                className="admin-input"
                value={form.businessName || ""}
                onChange={(e) => setForm((p) => ({ ...p, businessName: e.target.value }))}
                required
              />
            </div>

            <div className="admin-field">
              <label htmlFor="s-wa">WhatsApp Number (91 + 10-digit Indian mobile, e.g. 919876543210)</label>
              <input
                id="s-wa"
                className="admin-input mono"
                value={form.whatsappNumber || ""}
                onChange={(e) => {
                  setWaError("");
                  setForm((p) => ({ ...p, whatsappNumber: e.target.value }));
                }}
                required
              />
              {waError && (
                <span className="field-error" role="alert">
                  {waError}
                </span>
              )}
            </div>

            <div className="admin-field">
              <label htmlFor="s-phone">Public Contact Number (Optional)</label>
              <input
                id="s-phone"
                className="admin-input"
                value={form.contactNumber || ""}
                onChange={(e) => setForm((p) => ({ ...p, contactNumber: e.target.value }))}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="s-email">Business Email (Optional)</label>
              <input
                id="s-email"
                type="email"
                className="admin-input"
                value={form.businessEmail || ""}
                onChange={(e) => setForm((p) => ({ ...p, businessEmail: e.target.value }))}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="s-hours">Operating Hours</label>
              <input
                id="s-hours"
                className="admin-input"
                value={form.operatingHours || ""}
                onChange={(e) => setForm((p) => ({ ...p, operatingHours: e.target.value }))}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="s-logo">Custom Logo URL or Upload (Optional)</label>
              <input
                id="s-logo"
                className="admin-input"
                value={form.logoUrl || ""}
                onChange={(e) => setForm((p) => ({ ...p, logoUrl: e.target.value }))}
                placeholder="Leave empty to use default Midnight Monk emblem"
              />
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoUpload}
                disabled={uploading}
                style={{ fontSize: "0.75rem", marginTop: 4 }}
              />
            </div>

            <div className="admin-field is-full">
              <label htmlFor="s-areas">Delivery Areas</label>
              <input
                id="s-areas"
                className="admin-input"
                value={form.deliveryAreas || ""}
                onChange={(e) => setForm((p) => ({ ...p, deliveryAreas: e.target.value }))}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="s-fee">Delivery Fee (INR)</label>
              <input
                id="s-fee"
                type="number"
                min="0"
                step="1"
                className="admin-input"
                value={form.deliveryFee ?? 0}
                onChange={(e) => setForm((p) => ({ ...p, deliveryFee: e.target.value }))}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="s-min">Minimum Order Value (INR, 0 = None)</label>
              <input
                id="s-min"
                type="number"
                min="0"
                step="1"
                className="admin-input"
                value={form.minOrderValue ?? 0}
                onChange={(e) => setForm((p) => ({ ...p, minOrderValue: e.target.value }))}
              />
            </div>

            <div className="admin-field is-full">
              <label htmlFor="s-upi">UPI Instructions (Shown on Checkout)</label>
              <textarea
                id="s-upi"
                rows={2}
                className="admin-textarea"
                value={form.upiInstructions || ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, upiInstructions: e.target.value }))
                }
              />
            </div>

            <div className="admin-field is-full">
              <label htmlFor="s-ann">Website Announcement Banner (Optional)</label>
              <input
                id="s-ann"
                className="admin-input"
                value={form.announcement || ""}
                onChange={(e) => setForm((p) => ({ ...p, announcement: e.target.value }))}
                placeholder="Shown across the top of the public website"
              />
            </div>

            <div className="admin-field is-full">
              <label htmlFor="s-closure">Temporary Closure Notice</label>
              <input
                id="s-closure"
                className="admin-input"
                value={form.closureNotice || ""}
                onChange={(e) => setForm((p) => ({ ...p, closureNotice: e.target.value }))}
                placeholder="Message displayed if Temporary Business Closure is enabled"
              />
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 20 }}>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(form.upiEnabled)}
                onChange={(e) => setForm((p) => ({ ...p, upiEnabled: e.target.checked }))}
              />
              Enable UPI Payment Preference
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(form.cashOnDeliveryEnabled)}
                onChange={(e) =>
                  setForm((p) => ({ ...p, cashOnDeliveryEnabled: e.target.checked }))
                }
              />
              Enable Cash on Delivery
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(form.isTemporarilyClosed)}
                onChange={(e) =>
                  setForm((p) => ({ ...p, isTemporarilyClosed: e.target.checked }))
                }
              />
              Temporary Business Closure (Blocks Checkout)
            </label>
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} />
              {saving ? "Saving Settings..." : "Save Business Settings"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
