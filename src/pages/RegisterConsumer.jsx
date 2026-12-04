import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";
import Field from "../components/Field.jsx";
import { api } from "../api.js";

export default function RegisterConsumer() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    const phone = form.phone.replace(/[\s-]/g, "");
    const errs = {};
    if (form.name.trim().length < 2) errs.name = "Enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "Enter a valid email address.";
    if (!/^\+?\d{7,15}$/.test(phone)) errs.phone = "Enter a valid phone number, e.g. +977 98XXXXXXXX.";
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) errs.password = "Use 8 or more characters with a letter and a number.";
    setErrors(errs); setServerError("");
    if (Object.keys(errs).length) return;
    setLoading(true);
    try {
      await api.registerConsumer({ name: form.name.trim(), email: form.email.trim().toLowerCase(), phone, password: form.password });
      navigate("/login", { state: { message: "Account created. Sign in to continue." } });
    } catch (err) { setServerError(err.message); setErrors(err.fields || {}); }
    finally { setLoading(false); }
  }

  return (
    <AuthShell headline={["Follow markets and", "join the conversation."]}>
      <h1>Create your account</h1>
      <p className="sub">A personal account to read news, track stocks and follow businesses.</p>
      {serverError && <p className="banner" role="alert">{serverError}</p>}
      <form onSubmit={onSubmit} noValidate>
        <Field label="Full name" autoComplete="name" placeholder="Sita Karki" value={form.name} onChange={set("name")} error={errors.name} />
        <Field label="Email" type="email" autoComplete="email" placeholder="you@email.com" value={form.email} onChange={set("email")} error={errors.email} />
        <Field label="Phone" type="tel" autoComplete="tel" placeholder="+977 98XXXXXXXX" value={form.phone} onChange={set("phone")} error={errors.phone} />
        <Field label="Password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={form.password} onChange={set("password")} error={errors.password} />
        <button className="btn" disabled={loading}>{loading ? "Creating account…" : "Continue"}</button>
      </form>
      <p className="switch">Registering a company? <Link to="/signup" className="link">Create a business account</Link></p>
    </AuthShell>
  );
}
