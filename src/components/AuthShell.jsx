import { Link } from "react-router-dom";
import { BadgeCheck, MessagesSquare, TrendingUp } from "lucide-react";

const FEATURES = [
  { Icon: BadgeCheck, title: "Verified businesses only", text: "Every member is reviewed with PAN/VAT documents before joining." },
  { Icon: MessagesSquare, title: "Industry chatrooms", text: "Talk directly with suppliers, buyers and peers in your sector." },
  { Icon: TrendingUp, title: "Market insight", text: "Business news and live NEPSE stock data in one place." },
];

export function Logo() {
  return (
    <Link to="/login" className="logo" aria-label="BizLink home">
      <span className="logo-mark">B</span>
      <span className="logo-text">Biz<span>Link</span></span>
    </Link>
  );
}

// Dark brand panel on the left, form column on the right (centred).
export default function AuthShell({ headline, children }) {
  return (
    <div className="shell">
      <aside className="brand">
        <Logo />
        <div className="brand-body">
          <h2>{headline.map((l, i) => <span key={i}>{l}<br /></span>)}</h2>
          <ul>
            {FEATURES.map(({ Icon, title, text }) => (
              <li key={title}>
                <span className="tile"><Icon size={20} strokeWidth={1.75} /></span>
                <div><strong>{title}</strong><p>{text}</p></div>
              </li>
            ))}
          </ul>
        </div>
        <p className="copy">© BizLink 2026</p>
      </aside>
      <main className="stage"><div className="col">{children}</div></main>
    </div>
  );
}
