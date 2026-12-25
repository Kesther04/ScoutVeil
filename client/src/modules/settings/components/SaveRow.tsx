import type { ReactElement } from "react";
import { Check } from "lucide-react";
import Button from "../../../shared/components/Button";

type SaveRowProps = {
  label: string;
  isSaving: boolean;
  /** Shown once it worked. */
  savedText: string | null;
  error: string | null;
  disabled?: boolean;
  variant?: "primary" | "secondary";
};

export default function SaveRow({
  label,
  isSaving,
  savedText,
  error,
  disabled,
  variant = "primary",
}: SaveRowProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button type="submit" size="sm" variant={variant} isLoading={isSaving} disabled={disabled}>
        {label}
      </Button>
      <p role="status" className="text-sm text-[#94A3B8]">
        {savedText && (
          <span className="inline-flex items-center gap-1.5">
            <Check aria-hidden className="w-4 h-4 text-[#4ADE9E]" />
            {savedText}
          </span>
        )}
      </p>
      {error && (
        <p role="alert" className="text-sm text-[#E85A4A]">
          {error}
        </p>
      )}
    </div>
  );
}
