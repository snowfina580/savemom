import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../services/AuthContext.jsx";

export function RouteGuard() {
  const { user, loading } = useAuth();
  if (loading) return <div className="screen-loader">Loading your workspace…</div>;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

export function GuestGuard() {
  const { user, loading } = useAuth();
  if (loading) return <div className="screen-loader">Getting things ready…</div>;
  return user ? <Navigate to="/" replace /> : <Outlet />;
}

export function PermissionGuard({ permission, children }) {
  const { user } = useAuth();
  const allowed = user?.role_key === "super_admin" || user?.permissions?.includes(permission);
  return allowed ? children : <Navigate to="/" replace />;
}
