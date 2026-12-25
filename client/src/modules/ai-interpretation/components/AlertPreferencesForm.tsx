import { useCallback, useState, type ReactElement, type ReactNode } from "react";
import { getErrorMessage } from "../../../services/http";
import ErrorState from "../../../shared/components/ErrorState";
import Loader from "../../../shared/components/Loader";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { useAuth } from "../../auth";
import { aiApi } from "../api";
import { CATEGORY_LABELS } from "../categories";
import type { AlertPreferences, ThreatCategory } from "../types";

const CATEGORIES = Object.keys(CATEGORY_LABELS) as ThreatCategory[];

/** What may interrupt you. Every change is saved right away. */
export default function AlertPreferencesForm(): ReactElement {
  const { user } = useAuth();
  const load = useCallback(() => aiApi.getAlertPreferences(), []);
  const { data, error, isLoading, refetch } = useAsyncData(
    load,
    "Couldn't load your preferences. Try again."
  );
  const [edited, setEdited] = useState<AlertPreferences | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (isLoading) return <Loader label="Loading preferences" />;
  if (error || !data) return <ErrorState message={error ?? ""} onRetry={refetch} />;
  const current = edited ?? data;

  const save = async (changes: Partial<AlertPreferences>) => {
    setEdited({ ...current, ...changes });
    setIsSaving(true);
    setSaveError(null);
    try {
      setEdited(await aiApi.updateAlertPreferences(changes));
    } catch (err) {
      setEdited(current);
      setSaveError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid gap-x-12 gap-y-8 md:grid-cols-2 xl:grid-cols-3 items-start">
      <Group title="How to tell you">
        <Choice
          label="In the app"
          hint="The bell, and a note on screen while you're here"
          checked={current.inApp}
          disabled={isSaving}
          onChange={(inApp) => save({ inApp })}
        />
        <Choice
          label="By email"
          hint={`To ${user?.email ?? "your address"}, within minutes. Changes found together share one email`}
          checked={current.email}
          disabled={isSaving}
          onChange={(email) => save({ email })}
        />
      </Group>
      <Group
        title="What to tell you about"
        hint="Only important changes raise an alert, such as a new price or a funding round."
      >
        {CATEGORIES.map((category) => (
          <Choice
            key={category}
            label={CATEGORY_LABELS[category]}
            checked={current.categories.includes(category)}
            disabled={isSaving}
            onChange={(isOn) =>
              save({
                categories: CATEGORIES.filter((item) =>
                  item === category ? isOn : current.categories.includes(item)
                ),
              })
            }
          />
        ))}
      </Group>
      <Group title="Weekly digest">
        <Choice
          label="Email it every Monday"
          hint="It's always on the AI Digest page too"
          checked={current.weeklyDigest}
          disabled={isSaving}
          onChange={(weeklyDigest) => save({ weeklyDigest })}
        />
      </Group>
      {saveError && (
        <p role="alert" className="text-sm text-[#E85A4A]">
          {saveError}
        </p>
      )}
    </div>
  );
}

function Group({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}): ReactElement {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-[#E4E2ED]">{title}</legend>
      {hint && <p className="text-xs text-[#94A3B8] mt-1">{hint}</p>}
      <div className="flex flex-col gap-3 mt-3">{children}</div>
    </fieldset>
  );
}

function Choice({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}): ReactElement {
  return (
    <label className="flex items-start gap-3 cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="w-4 h-4 mt-0.5 shrink-0 accent-[#E8A64A]"
      />
      <span>
        <span className="block text-sm text-[#E4E2ED]">{label}</span>
        {hint && <span className="block text-xs text-[#94A3B8] mt-0.5 break-words">{hint}</span>}
      </span>
    </label>
  );
}
