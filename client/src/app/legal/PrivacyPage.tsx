import type { ReactElement } from "react";
import LegalPage, { type LegalSection } from "./LegalPage";
import { ContactLink, TextLink } from "./TextLink";

const SUMMARY = [
  "We keep what's needed to run your account: your name, email, company and what you track.",
  "There are no ads, no analytics and no tracking cookies, and we don't sell data.",
  "The language model reads public information about competitors, never your name or email.",
  "You can delete your account, and its data with it, in Settings.",
];

const SECTIONS: LegalSection[] = [
  {
    id: "who",
    title: "Who is responsible",
    body: (
      <p>
        Kesther Ogbu builds and runs ScoutVeil (“we” below) and is responsible for the data
        described here. You can get in touch at <ContactLink />.
      </p>
    ),
  },
  {
    id: "about-you",
    title: "What we keep about you",
    body: (
      <ul>
        <li>
          <strong>Your account:</strong> name, email address, company name and your role. If you set
          a password, we store a hash of it, which can’t be turned back into the password.
        </li>
        <li>
          <strong>Google sign-in:</strong> if you use it, your Google account’s ID, name, email and
          the address of your profile picture. We never see your Google password.
        </li>
        <li>
          <strong>What you do in ScoutVeil:</strong> the competitors you add, their public pages you
          enter, your alert settings, and which alerts and suggestions you’ve marked.
        </li>
        <li>
          <strong>Sessions:</strong> when you signed in and until when, so you can stay signed in
          and sign out your other devices.
        </li>
        <li>
          <strong>Technical logs:</strong> which address of our service was requested, when, and
          whether it worked, along with your organization’s ID. Our own logs leave out passwords and
          search terms. Our hosting providers also process IP addresses to deliver and protect the
          service.
        </li>
      </ul>
    ),
  },
  {
    id: "why",
    title: "Why we use it",
    body: (
      <>
        <ul>
          <li>To provide what you signed up for: tracking, digests, alerts and your account.</li>
          <li>To keep ScoutVeil secure and find errors, which is in our and your interest.</li>
          <li>To meet legal duties, if there are any.</li>
        </ul>
        <p>
          We don’t use your data for advertising, don’t sell it, and make no automated decisions
          about you. Threat scores are about companies.
        </p>
      </>
    ),
  },
  {
    id: "public-information",
    title: "People mentioned in public sources",
    body: (
      <>
        <p>
          ScoutVeil collects public information about companies: website texts, job openings, posts
          from company accounts, news, reviews, and certificate and domain records. That can include
          a person’s name, for example when a company announces a new chief executive.
        </p>
        <p>
          We don’t store who wrote a review, and ScoutVeil isn’t made for following people. If
          something about you shows up here and you want it removed, contact us.
        </p>
      </>
    ),
  },
  {
    id: "others",
    title: "Services that help us",
    body: (
      <>
        <p>These companies process data for us, and only for the purpose named:</p>
        <ul>
          <li>
            <strong>Vercel</strong> delivers the website. A second hosting provider runs our server
            and job queues.
          </li>
          <li>
            <strong>Neon</strong> hosts the database, in London.
          </li>
          <li>
            <strong>Groq</strong> runs the language model. It receives public information about
            competitors, including the name you gave them. It doesn’t receive your name, email or
            company.
          </li>
          <li>
            <strong>Google</strong> handles Google sign-in and delivers the font this site uses, so
            your browser contacts Google when you visit.
          </li>
          <li>
            <strong>Resend</strong> delivers emails such as password resets, once email is switched
            on.
          </li>
          <li>
            <strong>Sentry</strong> receives technical error reports, once error monitoring is
            switched on. We don’t add your name or email to them.
          </li>
        </ul>
        <p>
          Some of them work in the United States or other countries outside yours. We otherwise
          share data only when the law requires it. People in your organization can see its
          competitors and results, and each other’s name, email and role.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <p>
        We set two cookies, <strong>accessToken</strong> and <strong>refreshToken</strong>, only
        when you sign in and only to keep you signed in. They last up to 7 days, or 30 if you choose
        to be remembered. Google may set its own on the sign-in pages, where its button is loaded.
      </p>
    ),
  },
  {
    id: "how-long",
    title: "How long we keep it",
    body: (
      <ul>
        <li>Your account and its history stay until you delete them.</li>
        <li>Removing a competitor deletes everything collected about it for you.</li>
        <li>
          Deleting your account removes your details right away. If you’re the last person in your
          organization, everything the organization collected goes too.
        </li>
        <li>Copies in our providers’ backups and logs disappear when those expire.</li>
      </ul>
    ),
  },
  {
    id: "security",
    title: "How it’s protected",
    body: (
      <p>
        Connections are encrypted, passwords are hashed, sign-in attempts are limited, and each
        organization can only reach its own data. No service is perfectly safe. If something happens
        that puts your data at risk, we’ll tell you.
      </p>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>
          You can change your name and delete your account in Settings. Depending on where you live,
          you can also ask for a copy of your data, have it corrected or erased, object to how it’s
          used, or have its use restricted. Contact us and we’ll answer within a month.
        </p>
        <p>You can also complain to the data protection authority where you live.</p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        When this policy changes, so does the date at the top. If a change matters to you, we’ll
        point it out in the app. The rules for using ScoutVeil are in the{" "}
        <TextLink href="/terms">terms of service</TextLink>.
      </p>
    ),
  },
];

export default function PrivacyPage(): ReactElement {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="December 25, 2026"
      summary={SUMMARY}
      sections={SECTIONS}
    />
  );
}
