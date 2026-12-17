import { useCallback, useEffect, useState } from "react";
import { Eye, Plus, RefreshCw, X } from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { useToast } from "../../context/ToastContext";
import { formatPrice } from "../../utils/whatsapp";
import { usePageTitle } from "../../utils/usePageTitle";

const ORDER_STATUSES = [
  "Pending",
  "Accepted",
  "Preparing",
  "Ready for Pickup",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

const DELIVERY_STATUSES = ["Out for Delivery", "Delivered"];

const STATUS_BADGE_MAP = {
  Pending: "is-warning",
  Accepted: "is-info",
  Preparing: "is-info",
  "Ready for Pickup": "is-info",
  "Out for Delivery": "is-warning",
  Delivered: "is-success",
  Cancelled: "is-danger",
};

export function AdminOrdersPage() {
  usePageTitle("Orders — Midnight Monk Admin", "Manage orders and WhatsApp enquiries.");
  const { user } = useAdminAuth();
  const { showToast } = useToast();

  const isDelivery = user?.role === "delivery_partner";
  const isMaster = user?.role === "master_admin";

  const [orders, setOrders] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [kitchenFilter, setKitchenFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const [kitchens, setKitchens] = useState([]);
  const [partners, setPartners] = useState([]);
  const [menuItems, setMenuItems] = useState([]);

  // Order Detail Modal State
  const [detail, setDetail] = useState(null);
  const [newStatus, setNewStatus] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [selectedPartnerId, setSelectedPartnerId] = useState("");
  const [busy, setBusy] = useState(false);

  // Manual WhatsApp Order Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    customerName: "",
    customerMobile: "",
    deliveryAddress: "",
    area: "",
    landmark: "",
    paymentMethod: "UPI — payment instructions confirmed through WhatsApp",
    instructions: "",
    status: "Accepted",
    internalNotes: "Confirmed directly on WhatsApp.",
    items: [{ menuItemId: "", quantity: 1 }],
  });

  const loadMeta = useCallback(async () => {
    if (isDelivery) return;
    try {
      const [pRes, mRes] = await Promise.all([
        apiRequest("/admin/delivery-partners"),
        apiRequest("/admin/menu"),
      ]);
      setPartners((pRes.partners || []).filter((p) => p.isActive));
      setMenuItems(mRes.items || []);
      if (isMaster) {
        const kRes = await apiRequest("/admin/kitchens");
        setKitchens(kRes.kitchens || []);
      }
    } catch {
      // Non-blocking meta failure
    }
  }, [isDelivery, isMaster]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "15");
      if (search.trim()) params.set("q", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (sourceFilter) params.set("source", sourceFilter);
      if (kitchenFilter) params.set("kitchenId", kitchenFilter);
      if (dateFilter) params.set("date", dateFilter);

      const data = await apiRequest(`/admin/orders?${params.toString()}`);
      setOrders(data.orders || []);
      setTotal(data.total || 0);
      setPages(data.pages || 1);
    } catch (err) {
      showToast(err.message || "Failed to load orders.", "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, sourceFilter, kitchenFilter, dateFilter, showToast]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openOrderDetail = async (orderId) => {
    try {
      const data = await apiRequest(`/admin/orders/${orderId}`);
      setDetail(data);
      setNewStatus(data.order.status);
      setStatusNote("");
      setCancelReason(data.order.cancelReason || "");
      setInternalNotes(data.order.internalNotes || "");
      setSelectedPartnerId(data.order.deliveryPartnerId || "");
    } catch (err) {
      showToast(err.message || "Failed to load order details.", "error");
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!detail) return;
    setBusy(true);
    try {
      await apiRequest(`/admin/orders/${detail.order.id}/status`, {
        method: "PATCH",
        body: {
          status: newStatus,
          note: statusNote,
          cancelReason,
        },
      });
      showToast(`Order ${detail.order.orderRef} updated to ${newStatus}.`);
      await openOrderDetail(detail.order.id);
      loadOrders();
    } catch (err) {
      showToast(err.message || "Status update failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      await apiRequest(`/admin/orders/${detail.order.id}/notes`, {
        method: "PATCH",
        body: { internalNotes },
      });
      showToast("Internal notes saved.");
      await openOrderDetail(detail.order.id);
    } catch (err) {
      showToast(err.message || "Failed to save notes.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleAssignPartner = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      await apiRequest(`/admin/orders/${detail.order.id}/assign-delivery`, {
        method: "PATCH",
        body: { deliveryPartnerId: selectedPartnerId || null },
      });
      showToast("Delivery assignment updated.");
      await openOrderDetail(detail.order.id);
      loadOrders();
    } catch (err) {
      showToast(err.message || "Assignment failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateManualOrder = async (e) => {
    e.preventDefault();
    const validLines = manualForm.items.filter((i) => i.menuItemId && i.quantity > 0);
    if (!validLines.length) {
      showToast("Select at least one menu item.", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest("/admin/orders", {
        method: "POST",
        body: { ...manualForm, items: validLines },
      });
      showToast(`Recorded order ${res.order.orderRef}.`);
      setCreateOpen(false);
      setManualForm({
        customerName: "",
        customerMobile: "",
        deliveryAddress: "",
        area: "",
        landmark: "",
        paymentMethod: "UPI — payment instructions confirmed through WhatsApp",
        instructions: "",
        status: "Accepted",
        internalNotes: "Confirmed directly on WhatsApp.",
        items: [{ menuItemId: menuItems[0]?.id || "", quantity: 1 }],
      });
      loadOrders();
    } catch (err) {
      showToast(err.message || "Failed to record order.", "error");
    } finally {
      setBusy(false);
    }
  };

  const availableStatusesForUser = isDelivery ? DELIVERY_STATUSES : ORDER_STATUSES;

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">
            {isDelivery ? "Assigned Deliveries" : "Order Management"}
          </h1>
          <p className="admin-page-sub">
            {isDelivery
              ? "View assigned orders and mark delivery progress."
              : "Distinguish unconfirmed WhatsApp enquiries from accepted orders and track status history."}
          </p>
        </div>
        <div className="admin-head-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadOrders}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          {!isDelivery && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setManualForm((p) => ({
                  ...p,
                  items: [{ menuItemId: menuItems[0]?.id || "", quantity: 1 }],
                }));
                setCreateOpen(true);
              }}
            >
              <Plus size={16} />
              Record WhatsApp Order
            </button>
          )}
        </div>
      </div>

      <div className="admin-toolbar">
        <input
          type="search"
          className="admin-input admin-search-input"
          placeholder="Search ref, customer name, mobile..."
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
        />
        <select
          className="admin-select"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
        >
          <option value="">All Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        {!isDelivery && (
          <select
            className="admin-select"
            value={sourceFilter}
            onChange={(e) => {
              setPage(1);
              setSourceFilter(e.target.value);
            }}
          >
            <option value="">All Sources</option>
            <option value="whatsapp_enquiry">WhatsApp Enquiry</option>
            <option value="manual_admin">Admin Recorded</option>
          </select>
        )}
        {isMaster && (
          <select
            className="admin-select"
            value={kitchenFilter}
            onChange={(e) => {
              setPage(1);
              setKitchenFilter(e.target.value);
            }}
          >
            <option value="">All Kitchens</option>
            {kitchens.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        )}
        <input
          type="date"
          className="admin-input"
          value={dateFilter}
          onChange={(e) => {
            setPage(1);
            setDateFilter(e.target.value);
          }}
          aria-label="Filter by date"
        />
      </div>

      <div className="admin-panel">
        {loading ? (
          <div className="admin-panel-body">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="admin-panel-body">No matching orders found.</div>
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Source</th>
                    <th>Customer</th>
                    <th>Area</th>
                    <th>Status</th>
                    <th>Rider</th>
                    <th>Total</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <div className="mono" style={{ fontWeight: 600 }}>
                          {order.orderRef}
                        </div>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                          {new Date(order.createdAt).toLocaleString()}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`status-badge ${
                            order.source === "manual_admin" ? "is-success" : "is-info"
                          }`}
                        >
                          {order.source === "manual_admin"
                            ? "Admin Recorded"
                            : "WhatsApp Enquiry"}
                        </span>
                      </td>
                      <td>
                        <div>{order.customerName}</div>
                        <div className="mono" style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                          {order.customerMobile}
                        </div>
                      </td>
                      <td>{order.area || "—"}</td>
                      <td>
                        <span
                          className={`status-badge ${
                            STATUS_BADGE_MAP[order.status] || "is-info"
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td>{order.deliveryPartnerName || "Unassigned"}</td>
                      <td className="mono">{formatPrice(order.total)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openOrderDetail(order.id)}
                        >
                          <Eye size={14} />
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination-bar">
              <span className="mono">
                Page {page} of {pages} ({total} total)
              </span>
              <div className="pagination-btns">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ORDER DETAIL MODAL */}
      {detail && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal-card" role="dialog" aria-modal="true" aria-label="Order detail">
            <div className="modal-head">
              <div>
                <h2 className="modal-title">{detail.order.orderRef}</h2>
                <span className="status-badge is-info" style={{ marginTop: 4 }}>
                  {detail.order.source === "manual_admin"
                    ? "Admin Recorded"
                    : "WhatsApp Enquiry"}
                </span>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setDetail(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className="modal-body">
              <div>
                <h3 className="kpi-label" style={{ marginBottom: 6 }}>
                  Customer &amp; Delivery Details
                </h3>
                <div style={{ fontSize: "0.9rem", lineHeight: 1.6 }}>
                  <div>
                    <strong>{detail.order.customerName}</strong> &middot;{" "}
                    <span className="mono">{detail.order.customerMobile}</span>
                  </div>
                  <div style={{ color: "var(--text-secondary)" }}>
                    {detail.order.deliveryAddress}, {detail.order.area} (Landmark:{" "}
                    {detail.order.landmark || "—"})
                  </div>
                  <div style={{ color: "var(--text-secondary)" }}>
                    Payment: {detail.order.paymentMethod}
                  </div>
                  {detail.order.instructions && (
                    <div style={{ color: "var(--accent)", marginTop: 4 }}>
                      Instructions: {detail.order.instructions}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h3 className="kpi-label" style={{ marginBottom: 8 }}>
                  Ordered Items (Snapshot Prices)
                </h3>
                <div style={{ border: "1px solid var(--border)", borderRadius: 4 }}>
                  {detail.items.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        padding: "10px 12px",
                        borderBottom: "1px solid var(--border)",
                        fontSize: "0.875rem",
                      }}
                    >
                      <div>
                        <strong>{item.itemNameSnapshot}</strong> &times;{" "}
                        <span className="mono">{item.quantity}</span>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                          {item.kitchenNameSnapshot} &middot;{" "}
                          {formatPrice(item.unitPriceSnapshot)} each
                        </div>
                      </div>
                      <span className="mono">{formatPrice(item.lineTotal)}</span>
                    </div>
                  ))}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "10px 12px",
                      fontWeight: 600,
                    }}
                  >
                    <span>
                      Total (Subtotal {formatPrice(detail.order.subtotal)} + Delivery{" "}
                      {formatPrice(detail.order.deliveryFee)})
                    </span>
                    <span className="mono" style={{ color: "var(--accent)" }}>
                      {formatPrice(detail.order.total)}
                    </span>
                  </div>
                </div>
              </div>

              <form onSubmit={handleStatusUpdate} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <h3 className="kpi-label">Update Order Status</h3>
                <div className="admin-form-grid">
                  <div className="admin-field">
                    <label htmlFor="ord-status">Status</label>
                    <select
                      id="ord-status"
                      className="admin-select"
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                    >
                      {availableStatusesForUser.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="admin-field">
                    <label htmlFor="ord-note">Status Note (Optional)</label>
                    <input
                      id="ord-note"
                      className="admin-input"
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="e.g. Confirmed on WhatsApp"
                    />
                  </div>
                  {newStatus === "Cancelled" && (
                    <div className="admin-field is-full">
                      <label htmlFor="ord-cancel">Cancellation Reason *</label>
                      <input
                        id="ord-cancel"
                        className="admin-input"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="Required when cancelling"
                        required
                      />
                    </div>
                  )}
                </div>
                <div>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                    Save Status
                  </button>
                </div>
              </form>

              {!isDelivery && (
                <>
                  <div className="admin-form-grid">
                    <div className="admin-field">
                      <label htmlFor="ord-partner">Assign Delivery Partner</label>
                      <select
                        id="ord-partner"
                        className="admin-select"
                        value={selectedPartnerId}
                        onChange={(e) => setSelectedPartnerId(e.target.value)}
                      >
                        <option value="">Unassigned</option>
                        {partners.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.phone})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="admin-field" style={{ justifyContent: "flex-end" }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={handleAssignPartner}
                        disabled={busy}
                      >
                        Update Assignment
                      </button>
                    </div>
                  </div>

                  <div className="admin-field">
                    <label htmlFor="ord-internal">Internal Order Notes</label>
                    <textarea
                      id="ord-internal"
                      className="admin-textarea"
                      rows={2}
                      value={internalNotes}
                      onChange={(e) => setInternalNotes(e.target.value)}
                    />
                    <div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={handleSaveNotes}
                        disabled={busy}
                      >
                        Save Notes
                      </button>
                    </div>
                  </div>
                </>
              )}

              <div>
                <h3 className="kpi-label" style={{ marginBottom: 8 }}>
                  Status History
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {detail.history.map((h) => (
                    <div
                      key={h.id}
                      style={{
                        padding: "8px 10px",
                        backgroundColor: "var(--bg-primary)",
                        border: "1px solid var(--border)",
                        borderRadius: 4,
                        fontSize: "0.8125rem",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <strong>
                          {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus}
                        </strong>
                        <span className="mono" style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>
                          {new Date(h.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <div style={{ color: "var(--text-secondary)", marginTop: 2 }}>
                        {h.changedByName || "System"} ({h.changedByRole})
                        {h.note ? ` — ${h.note}` : ""}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RECORD MANUAL WHATSAPP ORDER MODAL */}
      {createOpen && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal-card" role="dialog" aria-modal="true" aria-label="Record WhatsApp order">
            <div className="modal-head">
              <h2 className="modal-title">Record WhatsApp Order</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateManualOrder}>
              <div className="modal-body">
                <div className="admin-form-grid">
                  <div className="admin-field">
                    <label htmlFor="mo-name">Customer Name *</label>
                    <input
                      id="mo-name"
                      className="admin-input"
                      value={manualForm.customerName}
                      onChange={(e) =>
                        setManualForm((p) => ({ ...p, customerName: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="mo-mobile">Mobile Number *</label>
                    <input
                      id="mo-mobile"
                      className="admin-input"
                      value={manualForm.customerMobile}
                      onChange={(e) =>
                        setManualForm((p) => ({ ...p, customerMobile: e.target.value }))
                      }
                      placeholder="10-digit mobile"
                      required
                    />
                  </div>
                  <div className="admin-field is-full">
                    <label htmlFor="mo-addr">Delivery Address *</label>
                    <input
                      id="mo-addr"
                      className="admin-input"
                      value={manualForm.deliveryAddress}
                      onChange={(e) =>
                        setManualForm((p) => ({ ...p, deliveryAddress: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="mo-area">Area</label>
                    <input
                      id="mo-area"
                      className="admin-input"
                      value={manualForm.area}
                      onChange={(e) =>
                        setManualForm((p) => ({ ...p, area: e.target.value }))
                      }
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="mo-landmark">Landmark</label>
                    <input
                      id="mo-landmark"
                      className="admin-input"
                      value={manualForm.landmark}
                      onChange={(e) =>
                        setManualForm((p) => ({ ...p, landmark: e.target.value }))
                      }
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="mo-pay">Payment Method</label>
                    <select
                      id="mo-pay"
                      className="admin-select"
                      value={manualForm.paymentMethod}
                      onChange={(e) =>
                        setManualForm((p) => ({ ...p, paymentMethod: e.target.value }))
                      }
                    >
                      <option value="UPI — payment instructions confirmed through WhatsApp">
                        UPI
                      </option>
                      <option value="Cash on Delivery">Cash on Delivery</option>
                    </select>
                  </div>
                  <div className="admin-field">
                    <label htmlFor="mo-status">Initial Status</label>
                    <select
                      id="mo-status"
                      className="admin-select"
                      value={manualForm.status}
                      onChange={(e) =>
                        setManualForm((p) => ({ ...p, status: e.target.value }))
                      }
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                    <label style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                      Order Items *
                    </label>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        setManualForm((p) => ({
                          ...p,
                          items: [
                            ...p.items,
                            { menuItemId: menuItems[0]?.id || "", quantity: 1 },
                          ],
                        }))
                      }
                    >
                      + Add Line
                    </button>
                  </div>
                  {manualForm.items.map((line, idx) => (
                    <div
                      key={idx}
                      style={{ display: "flex", gap: 8, marginBottom: 8 }}
                    >
                      <select
                        className="admin-select"
                        style={{ flex: 1 }}
                        value={line.menuItemId}
                        onChange={(e) =>
                          setManualForm((p) => {
                            const next = [...p.items];
                            next[idx] = { ...next[idx], menuItemId: e.target.value };
                            return { ...p, items: next };
                          })
                        }
                      >
                        {menuItems.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({formatPrice(m.discountedPrice || m.sellingPrice)})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="1"
                        className="admin-input"
                        style={{ width: 80 }}
                        value={line.quantity}
                        onChange={(e) =>
                          setManualForm((p) => {
                            const next = [...p.items];
                            next[idx] = {
                              ...next[idx],
                              quantity: Number(e.target.value) || 1,
                            };
                            return { ...p, items: next };
                          })
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="modal-foot">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                  {busy ? "Recording..." : "Create Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
