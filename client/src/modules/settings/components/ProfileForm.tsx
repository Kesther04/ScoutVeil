import { useState, type FormEvent, type ReactElement } from "react";
import Input from "../../../shared/components/Input";
import { useAuth } from "../../auth";
import type { User } from "../../auth/types";
import { useSave } from "../hooks/useSave";
import SaveRow from "./SaveRow";

export default function ProfileForm({ user }: { user: User }): ReactElement {
  const { updateProfile } = useAuth();
  const [fullName, setFullName] = useState(user.fullName);
  const { save, reset, fieldErrors, isSaved, ...status } = useSave();

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void save(() => updateProfile({ fullName: fullName.trim() }));
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          id="full-name"
          label="Full name"
          autoComplete="name"
          maxLength={120}
          value={fullName}
          onChange={(event) => {
            setFullName(event.target.value);
            reset();
          }}
          error={fieldErrors.fullName}
        />
        <Input
          id="email"
          label="Email"
          value={user.email}
          readOnly
          className="opacity-60"
          hint="You sign in with this, so it can't be changed here."
        />
      </div>
      <SaveRow
        {...status}
        label="Save name"
        savedText={isSaved ? "Name saved" : null}
        disabled={fullName.trim() === user.fullName}
      />
    </form>
  );
}
