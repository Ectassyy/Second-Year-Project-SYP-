import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";
import Field from "../components/Field.jsx";
import { useAuth } from "../auth.jsx";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "", keep: false });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "Enter a valid email address.";
    if (!form.password) errs.password = "Enter your password.";
    setErrors(errs); setServerError("");
    if (Object.keys(errs).length) return;
    setLoading(true);
    const email = form.email.trim().toLowerCase();
    try {
      const data = await login(email, form.password, form.keep);
      navigate(data.redirectTo, { replace: true });
    } catch (err) {
      if (err.data?.needsOtp) return navigate("/verify", { state: { email } });
      setServerError(err.message);
    } finally { setLoading(false); }
  }

  return (
    <AuthShell headline={["Where Nepal’s", "businesses connect."]}>
      <h1>Welcome back</h1>
      <p className="sub">Sign in to continue to your business network.</p>
      {location.state?.message && <p className="notice" role="status">{location.state.message}</p>}
      {serverError && <p className="banner" role="alert">{serverError}</p>}
      <form onSubmit={onSubmit} noValidate>
        <Field label="Email" type="email" autoComplete="email" placeholder="you@company.com" value={form.email} onChange={set("email")} error={errors.email} />
        <Field label="Password" type="password" autoComplete="current-password" placeholder="Enter your password" value={form.password} onChange={set("password")} error={errors.password}
          labelRight={<Link to="/forgot-password" className="link">Forgot password?</Link>} />
        <label className="check"><input type="checkbox" checked={form.keep} onChange={(e) => setForm({ ...form, keep: e.target.checked })} /> Keep me signed in</label>
        <button className="btn" disabled={loading}>{loading ? "Signing in…" : "Sign in"}</button>
      </form>
      <p className="switch">New to BizLink? <Link to="/register" className="link">Create an account</Link></p>
    </AuthShell>
  );
}
