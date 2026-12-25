import { useState, type FormEvent, type ReactElement } from "react";
import { useAuth } from "../../auth";
import PasswordField from "../../auth/components/PasswordField";
import { useSave } from "../hooks/useSave";
import SaveRow from "./SaveRow";

const EMPTY = { currentPassword: "", newPassword: "", confirmPassword: "" };

export default function PasswordForm({ email }: { email: string }): ReactElement {
  const { changePassword } = useAuth();
  const [values, setValues] = useState(EMPTY);
  const { save, reset, setFieldErrors, fieldErrors, isSaved, ...status } = useSave();

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const { currentPassword, newPassword, confirmPassword } = values;
    if (newPassword !== confirmPassword) {
      setFieldErrors({ confirmPassword: "This doesn't match the new password." });
      return;
    }
    if (await save(() => changePassword({ currentPassword, newPassword }))) setValues(EMPTY);
  };

  const field = (name: keyof typeof EMPTY) => ({
    name,
    value: values[name],
    error: fieldErrors[name],
    onChange: (event: { target: { value: string } }) => {
      setValues({ ...values, [name]: event.target.value });
      reset();
    },
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {/* Tells password managers which account this is */}
      <input type="hidden" autoComplete="username" value={email} readOnly />
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        {...field("currentPassword")}
      />
      <div className="grid gap-4 sm:grid-cols-2 items-start">
        <PasswordField
          label="New password"
          autoComplete="new-password"
          hint="At least 8 characters"
          {...field("newPassword")}
        />
        <PasswordField
          label="New password again"
          autoComplete="new-password"
          {...field("confirmPassword")}
        />
      </div>
      <SaveRow
        {...status}
        label="Change password"
        savedText={isSaved ? "Password changed, and other devices signed out" : null}
        disabled={Object.values(values).some((value) => !value)}
      />
    </form>
  );
}
