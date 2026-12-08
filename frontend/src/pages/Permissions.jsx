import { useEffect, useState } from "react";
import { api } from "../services/api.js";
import { EmptyState, ErrorMessage, Loading, Modal, PageHeader } from "../components/UI.jsx";
import { useAuth } from "../services/AuthContext.jsx";

export default function Permissions() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [modal, setModal] = useState(false);
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try { setItems(await api.request("/permissions")); }
    catch (issue) { setError(issue.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setModalError("");
    try {
      await api.request("/permissions", { method: "POST", body: JSON.stringify({ key, description }) });
      setModal(false);
      setKey("");
      setDescription("");
      await load();
    } catch (issue) {
      setModalError(issue.message);
    } finally {
      setSaving(false);
    }
  }

  return <div>
    <PageHeader eyebrow="ACCESS CONTROL" title="Permissions" description="A clear catalogue of actions that can be assigned to roles." actions={(user?.role_key === "super_admin" || user?.permissions?.includes("roles:manage")) && <button className="button button-primary" onClick={() => { setModalError(""); setModal(true); }}><span>＋</span> Create permission</button>} />
    <ErrorMessage>{error}</ErrorMessage>
    <div className="permission-notice"><span>i</span><p>Permissions are the building blocks of roles. Add a permission here, then assign it to a role in <strong>Roles</strong>.</p></div>
    <section className="panel table-panel"><div className="table-toolbar"><div><h2>Permission catalogue <span className="count-pill">{items.length}</span></h2><p>All available actions across your workspace.</p></div></div>
      {loading ? <Loading label="Loading permissions…" /> : items.length ? <div className="permission-list">{items.map((item, index) => <div className="permission-row" key={item.key}><span className={`permission-row-icon permission-row-${index % 4}`}>⌑</span><div><strong>{item.key}</strong><p>{item.description}</p></div><span className="permission-scope">{item.key.split(":")[0]}</span></div>)}</div> : <EmptyState title="No permissions yet" description="Create a permission to make it available to roles." />}</section>
    {modal && <Modal title="Create a permission" onClose={() => setModal(false)}><form className="modal-form" onSubmit={submit}><p className="modal-intro">Use a simple key such as <code>reports:read</code> to describe an action.</p><label>Permission key<input autoFocus required minLength="3" maxLength="80" pattern="[a-z][a-z0-9:_-]*" placeholder="reports:read" value={key} onChange={(event) => setKey(event.target.value)} /><small className="field-hint">Start with a lowercase letter. Use a colon to separate area and action.</small></label><label>Description<input maxLength="240" placeholder="View workspace reports" value={description} onChange={(event) => setDescription(event.target.value)} /></label><ErrorMessage>{modalError}</ErrorMessage><div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setModal(false)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? "Creating…" : "Create permission"}</button></div></form></Modal>}
  </div>;
}
