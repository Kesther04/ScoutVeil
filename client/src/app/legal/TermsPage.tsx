import type { ReactElement } from "react";
import LegalPage, { type LegalSection } from "./LegalPage";
import { ContactLink, TextLink } from "./TextLink";

const SUMMARY = [
  "ScoutVeil collects public information about companies you choose and summarises it.",
  "It can be late, incomplete or wrong. Check the source before you act on something important.",
  "Use it for ordinary, lawful competitor research, and not to follow private people.",
  "Your account is yours. You can delete it, with everything in it, at any time.",
];

const SECTIONS: LegalSection[] = [
  {
    id: "agreement",
    title: "This agreement",
    body: (
      <>
        <p>
          These terms are between you and Kesther Ogbu, who builds and runs ScoutVeil (“we” below).
          By creating an account you agree to them. If you use ScoutVeil for a company, you agree on
          its behalf and confirm that you may.
        </p>
        <p>You must be at least 18 years old.</p>
      </>
    ),
  },
  {
    id: "service",
    title: "What ScoutVeil does",
    body: (
      <>
        <p>
          You add the domains of companies you want to follow. ScoutVeil regularly reads public
          sources about them, records what changed, calculates a threat score, and writes summaries
          and suggestions with the help of a language model.
        </p>
        <p>
          The product is young. Features may change, and there may be times when it isn’t available.
          We don’t promise a particular uptime.
        </p>
      </>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <ul>
        <li>Give correct details, and keep your password to yourself.</li>
        <li>You’re responsible for what happens through your account.</li>
        <li>Tell us soon if you think someone else has used it.</li>
      </ul>
    ),
  },
  {
    id: "acceptable-use",
    title: "What you may not do",
    body: (
      <>
        <p>Please don’t:</p>
        <ul>
          <li>
            break the law with ScoutVeil, or use it to harass anyone or to follow a private person;
          </li>
          <li>
            add addresses of internal systems, or try to make ScoutVeil reach something that isn’t
            public;
          </li>
          <li>get around limits, for example by opening many accounts;</li>
          <li>try to see other customers’ data, or disturb the service for others;</li>
          <li>resell ScoutVeil or copy its content in bulk.</li>
        </ul>
        <p>
          If you find a security problem, tell us before you tell others, and don’t go further than
          needed to show it.
        </p>
      </>
    ),
  },
  {
    id: "accuracy",
    title: "What you can rely on",
    body: (
      <>
        <p>
          ScoutVeil only knows what public sources show. Sources can be wrong, out of date or closed
          to automated visits, and a change can be missed or misread. Scores, summaries and
          suggestions are partly written by software and can draw the wrong conclusion.
        </p>
        <p>
          They are a starting point and not business, legal or financial advice. Every change links
          to its source, so you can check it. What you decide to do is up to you.
        </p>
      </>
    ),
  },
  {
    id: "content",
    title: "Who owns what",
    body: (
      <>
        <p>
          What you enter stays yours. You allow us to store and process it to run ScoutVeil for you.
          The summaries written for you are yours to use inside your company.
        </p>
        <p>
          ScoutVeil itself belongs to us. Texts from other websites belong to their owners. Company
          names and trademarks belong to theirs, and following a company doesn’t mean it has
          anything to do with ScoutVeil.
        </p>
      </>
    ),
  },
  {
    id: "price",
    title: "Price",
    body: (
      <p>
        The free plan covers up to 3 competitors. A larger paid plan is planned but can’t be bought
        yet. Nothing you have now will start costing money without you agreeing to it first.
      </p>
    ),
  },
  {
    id: "ending",
    title: "Ending it",
    body: (
      <>
        <p>
          You can delete your account under Settings whenever you like. If you’re the only person in
          your organization, everything it collected is deleted with it.
        </p>
        <p>
          We can suspend or close an account that breaks these terms. If we stop offering ScoutVeil,
          we’ll announce it in the app beforehand where we can.
        </p>
      </>
    ),
  },
  {
    id: "liability",
    title: "Liability",
    body: (
      <>
        <p>
          ScoutVeil is provided as it is, without guarantees that it is complete, correct or always
          available. As far as the law allows, we aren’t liable for lost profit, lost business or
          other indirect damage from using it, or from decisions based on it.
        </p>
        <p>
          Nothing here limits rights or liability that the law doesn’t allow to be limited, such as
          your rights as a consumer.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        We may update these terms as ScoutVeil grows. The date at the top shows the latest version.
        If a change matters to you, we’ll point it out in the app before it applies.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        Questions about these terms? You can reach Kesther at <ContactLink />. How your data is
        handled is in the <TextLink href="/privacy">privacy policy</TextLink>.
      </p>
    ),
  },
];

export default function TermsPage(): ReactElement {
  return (
    <LegalPage
      title="Terms of Service"
      updated="December 25, 2026"
      summary={SUMMARY}
      sections={SECTIONS}
    />
  );
}
