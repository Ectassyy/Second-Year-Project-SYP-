import { useId } from "react";

export default function Field({ label, labelRight, error, className = "", ...props }) {
  const id = useId();
  return (
    <div className={`field ${error ? "has-error" : ""} ${className}`}>
      <div className="label-row">
        <label htmlFor={id}>{label}</label>
        {labelRight}
      </div>
      <input id={id} aria-invalid={error ? "true" : undefined} aria-describedby={error ? `${id}-e` : undefined} {...props} />
      {error && <p id={`${id}-e`} className="err">{error}</p>}
    </div>
  );
}
