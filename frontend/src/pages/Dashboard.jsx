import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader, Loading, ErrorMessage, EmptyState } from "../components/UI.jsx";
import { api } from "../services/api.js";
import { useAuth } from "../services/AuthContext.jsx";

const colors = ["#3979e8", "#80aaf3", "#9acdbb", "#f0bf75", "#c5b3e8"];
const dateText = (date) => new Date(date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const shortDate = (date) => date ? new Date(date).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—";

function chartBackground(distribution, total) {
  let start = 0;
  const segments = distribution.map((row, index) => {
    const end = start + (total ? row.count / total : 0) * 100;
    const segment = `${colors[index % colors.length]} ${start}% ${end}%`;
    start = end;
    return segment;
  });
  return `conic-gradient(${segments.join(", ")})`;
}

export default function Dashboard() {
  const { user } = useAuth();
  const canReadWorkspaceDashboard = user?.role_key === "super_admin" || user?.permissions?.includes("dashboard:read");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(canReadWorkspaceDashboard);

  useEffect(() => {
    if (!canReadWorkspaceDashboard) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api.request("/dashboard/summary").then(setData).catch((issue) => setError(issue.message)).finally(() => setLoading(false));
  }, [canReadWorkspaceDashboard]);

  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }).toUpperCase();
  const firstName = user?.name?.split(" ")[0] || "there";

  if (!canReadWorkspaceDashboard) {
    const permissions = user?.permissions || [];
    return (
      <div>
        <PageHeader eyebrow={`${today} · YOUR WORKSPACE`} title={`Good to see you, ${firstName}`} description="Here’s an overview of your account, role, and workspace access." actions={<Link className="button button-primary" to="/profile">My profile →</Link>} />
        <div className="welcome-strip"><div className="welcome-icon">✳</div><div><strong>Welcome to AdminPro</strong><p>You’re signed in as <strong>{user?.role_name || "User"}</strong>. Workspace-wide metrics are visible to Admin and Super Admin roles.</p></div><div className="welcome-decoration">✦</div></div>
        <div className="stats-grid">
          <article className="stat-card"><div className="stat-top"><span>Account status</span><span className="stat-icon stat-green">✓</span></div><strong className="stat-value">{user?.is_active ? "Active" : "Inactive"}</strong><div className="stat-foot"><span className="stat-foot-dot green-dot" />{user?.email}</div></article>
          <article className="stat-card"><div className="stat-top"><span>Assigned role</span><span className="stat-icon stat-purple">◇</span></div><strong className="stat-value">{user?.role_name || "User"}</strong><div className="stat-foot"><span className="stat-foot-dot purple-dot" />Controls your access</div></article>
          <article className="stat-card"><div className="stat-top"><span>Permissions</span><span className="stat-icon stat-blue">⌑</span></div><strong className="stat-value">{permissions.length}</strong><div className="stat-foot"><span className="stat-foot-dot blue-dot" />Assigned to your role</div></article>
          <article className="stat-card"><div className="stat-top"><span>Member since</span><span className="stat-icon stat-amber">◷</span></div><strong className="stat-value">{shortDate(user?.created_at)}</strong><div className="stat-foot"><span className="stat-foot-dot amber-dot" />Account created</div></article>
        </div>
        <div className="dashboard-grid">
          <section className="panel distribution-panel"><div className="panel-heading"><div><h2>Your permissions</h2><p>Actions currently enabled for your account.</p></div><span className="soft-chip">{permissions.length} active</span></div>
            <div style={{ padding: "16px 20px 20px" }}>
              {permissions.length ? <div className="permission-tags">{permissions.map((permission) => <span className="permission-tag" key={permission}>{permission}</span>)}</div> : <EmptyState title="Standard User access" description="Your account has personal profile access. An administrator can assign additional roles or permissions if needed." />}
            </div>
          </section>
          <section className="panel activity-panel"><div className="panel-heading"><div><h2>Quick actions</h2><p>Manage your account and security settings.</p></div><span className="activity-clock">✳</span></div>
            <div style={{ padding: "18px 20px", display: "grid", gap: "10px" }}>
              <Link className="role-edit-button" to="/profile">Update your name or password <span>→</span></Link>
              {permissions.includes("users:read") && <Link className="role-edit-button" to="/users">View workspace users <span>→</span></Link>}
              {permissions.includes("roles:read") && <Link className="role-edit-button" to="/roles">View roles & permissions <span>→</span></Link>}
              {permissions.includes("audit:read") && <Link className="role-edit-button" to="/audit">View audit logs <span>→</span></Link>}
            </div>
          </section>
        </div>
        <div className="dashboard-footnote">⌑ <span>Access decisions are protected and recorded in your audit history.</span></div>
      </div>
    );
  }

  if (loading) return <Loading label="Loading your overview…" />;
  if (error) return <><PageHeader eyebrow="YOUR WORKSPACE" title={`Good to see you, ${firstName}`} description="Here's what's happening across your workspace." /><ErrorMessage>{error}</ErrorMessage></>;

  const total = data.users.total || 0;
  return (
    <div>
      <PageHeader eyebrow={`${today} · YOUR WORKSPACE`} title={`Good to see you, ${user?.name?.split(" ")[0] || "there"}`} description="Here’s a clear picture of your people and access today." actions={<span className="updated-note"><span>●</span> Live overview</span>} />
      <div className="welcome-strip"><div className="welcome-icon">✳</div><div><strong>Your workspace at a glance</strong><p>Keep an eye on user access and recent activity from one place.</p></div><div className="welcome-decoration">✦</div></div>
      <div className="stats-grid">
        <article className="stat-card"><div className="stat-top"><span>Total users</span><span className="stat-icon stat-blue">♙</span></div><strong className="stat-value">{data.users.total}</strong><div className="stat-foot"><span className="stat-foot-dot blue-dot" />Accounts in your workspace</div></article>
        <article className="stat-card"><div className="stat-top"><span>Active users</span><span className="stat-icon stat-green">✓</span></div><strong className="stat-value">{data.users.active}</strong><div className="stat-foot"><span className="stat-foot-dot green-dot" />Currently have access</div></article>
        <article className="stat-card"><div className="stat-top"><span>Inactive users</span><span className="stat-icon stat-amber">◌</span></div><strong className="stat-value">{data.users.inactive}</strong><div className="stat-foot"><span className="stat-foot-dot amber-dot" />Access is turned off</div></article>
        <article className="stat-card"><div className="stat-top"><span>Roles</span><span className="stat-icon stat-purple">◇</span></div><strong className="stat-value">{data.total_roles}</strong><div className="stat-foot"><span className="stat-foot-dot purple-dot" />Ways to organize access</div></article>
      </div>
      <div className="dashboard-grid">
        <section className="panel distribution-panel"><div className="panel-heading"><div><h2>People by role</h2><p>How access is distributed in your workspace.</p></div><span className="soft-chip">{total} total</span></div>
          {data.distribution.length ? <div className="distribution-content"><div className="donut-wrap"><div className="donut" style={{ background: chartBackground(data.distribution, total) }}><div className="donut-center"><strong>{total}</strong><span>people</span></div></div></div><div className="legend">{data.distribution.map((row, i) => <div className="legend-row" key={row.role}><span className="legend-color" style={{ background: colors[i % colors.length] }} /><span>{row.role}</span><strong>{row.count}</strong></div>)}</div></div> : <EmptyState title="No users yet" description="Once users join your workspace, their role distribution will show up here." />}
        </section>
        <section className="panel activity-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>A running record of what’s changing.</p></div><span className="activity-clock">◷</span></div>
          {data.recent_activities.length ? <div className="activity-list">{data.recent_activities.map((activity) => <div className="activity-row" key={activity.id}><span className="activity-avatar">{activity.actor_name.slice(0, 1).toUpperCase()}</span><div className="activity-copy"><strong>{activity.actor_name}</strong><span>{activity.action.replaceAll(".", " ")} · {activity.target}</span></div><time>{dateText(activity.created_at)}</time></div>)}</div> : <EmptyState title="A fresh start" description="Important workspace changes will appear here as they happen." />}
        </section>
      </div>
      <div className="dashboard-footnote">⌑ <span>Access decisions are protected and recorded in your audit history.</span></div>
    </div>
  );
}
