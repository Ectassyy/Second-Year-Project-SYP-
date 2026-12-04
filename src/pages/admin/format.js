// Small display helpers for the admin pages.

export const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("") || "?";

// "12m ago", "5h ago", "2d ago"
export function timeAgo(value) {
  if (!value) return "";
  const s = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const DOC_LABELS = { certificate: "Registration certificate", pan: "PAN / VAT certificate", citizenship: "Citizenship" };
export const STATUS_LABELS = { PENDING: "Pending", VERIFIED: "Verified", REJECTED: "Rejected" };
export const SCALE_LABELS = { SMALL: "Small (1–10 staff)", MEDIUM: "Medium (11–100 staff)", LARGE: "Large (100+ staff)" };
export const number = (n) => (n == null ? "—" : n.toLocaleString("en-IN"));
