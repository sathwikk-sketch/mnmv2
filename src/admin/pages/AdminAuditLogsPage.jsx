import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { apiRequest } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { usePageTitle } from "../../utils/usePageTitle";

export function AdminAuditLogsPage() {
  usePageTitle("Audit Logs — Midnight Monk Admin", "Security and operational audit trail.");
  const { showToast } = useToast();

  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [resourceFilter, setResourceFilter] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "25");
      if (search.trim()) params.set("q", search.trim());
      if (resourceFilter) params.set("resourceType", resourceFilter);

      const data = await apiRequest(`/admin/audit-logs?${params.toString()}`);
      setLogs(data.logs || []);
      setTotal(data.total || 0);
      setPages(data.pages || 1);
    } catch (err) {
      showToast(err.message || "Failed to load audit logs.", "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, resourceFilter, showToast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Audit Logs</h1>
          <p className="admin-page-sub">
            Timestamped history of logins, kitchen, menu, price, order, settings, and user changes.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadLogs}>
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      <div className="admin-toolbar">
        <input
          type="search"
          className="admin-input admin-search-input"
          placeholder="Search actor email, action, or summary..."
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
        />
        <select
          className="admin-select"
          value={resourceFilter}
          onChange={(e) => {
            setPage(1);
            setResourceFilter(e.target.value);
          }}
        >
          <option value="">All Resources</option>
          <option value="admin_user">Users &amp; Logins</option>
          <option value="kitchen">Kitchens</option>
          <option value="category">Categories</option>
          <option value="menu_item">Menu &amp; Prices</option>
          <option value="order">Orders</option>
          <option value="delivery_partner">Delivery Partners</option>
          <option value="business_settings">Business Settings</option>
        </select>
      </div>

      <div className="admin-panel">
        {loading ? (
          <div className="admin-panel-body">Loading audit logs...</div>
        ) : logs.length === 0 ? (
          <div className="admin-panel-body">No audit log entries match your filter.</div>
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Resource</th>
                    <th>Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="mono" style={{ fontSize: "0.75rem", whiteSpace: "nowrap" }}>
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td>
                        <div>{log.actorEmail || "—"}</div>
                        <div className="mono" style={{ fontSize: "0.6875rem", color: "var(--text-muted)" }}>
                          {log.actorRole} &middot; {log.ipAddress || "local"}
                        </div>
                      </td>
                      <td>
                        <span className="status-badge is-info">{log.action}</span>
                      </td>
                      <td className="mono" style={{ fontSize: "0.75rem" }}>
                        {log.resourceType}
                      </td>
                      <td>{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination-bar">
              <span className="mono">
                Page {page} of {pages} ({total} events)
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
    </div>
  );
}
