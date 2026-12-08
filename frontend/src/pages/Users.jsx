import { useCallback, useEffect, useState } from "react";
import { api } from "../services/api.js";
import { useAuth } from "../services/AuthContext.jsx";
import { EmptyState, ErrorMessage, Loading, Modal, PageHeader, StatusBadge } from "../components/UI.jsx";

const initialForm = { name: "", email: "", password: "", role_id: "", is_active: true };
const timeText = (value) => value ? new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "Never";

export default function Users() {
  const { user: currentUser } = useAuth();
  const [rows, setRows] = useState([]);
  const [roles, setRoles] = useState([]);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const canCreate = currentUser?.role_key === "super_admin" || currentUser?.permissions?.includes("users:create");
  const canUpdate = currentUser?.role_key === "super_admin" || currentUser?.permissions?.includes("users:update");
  const canDeactivate = currentUser?.role_key === "super_admin" || currentUser?.permissions?.includes("users:delete");
  const canReadRoles = currentUser?.role_key === "super_admin" || currentUser?.permissions?.includes("roles:read");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), page_size: "10" });
      if (query.trim()) params.set("search", query.trim());
      if (active !== "") params.set("active", active);
      if (roleFilter) params.set("role_id", roleFilter);
      const result = await api.request(`/users?${params}`);
      setRows(result.items);
      setTotal(result.total);
    } catch (issue) {
      setError(issue.message);
    } finally {
      setLoading(false);
    }
  }, [page, query, active, roleFilter]);

  useEffect(() => {
    if (canReadRoles) api.request("/roles").then(setRoles).catch((issue) => setError(issue.message));
  }, [canReadRoles]);
  useEffect(() => { const timer = setTimeout(load, 250); return () => clearTimeout(timer); }, [load]);

  function openCreate() {
    setModalError("");
    setForm({ ...initialForm, role_id: roles.find((role) => role.key === "user")?.id || "" });
    setModal({ mode: "create" });
  }

  function openEdit(row) {
    setModalError("");
    setForm({ name: row.name, email: row.email, password: "", role_id: row.role_id || "", is_active: row.is_active });
    setModal({ mode: "edit", row });
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setModalError("");
    try {
      if (modal.mode === "create") {
        await api.request("/users", { method: "POST", body: JSON.stringify(form) });
      } else {
        const { password, ...userFields } = form;
        const changes = password ? { ...userFields, password } : userFields;
        await api.request(`/users/${modal.row.id}`, { method: "PATCH", body: JSON.stringify(changes) });
      }
      setModal(null);
      await load();
    } catch (issue) {
      setModalError(issue.message);
    } finally {
      setSaving(false);
    }
  }

  async function deactivate(row) {
    if (!window.confirm(`Deactivate ${row.name}? They will no longer be able to sign in.`)) return;
    try {
      await api.request(`/users/${row.id}`, { method: "DELETE" });
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  const pages = Math.ceil(total / 10);
  return (
    <div>
      <PageHeader eyebrow="PEOPLE & ACCESS" title="Users" description="Manage the people who can access your workspace." actions={canCreate && <button className="button button-primary" onClick={openCreate}><span>＋</span> Add user</button>} />
      <ErrorMessage>{error}</ErrorMessage>
      <section className="panel table-panel">
        <div className="table-toolbar"><div><h2>All users <span className="count-pill">{total}</span></h2><p>Search your team and manage account access.</p></div><div className="filters"><label className="search-field"><span>⌕</span><input aria-label="Search users" placeholder="Search name or email…" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></label><select aria-label="Filter users by status" value={active} onChange={(event) => { setActive(event.target.value); setPage(1); }}><option value="">All statuses</option><option value="true">Active</option><option value="false">Inactive</option></select>{canReadRoles && <select aria-label="Filter users by role" value={roleFilter} onChange={(event) => { setRoleFilter(event.target.value); setPage(1); }}><option value="">All roles</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select>}</div></div>
        {loading ? <Loading label="Loading users…" /> : rows.length ? <>
          <div className="table-scroll"><table><thead><tr><th>PERSON</th><th>ROLE</th><th>STATUS</th><th>LAST SIGN IN</th><th>JOINED</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
            {rows.map((row) => <tr key={row.id}><td><div className="person-cell"><span className="table-avatar">{row.name.slice(0, 1).toUpperCase()}</span><span><strong>{row.name}</strong><small>{row.email}</small></span></div></td><td><span className="role-pill">{row.role_name || "No role"}</span></td><td><StatusBadge active={row.is_active} /></td><td className="muted-cell">{timeText(row.last_login)}</td><td className="muted-cell">{timeText(row.created_at)}</td><td><div className="row-actions">{canUpdate && <button className="text-button" onClick={() => openEdit(row)}>Edit</button>}{canDeactivate && row.is_active && row.id !== currentUser?.id && <button className="text-button text-danger" onClick={() => deactivate(row)}>Deactivate</button>}</div></td></tr>)}
          </tbody></table></div>
          <div className="pagination"><span>Showing {total ? ((page - 1) * 10) + 1 : 0}–{Math.min(page * 10, total)} of {total}</span><div><button disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>← Previous</button><button disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next →</button></div></div>
        </> : <EmptyState title={query ? "No users match that search" : "Your team starts here"} description={query ? "Try a different name or email address." : "Add a user to give someone access to this workspace."} action={!query && canCreate ? <button className="button button-secondary" onClick={openCreate}>＋ Add first user</button> : null} />}
      </section>
      {modal && <Modal title={modal.mode === "create" ? "Add a user" : "Edit user"} onClose={() => setModal(null)}>
        <form className="modal-form" onSubmit={save}>
          <p className="modal-intro">{modal.mode === "create" ? "Create an account and choose the right level of access." : "Update account details and access for this person."}</p>
          <label>Full name<input autoFocus required minLength="2" maxLength="80" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label>Email address<input type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
          {modal.mode === "create" ? <label>Temporary password<input type="password" minLength="12" required placeholder="At least 12 characters" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /><small className="field-hint">Share this securely and ask them to update it after signing in.</small></label> : <label>New password <span className="optional">(optional)</span><input type="password" minLength="12" placeholder="Leave blank to keep current password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label>}
          {canReadRoles && <label>Role<select required value={form.role_id} onChange={(event) => setForm({ ...form, role_id: event.target.value })}><option value="" disabled>Select a role</option>{roles.filter((role) => currentUser?.role_key === "super_admin" || role.key !== "super_admin").map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label>}
          {modal.mode === "edit" && <label className="checkbox-row"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} /><span><strong>Account is active</strong><small>Inactive users cannot sign in.</small></span></label>}
          <ErrorMessage>{modalError}</ErrorMessage>
          <div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : modal.mode === "create" ? "Create user" : "Save changes"}</button></div>
        </form>
      </Modal>}
    </div>
  );
}
