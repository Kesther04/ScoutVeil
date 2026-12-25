import { useState, type FormEvent, type ReactElement } from "react";
import Button from "../../../shared/components/Button";
import Input from "../../../shared/components/Input";
import Modal from "../../../shared/components/Modal";
import { useAuth } from "../../auth";
import PasswordField from "../../auth/components/PasswordField";
import type { User } from "../../auth/types";
import { useSave } from "../hooks/useSave";

export default function DeleteAccount({ user }: { user: User }): ReactElement {
  const { deleteAccount } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const { save, reset, fieldErrors, error, isSaving } = useSave();

  const close = () => {
    setIsOpen(false);
    setConfirmation("");
    reset();
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void save(() => deleteAccount({ confirmation }));
  };
  const field = {
    value: confirmation,
    autoFocus: true,
    error: fieldErrors.confirmation,
    onChange: (event: { target: { value: string } }) => setConfirmation(event.target.value),
  };

  return (
    <>
      <Button variant="danger" size="sm" onClick={() => setIsOpen(true)}>
        Delete account
      </Button>
      <Modal isOpen={isOpen} onClose={close} title="Delete your account?">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <p className="text-sm text-[#CBD5E1] leading-relaxed">
            Your competitors, their history, digests and alerts are deleted for good. If other
            people use this organization, only your own account goes.
          </p>
          {user.authProvider === "google" ? (
            <Input
              id="delete-confirmation"
              label={`Type ${user.email} to confirm`}
              autoComplete="off"
              {...field}
            />
          ) : (
            <PasswordField
              label="Your password, to confirm"
              autoComplete="current-password"
              {...field}
            />
          )}
          {error && (
            <p role="alert" className="text-sm text-[#E85A4A]">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={close}>
              Keep account
            </Button>
            <Button type="submit" variant="danger" isLoading={isSaving} disabled={!confirmation}>
              Delete account
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
