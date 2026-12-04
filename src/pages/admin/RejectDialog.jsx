import { useEffect, useState } from "react";
import { X } from "lucide-react";

// Asks the admin why a business is rejected. The reason is shown to the business owner.
export default function RejectDialog({ business, onCancel, onConfirm, busy }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !busy) onCancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel, busy]);

  function submit(e) {
    e.preventDefault();
    if (reason.trim().length < 5) return setError("Give a reason of at least 5 characters. The owner will see it.");
    onConfirm(reason.trim());
  }

  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}>
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="reject-title" onSubmit={submit} noValidate>
        <div className="modal-head">
          <h2 id="reject-title">Reject {business.name}?</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onCancel} disabled={busy}><X size={18} /></button>
        </div>
        <p className="sub sm">Tell the owner what is wrong so they can fix it, for example a blurry PAN certificate.</p>
        <div className={`field ${error ? "has-error" : ""}`}>
          <div className="label-row"><label htmlFor="reject-reason">Reason</label></div>
          <textarea id="reject-reason" rows={4} maxLength={500} autoFocus value={reason}
            onChange={(e) => { setReason(e.target.value); setError(""); }} aria-invalid={error ? "true" : undefined} />
          {error && <p className="err">{error}</p>}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className="btn danger" disabled={busy}>{busy ? "Rejecting…" : "Reject business"}</button>
        </div>
      </form>
    </div>
  );
}
