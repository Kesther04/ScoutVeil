import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth";
import DeleteAccount from "../components/DeleteAccount";
import OrganizationForm from "../components/OrganizationForm";
import OtherDevices from "../components/OtherDevices";
import PasswordForm from "../components/PasswordForm";
import ProfileForm from "../components/ProfileForm";
import SettingsSection from "../components/SettingsSection";

export default function SettingsPage(): ReactElement | null {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="flex flex-col gap-10">
      <SettingsSection
        title="Profile"
        description="Your name, as others in your organization see it."
      >
        <ProfileForm user={user} />
      </SettingsSection>
      <SettingsSection
        title="Organization"
        description="Competitors and everything found about them belong to it."
      >
        <OrganizationForm />
      </SettingsSection>
      <SettingsSection
        title="Notifications"
        description="Which changes alert you, and whether they reach you by email."
      >
        <Link
          to="/app/alerts?tab=preferences"
          className="text-sm text-[#F0B96B] hover:underline underline-offset-2"
        >
          Open alert preferences
        </Link>
      </SettingsSection>
      <SettingsSection
        title="Password"
        description="Changing it signs you out on every other device."
      >
        {user.authProvider === "google" ? (
          <p className="text-sm text-[#CBD5E1]">
            You sign in with Google, so there's no ScoutVeil password.
          </p>
        ) : (
          <PasswordForm email={user.email} />
        )}
      </SettingsSection>
      <SettingsSection
        title="Other devices"
        description="Signed in somewhere you no longer use? This keeps only the device you're on."
      >
        <OtherDevices />
      </SettingsSection>
      <SettingsSection title="Delete account" description="This can't be undone.">
        <DeleteAccount user={user} />
      </SettingsSection>
    </div>
  );
}
