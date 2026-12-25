import type { FormEvent, ReactElement } from "react";
import { useAuth } from "../../auth";
import { useSave } from "../hooks/useSave";
import SaveRow from "./SaveRow";

export default function OtherDevices(): ReactElement {
  const { logoutOthers } = useAuth();
  const { save, isSaved, error, isSaving } = useSave();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void save(logoutOthers);
  };

  return (
    <form onSubmit={onSubmit}>
      <SaveRow
        label="Sign out other devices"
        variant="secondary"
        isSaving={isSaving}
        error={error}
        savedText={isSaved ? "Done. They lose access within 15 minutes" : null}
      />
    </form>
  );
}
