import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { ChartColumn, Building2, Flag, LayoutGrid, LogOut, MessagesSquare, Search, Settings, ShieldCheck, Users } from "lucide-react";
import { Logo } from "../../components/AuthShell.jsx";
import { useAuth } from "../../auth.jsx";
import { adminApi } from "../../api.js";
import { initials } from "./format.js";

// Sidebar + top bar from the Admin Dashboard design. Items marked `soon` are not built yet:
// they look like the design but are not links (hover shows "Coming soon").
const NAV = [
  { group: "Overview", items: [
    { to: "/admin", end: true, label: "Dashboard", Icon: LayoutGrid },
    { label: "Analytics", Icon: ChartColumn, soon: true },
  ] },
  { group: "Management", items: [
    { label: "Businesses", Icon: Building2, soon: true },
    { to: "/admin/verification", label: "Verification", Icon: ShieldCheck, badge: "pendingVerification" },
    { label: "Moderation", Icon: Flag, soon: true },
    { label: "Chatrooms", Icon: MessagesSquare, soon: true },
    { label: "Users", Icon: Users, soon: true },
  ] },
  { group: "System", items: [{ label: "Settings", Icon: Settings, soon: true }] },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState("");

  // Pages call refresh() after approving or rejecting so the counts and the sidebar badge update.
  const refresh = useCallback(() => {
    adminApi.stats().then((s) => { setStats(s); setStatsError(""); }).catch((e) => setStatsError(e.message));
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  async function signOut() { await logout(); navigate("/login", { replace: true }); }

  return (
    <div className="admin">
      <aside className="adm-side">
        <Logo />
        <nav aria-label="Admin">
          {NAV.map(({ group, items }) => (
            <div key={group} className="adm-group">
              <p className="adm-group-title">{group}</p>
              {items.map(({ to, end, label, Icon, soon, badge }) => soon ? (
                <span key={label} className="adm-link soon" aria-disabled="true" title="Coming soon">
                  <Icon size={18} strokeWidth={1.75} /> {label}
                </span>
              ) : (
                <NavLink key={label} to={to} end={end} className={({ isActive }) => `adm-link ${isActive ? "active" : ""}`}>
                  <Icon size={18} strokeWidth={1.75} /> {label}
                  {badge && stats?.[badge] > 0 && <span className="adm-count">{stats[badge]}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <button type="button" className="adm-link adm-signout" onClick={signOut}><LogOut size={18} strokeWidth={1.75} /> Sign out</button>
      </aside>

      <div className="adm-main">
        <header className="adm-top">
          <label className="adm-search" title="Search is coming soon">
            <Search size={16} strokeWidth={1.75} />
            <input placeholder="Search businesses, users, posts" disabled aria-label="Search (coming soon)" />
          </label>
          <span className="adm-role">Admin</span>
          <span className="adm-avatar" title={user.name}>{initials(user.name)}</span>
        </header>
        <main className="adm-body">
          {statsError && <p className="banner" role="alert">{statsError}</p>}
          <Outlet context={{ stats, refresh }} />
        </main>
      </div>
    </div>
  );
}
