import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, CloudUpload, Clock, Cpu, Ellipsis, Factory, FileText, Package, ShoppingBag, UtensilsCrossed, X, CircleCheck } from "lucide-react";
import AuthShell from "../components/AuthShell.jsx";
import Field from "../components/Field.jsx";
import Stepper from "../components/Stepper.jsx";
import { api } from "../api.js";

const ICONS = { retail: ShoppingBag, manufacturing: Factory, "it services": Cpu, wholesale: Package, "food & beverage": UtensilsCrossed, "food & drink": UtensilsCrossed, other: Ellipsis };
// API enum values for the company size cards.
const SIZES = [["SMALL", "Small", "1–10 staff"], ["MEDIUM", "Medium", "11–100 staff"], ["LARGE", "Large", "100+ staff"]];
const MAX_FILES = 3, MAX_MB = 5;
// Server upload field names (one file each), shown as a "what is this file?" choice per document.
const DOC_KINDS = [["certificate", "Registration certificate"], ["pan", "PAN / VAT certificate"], ["citizenship", "Citizenship"]];
const slug = (n) => n.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const HEADLINE = ["Grow your", "business with a", "verified network."];

export default function SignupBusiness() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [acc, setAcc] = useState({ fullName: "", businessName: "", phone: "", email: "", password: "" });
  const [types, setTypes] = useState([]);
  const [picked, setPicked] = useState([]);
  const [size, setSize] = useState("SMALL");
  const [pan, setPan] = useState("");
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef(null);
  const set = (k) => (e) => setAcc({ ...acc, [k]: e.target.value });

  useEffect(() => { api.businessTypes().then(setTypes).catch(() => setServerError("Could not load business types. Is the server running?")); }, []);
  const chosen = types.filter((t) => picked.includes(t.id));
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  function next() {
    const errs = {};
    const phone = acc.phone.replace(/[\s-]/g, "");
    if (step === 1) {
      if (acc.fullName.trim().length < 2) errs.fullName = "Enter your full name.";
      if (acc.businessName.trim().length < 2) errs.businessName = "Enter your business name.";
      if (!/^\+?\d{7,15}$/.test(phone)) errs.contactNumber = "Enter a valid phone number.";
      if (!/^\S+@\S+\.\S+$/.test(acc.email)) errs.email = "Enter a valid work email.";
      if (acc.password.length < 8 || !/[A-Za-z]/.test(acc.password) || !/\d/.test(acc.password)) errs.password = "Use 8 or more characters with a letter and a number.";
    }
    if (step === 2 && !picked.length) errs.businessTypes = "Pick at least one industry.";
    setErrors(errs); setServerError("");
    if (!Object.keys(errs).length) setStep(step + 1);
  }

  function addFiles(list) {
    const next = [...files];
    for (const f of list) {
      if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) return setErrors({ documents: "Use a PDF, JPG or PNG file." });
      if (f.size > MAX_MB * 1024 * 1024) return setErrors({ documents: `Each file must be ${MAX_MB} MB or smaller.` });
      if (next.length >= MAX_FILES) return setErrors({ documents: `You can upload up to ${MAX_FILES} files.` });
      const free = DOC_KINDS.find(([k]) => !next.some((d) => d.kind === k));
      next.push({ file: f, kind: free[0] });
    }
    setErrors({}); setFiles(next);
  }

  async function submit(e) {
    e.preventDefault();
    if (pan.trim() && !/^\d{9}$/.test(pan.trim())) return setErrors({ panNumber: "PAN / VAT must be 9 digits." });
    if (!files.length) return setErrors({ documents: "Upload at least one registration document." });
    setServerError(""); setLoading(true);
    const email = acc.email.trim().toLowerCase();
    const fd = new FormData();
    fd.append("businessName", acc.businessName.trim());
    fd.append("fullName", acc.fullName.trim());
    fd.append("email", email);
    fd.append("contactNumber", acc.phone.replace(/[\s-]/g, ""));
    fd.append("password", acc.password);
    fd.append("scale", size);
    if (pan.trim()) fd.append("panNumber", pan.trim());
    fd.append("businessTypes", JSON.stringify(picked));
    files.forEach(({ file, kind }) => fd.append(kind, file));
    try {
      await api.registerBusiness(fd);
      navigate("/verify", { state: { email } });
    } catch (err) {
      setServerError(err.message); setErrors(err.fields || {});
      if (err.fields?.businessTypes || err.fields?.scale) setStep(2);
      else if (err.fields && Object.keys(err.fields).length) setStep(1);
    } finally { setLoading(false); }
  }

  return (
    <AuthShell headline={HEADLINE}>
      <Stepper step={step} />
      <p className="eyebrow">Step {step} of 3</p>
      {serverError && <p className="banner" role="alert">{serverError}</p>}

      {step === 1 && (
        <>
          <h1 className="h-sm">Create your account</h1>
          <p className="sub sm">Tell us about you and your business.</p>
          <form onSubmit={(e) => { e.preventDefault(); next(); }} noValidate>
            <div className="grid2">
              <Field label="Full name" autoComplete="name" placeholder="Ram Shrestha" value={acc.fullName} onChange={set("fullName")} error={errors.fullName} />
              <Field label="Business name" placeholder="Shrestha Traders" value={acc.businessName} onChange={set("businessName")} error={errors.businessName} />
              <Field label="Phone" type="tel" autoComplete="tel" placeholder="+977 98XXXXXXXX" value={acc.phone} onChange={set("phone")} error={errors.contactNumber} />
              <Field label="Work email" type="email" autoComplete="email" placeholder="you@company.com" value={acc.email} onChange={set("email")} error={errors.email} />
            </div>
            <Field label="Password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={acc.password} onChange={set("password")} error={errors.password} />
            <button className="btn">Continue</button>
          </form>
        </>
      )}

      {step === 2 && (
        <>
          <h1 className="h-sm">What does your business do?</h1>
          <p className="sub sm">Pick all that apply. We’ll add you to matching rooms.</p>
          <form onSubmit={(e) => { e.preventDefault(); next(); }} noValidate>
            <fieldset>
              <legend>Industry</legend>
              <div className="cards3">
                {types.map((t) => {
                  const Icon = ICONS[t.name.toLowerCase()] || Ellipsis, on = picked.includes(t.id);
                  return (
                    <button type="button" key={t.id} aria-pressed={on} className={`card ind ${on ? "on" : ""}`} onClick={() => toggle(t.id)}>
                      <Icon size={20} strokeWidth={1.75} />
                      <span>{t.name}</span>
                      {on && <i className="tick"><Check size={11} strokeWidth={3} /></i>}
                    </button>
                  );
                })}
              </div>
              {errors.businessTypes && <p className="err" role="alert">{errors.businessTypes}</p>}
            </fieldset>
            <fieldset>
              <legend>Company size</legend>
              <div className="cards3">
                {SIZES.map(([v, l, s]) => (
                  <button type="button" key={v} aria-pressed={size === v} className={`card size ${size === v ? "on" : ""}`} onClick={() => setSize(v)}>
                    <b>{l}</b><small>{s}</small>
                  </button>
                ))}
              </div>
            </fieldset>
            <p className="info" aria-live="polite">
              {chosen.length ? <>You will join {chosen.map((t) => <strong key={t.id}>#{slug(t.name)} </strong>)}</> : "Pick an industry to see which rooms you will join."}
            </p>
            <div className="actions">
              <button type="button" className="btn ghost" onClick={() => setStep(1)}><ArrowLeft size={16} /> Back</button>
              <button className="btn">Continue</button>
            </div>
          </form>
        </>
      )}

      {step === 3 && (
        <>
          <h1 className="h-sm">Verify your business</h1>
          <p className="sub sm">Upload your registration so we can confirm you’re a real business.</p>
          <form onSubmit={submit} noValidate>
            <Field label="PAN / VAT number" inputMode="numeric" placeholder="e.g. 123456789" value={pan} onChange={(e) => setPan(e.target.value)} error={errors.panNumber} />
            <div className="field">
              <div className="label-row"><span className="lbl">Registration documents</span></div>
              <div className={`drop ${drag ? "drag" : ""}`}
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}>
                <CloudUpload size={24} strokeWidth={1.75} />
                <p>Drop documents or <button type="button" className="link-btn" onClick={() => inputRef.current?.click()}>browse</button></p>
                <small>PDF, JPG or PNG up to {MAX_MB} MB</small>
                <input ref={inputRef} type="file" hidden multiple accept=".pdf,.jpg,.jpeg,.png" aria-label="Choose registration documents"
                  onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
              </div>
              {errors.documents && <p className="err" role="alert">{errors.documents}</p>}
            </div>
            <ul className="files">
              {files.map(({ file, kind }, i) => (
                <li key={file.name + i}>
                  <FileText size={20} strokeWidth={1.75} />
                  <div><b>{file.name}</b><small><CircleCheck size={12} /> Added</small></div>
                  <select value={kind} aria-label={`Document type for ${file.name}`}
                    onChange={(e) => setFiles(files.map((d, j) => (j === i ? { ...d, kind: e.target.value } : d)))}>
                    {DOC_KINDS.filter(([k]) => k === kind || !files.some((d) => d.kind === k)).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                  </select>
                  <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}><X size={16} /></button>
                </li>
              ))}
            </ul>
            <p className="info"><Clock size={16} /> Review usually takes 1–2 business days.</p>
            <div className="actions">
              <button type="button" className="btn ghost" onClick={() => setStep(2)}><ArrowLeft size={16} /> Back</button>
              <button className="btn" disabled={loading}>{loading ? "Submitting…" : "Submit for review"}</button>
            </div>
          </form>
        </>
      )}
      <p className="switch">Already on BizLink? <Link to="/login" className="link">Sign in</Link> · <Link to="/register" className="link">Personal account</Link></p>
    </AuthShell>
  );
}
