import { useId, type ReactElement, type ReactNode } from "react";

type SettingsSectionProps = {
  title: string;
  description: string;
  children: ReactNode;
};

/** What a setting is on the left, the setting itself on the right. */
export default function SettingsSection({
  title,
  description,
  children,
}: SettingsSectionProps): ReactElement {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="grid gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-start"
    >
      <div>
        <h2 id={titleId} className="text-sm font-medium text-[#E4E2ED]">
          {title}
        </h2>
        <p className="text-sm text-[#94A3B8] leading-relaxed mt-1 max-w-prose">{description}</p>
      </div>
      <div className="rounded-xl border border-white/10 bg-white/2 p-5">{children}</div>
    </section>
  );
}
