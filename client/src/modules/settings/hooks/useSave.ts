import { useState } from "react";
import { ApiError, getErrorMessage } from "../../../services/http";

type Outcome = { isSaved: boolean; error: string | null; fieldErrors: Record<string, string> };
const NOTHING_YET: Outcome = { isSaved: false, error: null, fieldErrors: {} };

/** Runs a form's save and keeps what there is to say about it. */
export function useSave() {
  const [isSaving, setIsSaving] = useState(false);
  const [outcome, setOutcome] = useState(NOTHING_YET);

  /** Resolves to whether it worked. */
  const save = async (action: () => Promise<void>): Promise<boolean> => {
    setIsSaving(true);
    setOutcome(NOTHING_YET);
    try {
      await action();
      setOutcome({ ...NOTHING_YET, isSaved: true });
      return true;
    } catch (err) {
      const fieldErrors = err instanceof ApiError ? err.fieldErrors : {};
      // Said once: next to the field when it's about one
      const error = Object.keys(fieldErrors).length > 0 ? null : getErrorMessage(err);
      setOutcome({ isSaved: false, error, fieldErrors });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const setFieldErrors = (fieldErrors: Record<string, string>) =>
    setOutcome({ ...NOTHING_YET, fieldErrors });

  return { ...outcome, isSaving, save, setFieldErrors, reset: () => setOutcome(NOTHING_YET) };
}
