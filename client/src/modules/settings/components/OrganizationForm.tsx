import { useCallback, useState, type FormEvent, type ReactElement } from "react";
import ErrorState from "../../../shared/components/ErrorState";
import Input from "../../../shared/components/Input";
import Loader from "../../../shared/components/Loader";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { useOrganization, type Organization } from "../../../shared/hooks/useOrganization";
import { formatDate } from "../../../shared/utils/formatDate";
import { useAuth } from "../../auth";
import { settingsApi } from "../api";
import { useSave } from "../hooks/useSave";
import type { Role } from "../types";
import SaveRow from "./SaveRow";

const ROLE_LABELS: Record<Role, string> = { OWNER: "Owner", ADMIN: "Admin", MEMBER: "Member" };

export default function OrganizationForm(): ReactElement {
  const { user } = useAuth();
  const { organization, isLoading, error, refetch } = useOrganization();
  if (isLoading) return <Loader label="Loading organization" />;
  if (error || !organization) return <ErrorState message={error ?? ""} onRetry={refetch} />;

  return (
    <div className="flex flex-col gap-6">
      {organization.role === "MEMBER" ? (
        <div>
          <p className="text-sm text-[#E4E2ED]">{organization.name}</p>
          <p className="text-xs text-[#94A3B8] mt-1">Only an owner or admin can rename it.</p>
        </div>
      ) : (
        <NameForm organization={organization} onRenamed={refetch} />
      )}
      {/* Loaded again when your own name changes */}
      <MemberList key={user?.fullName} />
    </div>
  );
}

function NameForm({
  organization,
  onRenamed,
}: {
  organization: Organization;
  onRenamed: () => void;
}): ReactElement {
  const [name, setName] = useState(organization.name);
  const { save, reset, fieldErrors, isSaved, ...status } = useSave();

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (await save(() => settingsApi.renameOrganization(name.trim()))) onRenamed();
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Input
        id="organization-name"
        label="Name"
        autoComplete="organization"
        maxLength={160}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          reset();
        }}
        error={fieldErrors.name}
      />
      <SaveRow
        {...status}
        label="Rename"
        savedText={isSaved ? "Renamed" : null}
        disabled={name.trim() === organization.name}
      />
    </form>
  );
}

function MemberList(): ReactElement {
  const load = useCallback(() => settingsApi.listMembers(), []);
  const { data, error, isLoading, refetch } = useAsyncData(load, "Couldn't load who's in it.");
  if (isLoading) return <Loader label="Loading people" />;
  if (error || !data) return <ErrorState message={error ?? ""} onRetry={refetch} />;

  return (
    <div className="border-t border-white/5 pt-5">
      <h3 className="text-xs font-medium text-[#94A3B8] mb-3">People</h3>
      <ul className="flex flex-col gap-3">
        {data.map((member) => (
          <li key={member.id} className="flex items-center gap-3">
            <span
              aria-hidden
              className="w-8 h-8 shrink-0 rounded-full overflow-hidden bg-[#E8A64A]/15 flex items-center justify-center text-xs font-medium text-[#F0B96B]"
            >
              {member.avatarUrl ? (
                <img src={member.avatarUrl} alt="" />
              ) : (
                member.fullName.charAt(0).toUpperCase()
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-[#E4E2ED] truncate">{member.fullName}</span>
              <span className="block text-xs text-[#94A3B8] truncate">{member.email}</span>
            </span>
            <span className="text-right shrink-0">
              <span className="block text-sm text-[#E4E2ED]">{ROLE_LABELS[member.role]}</span>
              <span className="block text-xs text-[#94A3B8]">
                Since {formatDate(member.joinedAt)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
