import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";

// Placeholder landing page per role. Replace with the real feed and dashboards.
export default function Home({ title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <main className="home">
      <h1>{title}</h1>
      <p className="sub">Signed in as <b className="em">{user.name}</b> ({user.role.replace("_", " ").toLowerCase()}).</p>
      <button className="btn" style={{ width: "auto", padding: "0 20px" }} onClick={async () => { await logout(); navigate("/login"); }}>Sign out</button>
    </main>
  );
}
