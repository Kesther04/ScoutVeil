import type { ReactElement } from "react";

type DateFieldProps = {
  label: string;
  /** "2026-03-01", or empty. */
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
};

export default function DateField({ label, onChange, ...input }: DateFieldProps): ReactElement {
  return (
    <label className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#12141D] px-3 py-2 text-sm text-[#94A3B8] focus-within:border-[#E8A64A]/50">
      {label}
      <input
        type="date"
        onChange={(event) => onChange(event.target.value)}
        className="bg-transparent text-[#E4E2ED] scheme-dark focus:outline-none"
        {...input}
      />
    </label>
  );
}
