import { useState } from "react";
import { NavLink, Navigate, Outlet } from "react-router-dom";
import {
  ClipboardList,
  ExternalLink,
  FileText,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Store,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { useAdminAuth } from "../context/AdminAuthContext";
import "./Admin.css";

const ROLE_LABELS = {
  master_admin: "Master Admin",
  kitchen_admin: "Kitchen Admin",
  delivery_partner: "Delivery Partner",
};

const NAV_ITEMS = [
  {
    to: "/admin",
    label: "Dashboard",
    icon: LayoutDashboard,
    end: true,
    roles: ["master_admin", "kitchen_admin", "delivery_partner"],
  },
  {
    to: "/admin/orders",
    label: "Orders",
    icon: ClipboardList,
    roles: ["master_admin", "kitchen_admin", "delivery_partner"],
  },
  {
    to: "/admin/menu",
    label: "Menu & Prices",
    icon: UtensilsCrossed,
    roles: ["master_admin", "kitchen_admin"],
  },
  {
    to: "/admin/categories",
    label: "Categories",
    icon: FolderTree,
    roles: ["master_admin"],
  },
  {
    to: "/admin/kitchens",
    label: "Kitchens",
    icon: Store,
    roles: ["master_admin", "kitchen_admin"],
  },
  {
    to: "/admin/delivery",
    label: "Delivery Partners",
    icon: Truck,
    roles: ["master_admin", "kitchen_admin"],
  },
  {
    to: "/admin/settings",
    label: "Business Settings",
    icon: Settings,
    roles: ["master_admin"],
  },
  {
    to: "/admin/users",
    label: "Users & Roles",
    icon: Users,
    roles: ["master_admin"],
  },
  {
    to: "/admin/audit-logs",
    label: "Audit Logs",
    icon: FileText,
    roles: ["master_admin"],
  },
];

export function ProtectedAdminRoute({ allowedRoles, children }) {
  const { user, loading } = useAdminAuth();

  if (loading) {
    return (
      <div className="admin-login-shell">
        <p className="mono" style={{ color: "var(--text-secondary)" }}>
          Verifying admin session...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/admin" replace />;
  }

  return children || <Outlet />;
}

export function AdminLayout() {
  const { user, logout } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user?.role));

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${sidebarOpen ? "is-mobile-open" : ""}`}>
        <div className="admin-sidebar-top">
          <BrandLogo />
          {sidebarOpen && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="admin-user-pill">
          <div className="admin-user-name">{user?.name}</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
            {user?.email}
          </div>
          <span className="admin-user-role">
            {ROLE_LABELS[user?.role] || user?.role}
          </span>
        </div>

        <nav className="admin-nav" aria-label="Admin navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `admin-nav-link ${isActive ? "is-active" : ""}`
                }
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="admin-sidebar-footer">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost btn-sm btn-block"
          >
            <ExternalLink size={15} />
            Public Storefront
          </a>
          <button
            type="button"
            className="btn btn-secondary btn-sm btn-block"
            onClick={logout}
          >
            <LogOut size={15} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="admin-main-wrap">
        <div className="admin-topbar">
          <BrandLogo />
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open admin menu"
          >
            <Menu size={18} />
          </button>
        </div>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
