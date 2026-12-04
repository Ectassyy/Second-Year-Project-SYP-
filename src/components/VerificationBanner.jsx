import { BadgeCheck, CircleAlert, Clock } from "lucide-react";

// Tells a business owner where their verification stands. Data comes from GET /api/auth/me.
export default function VerificationBanner({ business }) {
  if (!business) return null;
  const { verificationStatus: status, rejectionReason } = business;

  if (status === "PENDING") return (
    <div className="vbanner pending" role="status">
      <Clock size={20} strokeWidth={1.75} />
      <div>
        <strong>Your business is under review</strong>
        <p>Our team is checking your documents. This usually takes 1–2 business days, and the result will show here.</p>
      </div>
    </div>
  );
  if (status === "REJECTED") return (
    <div className="vbanner rejected" role="alert">
      <CircleAlert size={20} strokeWidth={1.75} />
      <div>
        <strong>Your business verification was not approved</strong>
        {rejectionReason && <p><b>Reason:</b> {rejectionReason}</p>}
        <p>Please contact the BizLink team to send corrected documents.</p>
      </div>
    </div>
  );
  if (status === "VERIFIED") return (
    <div className="vbanner verified" role="status">
      <BadgeCheck size={20} strokeWidth={1.75} />
      <div><strong>Your business is verified</strong><p>Your profile now shows the verified badge.</p></div>
    </div>
  );
  return null;
}
