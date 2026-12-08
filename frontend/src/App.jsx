import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell.jsx";
import { GuestGuard, PermissionGuard, RouteGuard } from "./components/RouteGuard.jsx";
import Audit from "./pages/Audit.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Login from "./pages/Login.jsx";
import Permissions from "./pages/Permissions.jsx";
import Profile from "./pages/Profile.jsx";
import Register from "./pages/Register.jsx";
import Roles from "./pages/Roles.jsx";
import Users from "./pages/Users.jsx";

export default function App() {
  return <Routes>
    <Route element={<GuestGuard />}><Route path="/login" element={<Login />} /><Route path="/register" element={<Register />} /></Route>
    <Route element={<RouteGuard />}><Route element={<AppShell />}>
      <Route index element={<Dashboard />} />
      <Route path="users" element={<PermissionGuard permission="users:read"><Users /></PermissionGuard>} />
      <Route path="roles" element={<PermissionGuard permission="roles:read"><Roles /></PermissionGuard>} />
      <Route path="permissions" element={<PermissionGuard permission="roles:read"><Permissions /></PermissionGuard>} />
      <Route path="audit" element={<PermissionGuard permission="audit:read"><Audit /></PermissionGuard>} />
      <Route path="profile" element={<Profile />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route></Route>
  </Routes>;
}
