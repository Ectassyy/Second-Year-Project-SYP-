import { Check } from "lucide-react";

const STEPS = ["Account", "Business type", "Verification"];

export default function Stepper({ step }) {
  return (
    <ol className="stepper" aria-label="Sign up progress">
      {STEPS.map((s, i) => {
        const n = i + 1, state = step > n ? "done" : step === n ? "active" : "todo";
        return (
          <li key={s} className={state} aria-current={state === "active" ? "step" : undefined}>
            <span className="dot">{state === "done" ? <Check size={14} strokeWidth={2.5} /> : n}</span>
            <span className="name">{s}</span>
            {n < STEPS.length && <span className="line" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}
