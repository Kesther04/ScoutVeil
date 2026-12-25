import type { ReactElement, SelectHTMLAttributes } from "react";

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange"> & {
  label: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
};

export default function Select({
  label,
  options,
  onChange,
  className = "",
  ...rest
}: SelectProps): ReactElement {
  return (
    <select
      aria-label={label}
      onChange={(event) => onChange(event.target.value)}
      className={`rounded-lg border border-white/10 bg-[#12141D] px-3 py-2 text-sm text-[#E4E2ED] focus:outline-none focus:border-[#E8A64A]/50 ${className}`}
      {...rest}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
