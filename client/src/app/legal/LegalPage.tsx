import { useEffect, type ReactElement, type ReactNode } from "react";
import { Link } from "react-router-dom";
import Logo from "../../shared/components/Logo";
import { TextLink } from "./TextLink";

export type LegalSection = { id: string; title: string; body: ReactNode };

type LegalPageProps = {
  title: string;
  updated: string;
  /** The page in a few sentences, for people who won't read the rest. */
  summary: string[];
  sections: LegalSection[];
};

/** The frame of the terms and the privacy policy. */
export default function LegalPage({
  title,
  updated,
  summary,
  sections,
}: LegalPageProps): ReactElement {
  useEffect(() => {
    const before = document.title;
    document.title = `${title} | ScoutVeil`;
    // Coming from the bottom of the landing page, the scroll position stays
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
    return () => {
      document.title = before;
    };
  }, [title]);

  return (
    <div className="min-h-screen bg-[#0B0D14] antialiased selection:bg-[#E8A64A]/30">
      <header className="border-b border-white/5">
        <div className="mx-auto flex h-18 max-w-3xl items-center justify-between px-6">
          <Link to="/" aria-label="ScoutVeil home page">
            <Logo />
          </Link>
          <Link
            to="/auth/register"
            className="text-sm text-[#94A3B8] hover:text-[#E4E2ED] transition-colors"
          >
            Sign up
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-14 md:py-20">
        <h1 className="text-3xl md:text-4xl font-medium tracking-tight text-[#E4E2ED]">{title}</h1>
        <p className="mt-3 text-sm text-[#94A3B8]">Last updated {updated}</p>

        <section className="mt-10 rounded-2xl border border-white/10 bg-[#12141D] p-6 md:p-7">
          <h2 className="font-medium text-[#E4E2ED]">In short</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[#CBD5E1] leading-relaxed marker:text-[#E8A64A]">
            {summary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>

        <nav aria-label="On this page" className="mt-10">
          <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2 text-sm">
            {sections.map(({ id, title: name }) => (
              <li key={id}>
                <TextLink href={`#${id}`}>{name}</TextLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-14 space-y-12">
          {sections.map(({ id, title: name, body }) => (
            <section key={id} id={id} className="scroll-mt-8">
              <h2 className="mb-4 text-xl font-medium text-[#E4E2ED]">{name}</h2>
              <div className="space-y-4 text-[#CBD5E1] leading-relaxed [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_li]:marker:text-[#94A3B8] [&_strong]:font-medium [&_strong]:text-[#E4E2ED]">
                {body}
              </div>
            </section>
          ))}
        </div>
      </main>

      <footer className="border-t border-white/5">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-x-6 gap-y-2 px-6 py-8 text-sm text-[#94A3B8]">
          <Link to="/" className="hover:text-[#E4E2ED] transition-colors">
            Home
          </Link>
          <Link to="/terms" className="hover:text-[#E4E2ED] transition-colors">
            Terms
          </Link>
          <Link to="/privacy" className="hover:text-[#E4E2ED] transition-colors">
            Privacy
          </Link>
        </div>
      </footer>
    </div>
  );
}
