import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { MailCheck } from "lucide-react";
import AuthShell from "../components/AuthShell.jsx";
import { api } from "../api.js";

const EXPIRY = 5 * 60, COOLDOWN = 30; // the API issues codes valid for 5 minutes
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function VerifyOtp() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const email = state?.email;
  const [digits, setDigits] = useState(Array(6).fill(""));
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [left, setLeft] = useState(EXPIRY);
  const [cool, setCool] = useState(COOLDOWN);
  const refs = useRef([]);

  useEffect(() => {
    const t = setInterval(() => { setLeft((s) => Math.max(0, s - 1)); setCool((s) => Math.max(0, s - 1)); }, 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { refs.current[0]?.focus(); }, []);

  if (!email) return <Navigate to="/login" replace />;
  const code = digits.join("");

  function change(i, v) {
    const d = v.replace(/\D/g, "").slice(-1);
    const n = [...digits]; n[i] = d; setDigits(n);
    if (d && i < 5) refs.current[i + 1]?.focus();
  }
  const keyDown = (i, e) => { if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus(); };
  function paste(e) {
    const t = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!t) return;
    e.preventDefault();
    setDigits(Array.from({ length: 6 }, (_, i) => t[i] || ""));
    refs.current[Math.min(t.length, 5)]?.focus();
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (code.length !== 6) return;
    setError(""); setInfo(""); setLoading(true);
    try {
      await api.verifyOtp({ email, code });
      navigate("/login", { replace: true, state: { message: "Email verified. Sign in to continue." } });
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function resend() {
    setError(""); setInfo("");
    try {
      const d = await api.resendOtp({ email });
      setInfo(d.message); setCool(COOLDOWN); setLeft(EXPIRY); setDigits(Array(6).fill("")); refs.current[0]?.focus();
    } catch (err) { setError(err.message); }
  }

  return (
    <AuthShell headline={["Almost there. Just", "confirm it’s you."]}>
      <span className="mail-tile"><MailCheck size={24} strokeWidth={1.75} /></span>
      <h1 className="h-md">Check your inbox</h1>
      <p className="sub">We sent a 6-digit code to <b className="em">{email}</b></p>
      {error && <p className="banner" role="alert">{error}</p>}
      {info && <p className="notice" role="status">{info}</p>}
      <form onSubmit={onSubmit}>
        <div className="otp" onPaste={paste}>
          {digits.map((d, i) => (
            <input key={i} ref={(el) => (refs.current[i] = el)} value={d} inputMode="numeric" maxLength={1}
              autoComplete={i === 0 ? "one-time-code" : "off"} aria-label={`Digit ${i + 1} of 6`}
              onChange={(e) => change(i, e.target.value)} onKeyDown={(e) => keyDown(i, e)} />
          ))}
        </div>
        <p className="hint">{left > 0 ? `Code expires in ${mmss(left)}` : "This code has expired. Request a new one."}</p>
        <button className="btn" disabled={code.length !== 6 || loading}>{loading ? "Verifying…" : "Verify email"}</button>
      </form>
      <p className="switch tight">
        Didn’t get it?{" "}
        {cool > 0 ? <>Resend in <span className="mono">{mmss(cool)}</span></> : <button type="button" className="link-btn" onClick={resend}>Resend code</button>}
      </p>
      <p className="switch tight">Wrong email? <Link to="/signup" className="link">Change it</Link></p>
    </AuthShell>
  );
}
