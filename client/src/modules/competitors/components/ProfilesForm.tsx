import { useState, type FormEvent, type ReactElement } from "react";
import { ApiError, getErrorMessage } from "../../../services/http";
import Button from "../../../shared/components/Button";
import Input from "../../../shared/components/Input";
import type { Profiles, ProfileSite, UpdateCompetitorPayload } from "../types";

const SITES: { site: ProfileSite; label: string; placeholder: string }[] = [
  { site: "g2", label: "G2", placeholder: "g2.com/products/name" },
  { site: "capterra", label: "Capterra", placeholder: "capterra.com/p/12345/Name" },
  { site: "linkedin", label: "LinkedIn", placeholder: "linkedin.com/company/name" },
  { site: "x", label: "X", placeholder: "x.com/name" },
  { site: "bluesky", label: "Bluesky", placeholder: "bsky.app/profile/name.com" },
];

type ProfilesFormProps = {
  profiles: Profiles;
  onSave: (profiles: NonNullable<UpdateCompetitorPayload["profiles"]>) => Promise<void>;
  onCancel: () => void;
};

/** Where else to find a competitor. Filled in from links on its homepage. */
export default function ProfilesForm({
  profiles,
  onSave,
  onCancel,
}: ProfilesFormProps): ReactElement {
  const [values, setValues] = useState<Partial<Record<ProfileSite, string>>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    // Only what was edited, so a page found meanwhile isn't cleared
    const changed = Object.fromEntries(
      Object.entries(values).filter(
        ([site, value]) => value !== (profiles[site as ProfileSite] ?? "")
      )
    );
    if (Object.keys(changed).length === 0) return onCancel();
    setIsSaving(true);
    try {
      await onSave(changed);
    } catch (err) {
      const fields = err instanceof ApiError ? err.fieldErrors : {};
      setFieldErrors(fields);
      if (Object.keys(fields).length === 0) setError(getErrorMessage(err));
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {SITES.map(({ site, label, placeholder }) => (
        <Input
          key={site}
          id={`profile-${site}`}
          label={label}
          placeholder={placeholder}
          value={values[site] ?? profiles[site] ?? ""}
          onChange={(event) => setValues({ ...values, [site]: event.target.value })}
          error={fieldErrors[`profiles.${site}`]}
        />
      ))}
      {error && <p className="text-xs text-[#E85A4A]">{error}</p>}
      <div className="flex items-center justify-end gap-3 mt-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSaving}>
          Save
        </Button>
      </div>
    </form>
  );
}
