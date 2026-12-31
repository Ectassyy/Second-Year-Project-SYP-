import { useCallback, useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { Check, ExternalLink, FileText, X } from "lucide-react";
import { adminApi } from "../../api.js";
import RejectDialog from "./RejectDialog.jsx";
import { DOC_LABELS, SCALE_LABELS, STATUS_LABELS, timeAgo } from "./format.js";

const TABS = ["PENDING", "VERIFIED", "REJECTED"];
const COUNT_KEY = { PENDING: "pendingVerification", VERIFIED: "verified", REJECTED: "rejected" };

export default function Verification() {
  const { stats, refresh } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState("PENDING");
  const [list, setList] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  // A link from the dashboard opens a specific business: /admin/verification?id=12 (read once).
  const [linkedId] = useState(() => Number(params.get("id")) || null);

  const load = useCallback((status) => {
    setList(null); setError("");
    adminApi.businesses(status).then((rows) => {
      setList(rows);
      setSelected((cur) => rows.find((b) => b.id === (cur?.id ?? linkedId)) || rows[0] || null);
    }).catch((e) => setError(e.message));
  }, [linkedId]);
  useEffect(() => { load(tab); }, [tab, load]);

  function pick(b) { setSelected(b); setNotice(""); }
  function changeTab(t) { setTab(t); setNotice(""); setParams({}, { replace: true }); }

  // Opens a document in a new tab. The tab is opened first (inside the click) so pop-up blockers allow it,
  // then the file is fetched with the login cookie and shown there.
  async function openDocument(doc) {
    setError("");
    const tab = window.open("", "_blank");
    try {
      const url = await adminApi.documentBlobUrl(doc.id);
      if (tab) { tab.opener = null; tab.location.href = url; } else window.location.assign(url);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { tab?.close(); setError(e.message); }
  }

  async function decide(decision, reason) {
    if (!selected) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const d = await adminApi.decide(selected.id, decision, reason);
      setNotice(`${selected.name}: ${d.message.toLowerCase()}`);
      setRejecting(false); setParams({}, { replace: true });
      // The business moves to another tab, so reload this one and the counts.
      setSelected(null); load(tab); refresh();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <>
      <h1 className="adm-h1">Business verification</h1>
      <p className="sub">Check each business’s documents, then approve or reject it. Owners see the result when they sign in.</p>
      {error && <p className="banner" role="alert">{error}</p>}
      {notice && <p className="notice" role="status">{notice}</p>}

      <div className="tabs" role="tablist" aria-label="Verification status">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`tab ${tab === t ? "on" : ""}`} onClick={() => changeTab(t)}>
            {STATUS_LABELS[t]}{stats && <span className="tab-count">{stats[COUNT_KEY[t]]}</span>}
          </button>
        ))}
      </div>

      <div className="verify-grid">
        <section className="panel" aria-label="Businesses">
          {list === null ? <p className="empty">Loading…</p> : list.length === 0 ? <p className="empty">No {STATUS_LABELS[tab].toLowerCase()} businesses.</p> : (
            <ul className="rows pick">
              {list.map((b) => (
                <li key={b.id}>
                  <button type="button" className={`pick-btn ${selected?.id === b.id ? "on" : ""}`} aria-current={selected?.id === b.id} onClick={() => pick(b)}>
                    <span className="row-icon"><FileText size={18} strokeWidth={1.75} /></span>
                    <span className="row-text">
                      <span className="row-title">{b.name}</span>
                      <small>{b.panNumber ? `PAN ${b.panNumber}` : "No PAN"} · {b.types.join(", ")} · {timeAgo(b.submittedAt)}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel detail" aria-label="Business details">
          {!selected ? <p className="empty">Select a business to see its details.</p> : (
            <>
              <div className="panel-head">
                <div><h2>{selected.name}</h2><small>Submitted {timeAgo(selected.submittedAt)}</small></div>
                <span className={`pill ${selected.verificationStatus.toLowerCase()}`}>{STATUS_LABELS[selected.verificationStatus]}</span>
              </div>

              <dl className="facts">
                <dt>Owner</dt><dd>{selected.owner.name}</dd>
                <dt>Email</dt><dd>{selected.owner.email}</dd>
                <dt>Phone</dt><dd>{selected.contactNumber || selected.owner.phone}</dd>
                <dt>PAN / VAT</dt><dd>{selected.panNumber || "Not given"}</dd>
                <dt>Size</dt><dd>{SCALE_LABELS[selected.scale] || selected.scale}</dd>
                <dt>Industries</dt><dd className="chips">{selected.types.map((t) => <span key={t} className="chip">#{t.toLowerCase().replace(/[^a-z0-9]+/g, "-")}</span>)}</dd>
                {selected.verifiedAt && <><dt>Reviewed</dt><dd>{timeAgo(selected.verifiedAt)}</dd></>}
                {selected.rejectionReason && <><dt>Reason</dt><dd>{selected.rejectionReason}</dd></>}
              </dl>

              <h3 className="h-xs">Documents</h3>
              {selected.documents.length === 0 ? <p className="empty">No documents uploaded.</p> : (
                <ul className="files">
                  {selected.documents.map((d) => (
                    <li key={d.id}>
                      <FileText size={20} strokeWidth={1.75} />
                      <div><b>{DOC_LABELS[d.kind] || d.kind}</b><small className={`doc-${d.status.toLowerCase()}`}>{STATUS_LABELS[d.status]}</small></div>
                      <button type="button" className="link-btn open-doc" onClick={() => openDocument(d)}>Open <ExternalLink size={14} /></button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="actions">
                {selected.verificationStatus !== "REJECTED" && (
                  <button type="button" className="btn ghost" disabled={busy} onClick={() => setRejecting(true)}><X size={16} /> Reject</button>
                )}
                {selected.verificationStatus !== "VERIFIED" && (
                  <button type="button" className="btn" disabled={busy} onClick={() => decide("VERIFIED")}><Check size={16} /> {busy ? "Saving…" : "Approve"}</button>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {rejecting && selected && (
        <RejectDialog business={selected} busy={busy} onCancel={() => setRejecting(false)} onConfirm={(reason) => decide("REJECTED", reason)} />
      )}
    </>
  );
}
