import { useState } from "react";
import { useAuth } from "../services/AuthContext.jsx";
import { api } from "../services/api.js";
import { ErrorMessage, PageHeader } from "../components/UI.jsx";

export default function Profile() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (Boolean(currentPassword) !== Boolean(newPassword)) {
      setError(newPassword ? "Enter your current password to set a new password." : "Enter a new password (at least 12 characters) or clear your current password.");
      return;
    }
    setSaving(true);
    const body = { name };
    if (newPassword) {
      body.current_password = currentPassword;
      body.new_password = newPassword;
    }
    try {
      const updated = await api.request("/profile/me", { method: "PATCH", body: JSON.stringify(body) });
      setUser(updated);
      setCurrentPassword("");
      setNewPassword("");
      setMessage(newPassword ? "Profile and password updated. Other refresh sessions have been revoked; this session will expire shortly." : "Your profile has been updated.");
    } catch (issue) {
      setError(issue.message);
    } finally {
      setSaving(false);
    }
  }

  return <div>
    <PageHeader eyebrow="YOUR ACCOUNT" title="My profile" description="Manage your personal details and keep your sign-in secure." />
    <div className="profile-layout"><section className="panel profile-card"><div className="profile-card-top"><span className="profile-large-avatar">{user?.name?.slice(0, 1).toUpperCase()}</span><div><h2>{user?.name}</h2><p>{user?.role_name || "Member"} <span>·</span> {user?.email}</p></div></div>
      <div className="profile-meta"><div><span>EMAIL ADDRESS</span><strong>{user?.email}</strong><small>Contact your workspace admin to change this.</small></div><div><span>ACCESS ROLE</span><strong>{user?.role_name || "Member"}</strong><small>Your role controls what you can access.</small></div></div>
    </section>
    <section className="panel profile-form-panel"><div className="panel-heading"><div><h2>Personal details</h2><p>Only your name can be changed here.</p></div></div><ErrorMessage>{error}</ErrorMessage>{message && <div className="alert alert-success">{message}</div>}
      <form className="profile-form" onSubmit={submit}><label>Full name<input required minLength="2" maxLength="80" value={name} onChange={(event) => setName(event.target.value)} /></label><div className="form-divider" /><div className="password-heading"><strong>Change password</strong><p>Leave both password fields blank if you don’t want to change it.</p></div><label>Current password<input type="password" autoComplete="current-password" required={Boolean(newPassword)} value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><label>New password<input type="password" autoComplete="new-password" minLength="12" maxLength="128" placeholder="At least 12 characters" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /><small className="field-hint">At least 12 characters. Changing your password signs out other sessions.</small></label><div className="profile-save"><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button></div></form>
    </section></div>
  </div>;
}
