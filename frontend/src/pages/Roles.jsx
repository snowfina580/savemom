import { useCallback, useEffect, useState } from "react";
import { api } from "../services/api.js";
import { EmptyState, ErrorMessage, Loading, Modal, PageHeader } from "../components/UI.jsx";
import { useAuth } from "../services/AuthContext.jsx";

export default function Roles() {
  const { user } = useAuth();
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ name: "", key: "", description: "", permissions: [] });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [roleRows, permissionRows] = await Promise.all([api.request("/roles"), api.request("/permissions")]);
      setRoles(roleRows);
      setPermissions(permissionRows);
    } catch (issue) {
      setError(issue.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  function create() {
    setModalError("");
    setForm({ name: "", key: "", description: "", permissions: [] });
    setModal({ mode: "create" });
  }

  function edit(role) {
    setModalError("");
    setForm({ name: role.name, key: role.key, description: role.description, permissions: role.permissions });
    setModal({ mode: "edit", role });
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setModalError("");
    try {
      if (modal.mode === "create") {
        await api.request("/roles", { method: "POST", body: JSON.stringify(form) });
      } else {
        const body = modal.role.is_system
          ? { description: form.description, permissions: form.permissions }
          : { name: form.name, description: form.description, permissions: form.permissions };
        await api.request(`/roles/${modal.role.id}`, { method: "PATCH", body: JSON.stringify(body) });
      }
      setModal(null);
      await load();
    } catch (issue) {
      setModalError(issue.message);
    } finally {
      setSaving(false);
    }
  }

  function togglePermission(key) {
    setForm((value) => ({ ...value, permissions: value.permissions.includes(key) ? value.permissions.filter((permission) => permission !== key) : [...value.permissions, key] }));
  }

  return <div>
    <PageHeader eyebrow="ACCESS CONTROL" title="Roles" description="Define role groups and the permissions each group can use." actions={(user?.role_key === "super_admin" || user?.permissions?.includes("roles:manage")) && <button className="button button-primary" onClick={create}><span>＋</span> Create role</button>} />
    <ErrorMessage>{error}</ErrorMessage>
    <div className="role-intro"><div className="role-intro-icon">◇</div><div><strong>Good access starts with the right role</strong><p>Assign a role to a user to give them a consistent set of permissions.</p></div></div>
    {loading ? <Loading label="Loading roles…" /> : roles.length ? <div className="roles-grid">{roles.map((role, index) => <article className={`role-card ${role.key === "super_admin" ? "role-card-highlight" : ""}`} key={role.id}><div className="role-card-top"><span className={`role-card-icon role-icon-${index % 4}`}>{role.key === "super_admin" ? "✦" : role.key === "admin" ? "◈" : "◇"}</span><span className={`role-type ${role.is_system ? "system-type" : ""}`}>{role.is_system ? "BUILT-IN" : "CUSTOM"}</span></div><h2>{role.name}</h2><p className="role-description">{role.description || "No description added."}</p><div className="role-access"><span>PERMISSIONS</span><strong>{role.key === "super_admin" ? "All access" : `${role.permissions.length} assigned`}</strong></div><div className="permission-tags">{role.key === "super_admin" ? <span className="permission-tag">All system permissions</span> : role.permissions.length ? role.permissions.slice(0, 4).map((permission) => <span className="permission-tag" key={permission}>{permission}</span>) : <span className="permission-empty">No permissions assigned</span>}{role.permissions.length > 4 && <span className="permission-tag">+{role.permissions.length - 4} more</span>}</div>{(user?.role_key === "super_admin" || user?.permissions?.includes("roles:manage")) && <button className="role-edit-button" onClick={() => edit(role)}>{role.key === "super_admin" ? "View role" : "Edit role"} <span>→</span></button>}</article>)}</div> : <EmptyState title="No roles found" description="Create a role to start organizing access." action={(user?.role_key === "super_admin" || user?.permissions?.includes("roles:manage")) ? <button className="button button-primary" onClick={create}>Create role</button> : null} />}
    {modal && <Modal title={modal.mode === "create" ? "Create a role" : `Edit ${modal.role.name}`} onClose={() => setModal(null)} wide>
      <form className="modal-form" onSubmit={save}>
        <p className="modal-intro">Roles make it easy to give the right people the right access.</p>
        <div className="form-grid"><label>Role name<input autoFocus required minLength="2" maxLength="50" value={form.name} disabled={Boolean(modal.role?.is_system)} onChange={(event) => setForm({ ...form, name: event.target.value, ...(modal.mode === "create" ? { key: event.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") } : {}) })} /></label>{modal.mode === "create" && <label>Role key<input required pattern="[a-z][a-z0-9_-]*" value={form.key} onChange={(event) => setForm({ ...form, key: event.target.value })} /><small className="field-hint">Lowercase letters, numbers, underscores or hyphens.</small></label>}</div>
        <label>Description<input maxLength="240" placeholder="What is this role for?" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        <div className="permission-select-heading"><div><strong>Permissions</strong><p>Choose what members of this role can do.</p></div>{modal.role?.key === "super_admin" && <span className="soft-chip">Always has full access</span>}</div>
        <div className="permission-check-grid">{permissions.map((permission) => <label className={`permission-check ${modal.role?.key === "super_admin" ? "permission-check-disabled" : ""}`} key={permission.key}><input type="checkbox" disabled={modal.role?.key === "super_admin"} checked={modal.role?.key === "super_admin" || form.permissions.includes(permission.key)} onChange={() => togglePermission(permission.key)} /><span><strong>{permission.key}</strong><small>{permission.description}</small></span></label>)}</div>
        <ErrorMessage>{modalError}</ErrorMessage>
        <div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button>{modal.role?.key !== "super_admin" && <button className="button button-primary" disabled={saving}>{saving ? "Saving…" : modal.mode === "create" ? "Create role" : "Save changes"}</button>}</div>
      </form>
    </Modal>}
  </div>;
}
