import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";
import Field from "../components/Field.jsx";
import { api } from "../api.js";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ email: "", code: "", newPassword: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const email = form.email.trim().toLowerCase();

  async function sendCode(e) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErrors({ email: "Enter a valid email address." });
    setErrors({}); setError(""); setLoading(true);
    try { const d = await api.forgotPassword({ email }); setInfo(d.message); setStep(2); }
    catch (err) { setError(err.message); } finally { setLoading(false); }
  }
  async function reset(e) {
    e.preventDefault();
    const errs = {};
    if (!/^\d{6}$/.test(form.code)) errs.code = "Enter the 6-digit code.";
    if (form.newPassword.length < 8 || !/[A-Za-z]/.test(form.newPassword) || !/\d/.test(form.newPassword)) errs.newPassword = "Use 8 or more characters with a letter and a number.";
    setErrors(errs); setError("");
    if (Object.keys(errs).length) return;
    setLoading(true);
    try {
      await api.resetPassword({ email, code: form.code, newPassword: form.newPassword });
      navigate("/login", { replace: true, state: { message: "Password updated. Sign in with your new password." } });
    } catch (err) { setError(err.message); setErrors(err.fields || {}); } finally { setLoading(false); }
  }

  return (
    <AuthShell headline={["Where Nepal’s", "businesses connect."]}>
      <h1>Reset password</h1>
      <p className="sub">{step === 1 ? "Enter your email and we’ll send you a code." : "Enter the code we emailed you and choose a new password."}</p>
      {error && <p className="banner" role="alert">{error}</p>}
      {step === 1 ? (
        <form onSubmit={sendCode} noValidate>
          <Field label="Email" type="email" autoComplete="email" placeholder="you@company.com" value={form.email} onChange={set("email")} error={errors.email} />
          <button className="btn" disabled={loading}>{loading ? "Sending…" : "Send code"}</button>
        </form>
      ) : (
        <form onSubmit={reset} noValidate>
          {info && <p className="notice" role="status">{info}</p>}
          <Field label="6-digit code" inputMode="numeric" maxLength={6} autoComplete="one-time-code" placeholder="123456" value={form.code} onChange={set("code")} error={errors.code} />
          <Field label="New password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={form.newPassword} onChange={set("newPassword")} error={errors.newPassword} />
          <button className="btn" disabled={loading}>{loading ? "Saving…" : "Update password"}</button>
        </form>
      )}
      <p className="switch"><Link to="/login" className="link">Back to sign in</Link></p>
    </AuthShell>
  );
}
