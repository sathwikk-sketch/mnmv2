import { useEffect } from "react";
import { BrowserRouter, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { CatalogProvider, useCatalog } from "./context/CatalogContext";
import { CartProvider } from "./context/CartContext";
import { AdminAuthProvider } from "./context/AdminAuthContext";
import { ToastProvider } from "./context/ToastContext";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { CartDrawer } from "./components/CartDrawer";
import { MobileCartBar } from "./components/MobileCartBar";
import { HomePage } from "./pages/HomePage";
import { MenuPage } from "./pages/MenuPage";
import { AboutPage } from "./pages/AboutPage";
import { ContactPage } from "./pages/ContactPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { AdminLayout, ProtectedAdminRoute } from "./admin/AdminLayout";
import { AdminLoginPage } from "./admin/pages/AdminLoginPage";
import { AdminDashboardPage } from "./admin/pages/AdminDashboardPage";
import { AdminOrdersPage } from "./admin/pages/AdminOrdersPage";
import { AdminMenuPage } from "./admin/pages/AdminMenuPage";
import { AdminCategoriesPage } from "./admin/pages/AdminCategoriesPage";
import { AdminKitchensPage } from "./admin/pages/AdminKitchensPage";
import { AdminDeliveryPage } from "./admin/pages/AdminDeliveryPage";
import { AdminSettingsPage } from "./admin/pages/AdminSettingsPage";
import { AdminUsersPage } from "./admin/pages/AdminUsersPage";
import { AdminAuditLogsPage } from "./admin/pages/AdminAuditLogsPage";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function PublicLayout() {
  return (
    <div className="page-shell">
      <Navbar />
      <main className="page-main">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <MobileCartBar />
    </div>
  );
}

function AppRoutesWithCartSync() {
  const { menuItems, loading, error } = useCatalog();
  const catalogLoaded = !loading && !error;

  return (
    <CartProvider catalogItems={menuItems} catalogLoaded={catalogLoaded}>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          {/* Public Storefront Routes */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/menu" element={<MenuPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
          </Route>

          {/* Admin Portal Routes */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route
            path="/admin"
            element={
              <ProtectedAdminRoute>
                <AdminLayout />
              </ProtectedAdminRoute>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route
              path="menu"
              element={
                <ProtectedAdminRoute allowedRoles={["master_admin", "kitchen_admin"]}>
                  <AdminMenuPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="categories"
              element={
                <ProtectedAdminRoute allowedRoles={["master_admin"]}>
                  <AdminCategoriesPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="kitchens"
              element={
                <ProtectedAdminRoute allowedRoles={["master_admin", "kitchen_admin"]}>
                  <AdminKitchensPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="delivery"
              element={
                <ProtectedAdminRoute allowedRoles={["master_admin", "kitchen_admin"]}>
                  <AdminDeliveryPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="settings"
              element={
                <ProtectedAdminRoute allowedRoles={["master_admin"]}>
                  <AdminSettingsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="users"
              element={
                <ProtectedAdminRoute allowedRoles={["master_admin"]}>
                  <AdminUsersPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="audit-logs"
              element={
                <ProtectedAdminRoute allowedRoles={["master_admin"]}>
                  <AdminAuditLogsPage />
                </ProtectedAdminRoute>
              }
            />
          </Route>

          <Route
            path="*"
            element={
              <div className="page-shell">
                <Navbar />
                <main className="page-main">
                  <HomePage />
                </main>
                <Footer />
              </div>
            }
          />
        </Routes>
      </BrowserRouter>
    </CartProvider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <CatalogProvider>
        <AdminAuthProvider>
          <AppRoutesWithCartSync />
        </AdminAuthProvider>
      </CatalogProvider>
    </ToastProvider>
  );
}
