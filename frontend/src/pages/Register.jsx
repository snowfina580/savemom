import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { ErrorMessage } from "../components/UI.jsx";
import { useAuth } from "../services/AuthContext.jsx";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await register(values);
      navigate("/");
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page auth-page-register">
      <aside className="auth-art">
        <div className="brand auth-brand"><span className="brand-mark">A</span><span>Admin<span className="brand-light">Pro</span></span></div>
        <div className="auth-art-content"><div className="art-kicker"><span /> A BETTER WAY TO ADMIN</div><h1>Everything in<br />its right place.</h1><p>Get a clear picture of your team and access — with the controls to keep it that way.</p><div className="benefit-list"><div><b>✓</b><span>Know who has access to what</span></div><div><b>✓</b><span>Keep important changes accountable</span></div><div><b>✓</b><span>Manage your team in one place</span></div></div></div>
        <div className="auth-footnote">ADMINPRO <span>•</span> SECURE ACCESS MANAGEMENT</div>
      </aside>
      <main className="auth-main"><div className="auth-card"><div className="mobile-auth-brand brand"><span className="brand-mark">A</span><span>Admin<span className="brand-light">Pro</span></span></div><div className="eyebrow">GET STARTED</div><h2>Create your account</h2><p className="auth-subtitle">Your account will start with standard User access.</p>
        <ErrorMessage>{error}</ErrorMessage>
        <form className="form-stack" onSubmit={submit}>
          <label>Full name<input autoComplete="name" placeholder="Alex Morgan" minLength="2" maxLength="80" required value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} /></label>
          <label>Work email<input type="email" autoComplete="email" placeholder="you@company.com" required value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} /></label>
          <label>Password<input type="password" autoComplete="new-password" placeholder="At least 12 characters" minLength="12" maxLength="128" required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} /><small className="field-hint">Use at least 12 characters for a stronger password.</small></label>
          <button className="button button-primary button-full" disabled={busy}>{busy ? "Creating account…" : "Create account"} <span>→</span></button>
        </form>
        <div className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></div>
        <div className="auth-security">⌑ <span>Your account is protected with secure, encrypted authentication.</span></div>
      </div></main>
    </div>
  );
}
