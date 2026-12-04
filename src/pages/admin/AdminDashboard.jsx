import { useCallback, useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Building2, Check, FileText, Flag, ShieldCheck, Users, X } from "lucide-react";
import { adminApi } from "../../api.js";
import RejectDialog from "./RejectDialog.jsx";
import { number, timeAgo } from "./format.js";

export default function AdminDashboard() {
  const { stats, refresh } = useOutletContext();
  const [queue, setQueue] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [rejecting, setRejecting] = useState(null);

  const loadQueue = useCallback(() => {
    adminApi.businesses("PENDING").then((list) => setQueue(list.slice(0, 4))).catch((e) => setError(e.message));
  }, []);
  useEffect(() => { loadQueue(); }, [loadQueue]);

  async function decide(b, decision, reason) {
    setBusyId(b.id); setError(""); setNotice("");
    try {
      const d = await adminApi.decide(b.id, decision, reason);
      setNotice(`${b.name}: ${d.message.toLowerCase()}`);
      setRejecting(null); loadQueue(); refresh();
    } catch (e) { setError(e.message); }
    finally { setBusyId(null); }
  }

  const cards = [
    { label: "Total businesses", value: stats?.totalBusinesses, note: stats ? `+${stats.newThisWeek} this week` : "", Icon: Building2, tone: "green" },
    { label: "Pending verification", value: stats?.pendingVerification, note: stats ? `${stats.pendingOlderThan48h} older than 48h` : "", Icon: ShieldCheck, tone: "amber" },
    { label: "Flagged content", value: stats?.flaggedContent, note: "Available with moderation", Icon: Flag, tone: "red" },
    { label: "Active users today", value: stats?.activeUsersToday, note: "Available with activity tracking", Icon: Users, tone: "green" },
  ];

  return (
    <>
      <h1 className="adm-h1">Platform overview</h1>
      <p className="sub">Monitor growth, verify businesses and moderate content.</p>
      {error && <p className="banner" role="alert">{error}</p>}
      {notice && <p className="notice" role="status">{notice}</p>}

      <section className="stat-grid" aria-label="Key numbers">
        {cards.map(({ label, value, note, Icon, tone }) => (
          <div key={label} className="stat">
            <div className="stat-head"><span>{label}</span><Icon size={20} strokeWidth={1.75} className={`tone-${tone}`} /></div>
            <b className="stat-num">{stats ? number(value) : "…"}</b>
            <small>{note}</small>
          </div>
        ))}
      </section>

      <section className="panel">
        <div className="panel-head"><div><h2>Platform activity</h2><small>Last 7 days</small></div></div>
        <p className="empty">The activity chart (new sign-ups and messages) appears once chatrooms and the feed are live.</p>
      </section>

      <div className="panel-grid">
        <section className="panel">
          <div className="panel-head"><h2>Business verification queue</h2><Link to="/admin/verification" className="link">View all</Link></div>
          {queue === null ? <p className="empty">Loading…</p> : queue.length === 0 ? <p className="empty">No businesses are waiting for review.</p> : (
            <ul className="rows">
              {queue.map((b) => (
                <li key={b.id}>
                  <span className="row-icon"><FileText size={18} strokeWidth={1.75} /></span>
                  <div className="row-text">
                    <Link to={`/admin/verification?id=${b.id}`} className="row-title">{b.name}</Link>
                    <small>{b.panNumber ? `PAN ${b.panNumber}` : "No PAN"} · {b.types.join(", ")} · {timeAgo(b.submittedAt)}</small>
                  </div>
                  <button type="button" className="btn sm ghost" disabled={busyId === b.id} onClick={() => setRejecting(b)}><X size={14} /> Reject</button>
                  <button type="button" className="btn sm" disabled={busyId === b.id} onClick={() => decide(b, "VERIFIED")}><Check size={14} /> Approve</button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Recent moderation</h2></div>
          <p className="empty">No reports yet. Flagged posts and messages will appear here once the feed and chat are live.</p>
        </section>
      </div>

      {rejecting && (
        <RejectDialog business={rejecting} busy={busyId === rejecting.id}
          onCancel={() => setRejecting(null)} onConfirm={(reason) => decide(rejecting, "REJECTED", reason)} />
      )}
    </>
  );
}
