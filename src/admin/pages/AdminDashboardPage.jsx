import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { formatPrice } from "../../utils/whatsapp";
import { usePageTitle } from "../../utils/usePageTitle";

const STATUS_BADGE_MAP = {
  Pending: "is-warning",
  Accepted: "is-info",
  Preparing: "is-info",
  "Ready for Pickup": "is-info",
  "Out for Delivery": "is-warning",
  Delivered: "is-success",
  Cancelled: "is-danger",
};

export function AdminDashboardPage() {
  usePageTitle("Dashboard — Midnight Monk Admin", "Midnight Monk admin overview.");
  const { user } = useAdminAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest("/admin/dashboard/stats");
      setStats(data);
    } catch (err) {
      setError(err.message || "Failed to load dashboard metrics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const maxOrders = Math.max(
    1,
    ...(stats?.dailyTrend || []).map((d) => d.orders || 0)
  );

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Operations Overview</h1>
          <p className="admin-page-sub">
            Live MongoDB metrics for {user?.name}.
          </p>
        </div>
        <div className="admin-head-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadStats}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <Link to="/admin/orders" className="btn btn-primary btn-sm">
            Manage Orders
          </Link>
        </div>
      </div>

      {error && (
        <div className="notice-banner" style={{ marginBottom: 20, borderLeftColor: "var(--danger)" }}>
          <p>{error}</p>
        </div>
      )}

      {loading && !stats ? (
        <p style={{ color: "var(--text-secondary)" }}>Loading dashboard metrics...</p>
      ) : stats ? (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Total Orders</div>
              <div className="kpi-value">{stats.totalOrders}</div>
              <div className="kpi-sub">
                Today: <span className="mono">{stats.ordersToday}</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">Today&apos;s Sales</div>
              <div className="kpi-value is-accent">
                {formatPrice(stats.todaySales)}
              </div>
              <div className="kpi-sub">
                Total: <span className="mono">{formatPrice(stats.totalSales)}</span>
              </div>
            </div>

            {user?.role !== "delivery_partner" && (
              <>
                <div className="kpi-card">
                  <div className="kpi-label">Active Open Kitchens</div>
                  <div className="kpi-value">{stats.activeKitchens}</div>
                  <div className="kpi-sub">Open &amp; unpaused right now</div>
                </div>

                <div className="kpi-card">
                  <div className="kpi-label">Menu Availability</div>
                  <div className="kpi-value">{stats.availableItems}</div>
                  <div className="kpi-sub">
                    Sold out: <span className="mono">{stats.soldOutItems}</span>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="admin-two-col">
            <div className="admin-panel" style={{ marginBottom: 0 }}>
              <div className="admin-panel-head">
                <h2 className="admin-panel-title">Order Status Pipeline</h2>
              </div>
              <div className="admin-panel-body">
                <div className="status-pipeline">
                  <div className="pipeline-cell">
                    <div className="pipeline-count">{stats.pendingOrders}</div>
                    <div className="pipeline-name">Pending</div>
                  </div>
                  <div className="pipeline-cell">
                    <div className="pipeline-count">{stats.acceptedOrders}</div>
                    <div className="pipeline-name">Accepted</div>
                  </div>
                  <div className="pipeline-cell">
                    <div className="pipeline-count">{stats.preparingOrders}</div>
                    <div className="pipeline-name">Preparing</div>
                  </div>
                  <div className="pipeline-cell">
                    <div className="pipeline-count">{stats.readyOrders}</div>
                    <div className="pipeline-name">Ready</div>
                  </div>
                  <div className="pipeline-cell">
                    <div className="pipeline-count">{stats.outForDeliveryOrders}</div>
                    <div className="pipeline-name">Out for Delivery</div>
                  </div>
                  <div className="pipeline-cell">
                    <div className="pipeline-count" style={{ color: "var(--success)" }}>
                      {stats.completedOrders}
                    </div>
                    <div className="pipeline-name">Completed</div>
                  </div>
                  <div className="pipeline-cell">
                    <div className="pipeline-count" style={{ color: "#f48b8b" }}>
                      {stats.cancelledOrders}
                    </div>
                    <div className="pipeline-name">Cancelled</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="admin-panel" style={{ marginBottom: 0 }}>
              <div className="admin-panel-head">
                <h2 className="admin-panel-title">7-Day Order Activity</h2>
              </div>
              <div className="admin-panel-body">
                <div className="trend-chart">
                  {(stats.dailyTrend || []).map((day) => {
                    const heightPct = Math.round((day.orders / maxOrders) * 100);
                    return (
                      <div key={day.date} className="trend-col">
                        <span className="trend-val">{day.orders}</span>
                        <div className="trend-bar-wrap" title={`${day.date}: ${day.orders} orders (${formatPrice(day.sales)})`}>
                          <div
                            className="trend-bar"
                            style={{ height: `${Math.max(4, heightPct)}%` }}
                          />
                        </div>
                        <span className="trend-date">{day.date}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="admin-panel">
            <div className="admin-panel-head">
              <h2 className="admin-panel-title">Recent Orders &amp; WhatsApp Enquiries</h2>
              <Link to="/admin/orders" style={{ color: "var(--accent)", fontSize: "0.875rem" }}>
                View all &rarr;
              </Link>
            </div>
            {stats.recentOrders.length === 0 ? (
              <div className="admin-panel-body">
                <p style={{ color: "var(--text-secondary)" }}>
                  No orders recorded yet.
                </p>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Ref</th>
                      <th>Source</th>
                      <th>Customer</th>
                      <th>Status</th>
                      <th>Total</th>
                      <th>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.recentOrders.map((order) => (
                      <tr key={order.id}>
                        <td className="mono">{order.orderRef}</td>
                        <td>
                          <span className="status-badge is-info">
                            {order.source === "manual_admin"
                              ? "Admin Recorded"
                              : "WhatsApp Enquiry"}
                          </span>
                        </td>
                        <td>
                          <div>{order.customerName}</div>
                          <div className="mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                            {order.customerMobile}
                          </div>
                        </td>
                        <td>
                          <span
                            className={`status-badge ${
                              STATUS_BADGE_MAP[order.status] || "is-info"
                            }`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="mono">{formatPrice(order.total)}</td>
                        <td className="mono" style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                          {new Date(order.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
