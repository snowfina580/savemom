import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { ErrorMessage } from "../components/UI.jsx";
import { useAuth } from "../services/AuthContext.jsx";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(values);
      navigate("/");
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-art">
        <div className="brand auth-brand"><span className="brand-mark">A</span><span>Admin<span className="brand-light">Pro</span></span></div>
        <div className="auth-art-content"><div className="art-kicker"><span /> CONTROL WITH CLARITY</div><h1>Your people.<br />Your permissions.<br /><span>One clear view.</span></h1><p>A calmer way to manage users, access and activity across your workspace.</p><div className="art-visual"><div className="visual-top"><span>WORKSPACE HEALTH</span><span className="visual-live">● LIVE</span></div><div className="visual-chart"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div><div className="visual-bottom"><span>Access activity</span><strong>All systems secure</strong></div></div></div>
        <div className="auth-footnote">ADMINPRO <span>•</span> SECURE ACCESS MANAGEMENT</div>
      </aside>
      <main className="auth-main"><div className="auth-card"><div className="mobile-auth-brand brand"><span className="brand-mark">A</span><span>Admin<span className="brand-light">Pro</span></span></div><div className="eyebrow">WELCOME BACK</div><h2>Sign in to your workspace</h2><p className="auth-subtitle">Enter your details below to continue.</p>
        <ErrorMessage>{error || location.state?.notice}</ErrorMessage>
        <form className="form-stack" onSubmit={submit}>
          <label>Email address<input type="email" autoComplete="email" placeholder="you@company.com" required value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} /></label>
          <label>Password<input type="password" autoComplete="current-password" placeholder="Enter your password" required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} /></label>
          <button className="button button-primary button-full" disabled={busy}>{busy ? "Signing you in…" : "Sign in"} <span>→</span></button>
        </form>
        <div className="auth-switch">New to AdminPro? <Link to="/register">Create an account</Link></div>
        <div className="auth-security">⌑ <span>Your account is protected with secure, encrypted authentication.</span></div>
      </div></main>
    </div>
  );
}
