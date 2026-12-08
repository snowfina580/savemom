import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../services/AuthContext.jsx";

const links = [
  { to: "/", label: "Dashboard", glyph: "⌂", end: true },
  { to: "/users", label: "Users", glyph: "♙", permission: "users:read" },
  { to: "/roles", label: "Roles", glyph: "◇", permission: "roles:read" },
  { to: "/permissions", label: "Permissions", glyph: "⌑", permission: "roles:read" },
  { to: "/audit", label: "Audit logs", glyph: "◷", permission: "audit:read" },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const visibleLinks = links.filter(({ permission }) => !permission || user?.role_key === "super_admin" || user?.permissions?.includes(permission));

  async function signOut() {
    try {
      await logout();
      navigate("/login");
    } catch (issue) {
      navigate("/login", { state: { notice: issue.message } });
    }
  }

  return (
    <div className="app-layout">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand"><span className="brand-mark">A</span><span>Admin<span className="brand-light">Pro</span></span></div>
        <p className="nav-caption">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          {visibleLinks.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}>
              <span className="nav-glyph" aria-hidden="true">{link.glyph}</span>{link.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-dot" /><div><strong>All systems good</strong><small>Workspace is up to date</small></div></div>
          <button className="profile-link" onClick={() => { navigate("/profile"); setMenuOpen(false); }}>
            <span className="avatar">{user?.name?.slice(0, 1).toUpperCase()}</span>
            <span className="profile-label"><strong>{user?.name}</strong><small>{user?.role_name || "Member"}</small></span>
            <span className="profile-more">···</span>
          </button>
          <button className="signout-link" onClick={signOut}>↗ <span>Sign out</span></button>
        </div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <button className="mobile-menu" aria-label="Toggle navigation" onClick={() => setMenuOpen((open) => !open)}>☰</button>
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{location.pathname === "/" ? "Dashboard" : location.pathname.slice(1).replace("-", " ")}</strong></div>
          <div className="topbar-right"><span className="secure-label"><span>●</span> Secure workspace</span><span className="avatar top-avatar">{user?.name?.slice(0, 1).toUpperCase()}</span></div>
        </header>
        <main className="page-content"><Outlet /></main>
      </div>
      {menuOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    </div>
  );
}
