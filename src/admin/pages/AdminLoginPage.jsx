import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AlertTriangle, Lock } from "lucide-react";
import { BrandLogo } from "../../components/BrandLogo";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { usePageTitle } from "../../utils/usePageTitle";
import "../Admin.css";

export function AdminLoginPage() {
  usePageTitle("Admin Sign In — Midnight Monk", "Secure staff sign in for Midnight Monk.");

  const { user, loading, login } = useAdminAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Enter both your admin email and password.");
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-login-shell">
      <div className="admin-login-card">
        <BrandLogo showHours />
        <h1 className="admin-login-title">Admin Portal</h1>
        <p className="admin-login-sub">
          Sign in with your authorized Midnight Monk staff account.
        </p>

        {error && (
          <div
            className="notice-banner"
            style={{ marginTop: 18, borderLeftColor: "var(--danger)" }}
            role="alert"
          >
            <AlertTriangle size={17} style={{ color: "var(--danger)", flexShrink: 0 }} />
            <p>{error}</p>
          </div>
        )}

        <form className="admin-login-form" onSubmit={handleSubmit} noValidate>
          <div className="admin-field">
            <label htmlFor="admin-email">Email Address</label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              className="admin-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@domain.com"
              required
            />
          </div>

          <div className="admin-field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              className="admin-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-block"
            disabled={submitting}
          >
            <Lock size={16} />
            {submitting ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <div style={{ marginTop: 20, textAlign: "center" }}>
          <Link to="/" style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>
            &larr; Return to Midnight Monk Website
          </Link>
        </div>
      </div>
    </div>
  );
}
