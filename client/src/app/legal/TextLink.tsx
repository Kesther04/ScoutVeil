import type { ReactNode } from "react";

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="text-[#F0B96B] underline decoration-[#F0B96B]/40 underline-offset-4 hover:decoration-[#F0B96B] transition-colors"
    >
      {children}
    </a>
  );
}

/** Where people can reach the person behind ScoutVeil, on both pages. */
export function ContactLink() {
  return <TextLink href="https://kesther.vercel.app">kesther.vercel.app</TextLink>;
}
