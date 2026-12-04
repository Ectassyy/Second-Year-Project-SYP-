import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { api } from "../api.js";
import VerificationBanner from "../components/VerificationBanner.jsx";

// Placeholder landing page per role. Replace with the real feed later.
// Business owners also see where their verification stands.
export default function Home({ title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [business, setBusiness] = useState(null);

  useEffect(() => {
    if (user.role !== "BUSINESS_OWNER") return;
    api.me().then((d) => setBusiness(d.business)).catch(() => setBusiness(null));
  }, [user.role]);

  return (
    <main className="home">
      <VerificationBanner business={business} />
      <h1>{title}</h1>
      <p className="sub">Signed in as <b className="em">{user.name}</b> ({user.role.replace("_", " ").toLowerCase()}).</p>
      <button className="btn" style={{ width: "auto", padding: "0 20px" }} onClick={async () => { await logout(); navigate("/login"); }}>Sign out</button>
    </main>
  );
}
