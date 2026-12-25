/** Which company runs the host a record points at. */
const HOSTS: [pattern: RegExp, service: string][] = [
  [/(?:^|\.)(?:google|googlemail)\.com$|_spf\.google\.com$/, "Google Workspace"],
  [/(?:outlook|office365)\.com$|protection\.outlook/, "Microsoft 365"],
  [/(?:^|\.)hey\.com$/, "HEY"],
  [/zoho\.(?:com|eu|in)$|zohomail/, "Zoho Mail"],
  [/pphosted\.com$/, "Proofpoint"],
  [/mimecast/, "Mimecast"],
  [/messagingengine\.com$/, "Fastmail"],
  [/protonmail\.ch$|proton\.me$/, "Proton Mail"],
  [/cloudflare\.(?:com|net)$/, "Cloudflare"],
  [/awsdns|amazonaws\.com$|cloudfront\.net$/, "Amazon Web Services"],
  [/amazonses\.com$/, "Amazon SES"],
  [/googledomains\.com$/, "Google Cloud DNS"],
  [/azure-dns|azurewebsites\.net$|azureedge\.net$|azurefd\.net$/, "Microsoft Azure"],
  [/domaincontrol\.com$/, "GoDaddy"],
  [/registrar-servers\.com$/, "Namecheap"],
  [/nsone\.net$/, "NS1"],
  [/dnsimple/, "DNSimple"],
  [/bunny\.net$|b-cdn\.net$/, "Bunny"],
  [/vercel(?:-dns)?(?:-\d+)?\.com$/, "Vercel"],
  [/netlify(?:global)?(?:cdn)?\.(?:com|app)$/, "Netlify"],
  [/webflow\.(?:com|io)$/, "Webflow"],
  [/wpengine/, "WP Engine"],
  [/myshopify\.com$|shopify\.com$/, "Shopify"],
  [/squarespace/, "Squarespace"],
  [/wixdns\.net$/, "Wix"],
  [/framer\.(?:app|website)$/, "Framer"],
  [/fastly/, "Fastly"],
  [/akamai|edgekey\.net$|edgesuite\.net$/, "Akamai"],
  [/github\.io$/, "GitHub Pages"],
  [/herokudns\.com$|herokuapp\.com$/, "Heroku"],
  [/sendgrid\.net$/, "SendGrid"],
  [/mailgun\.org$/, "Mailgun"],
  [/mcsv\.net$|mandrillapp\.com$/, "Mailchimp"],
  [/hubspot(?:email)?\.(?:com|net)$/, "HubSpot"],
  [/salesforce\.com$/, "Salesforce"],
  [/zendesk\.com$/, "Zendesk"],
  [/helpscoutemail\.com$/, "Help Scout"],
  [/freshdesk|freshemail/, "Freshdesk"],
  [/mktomail\.com$/, "Marketo"],
  [/postmarkapp\.com$|mtasv\.net$/, "Postmark"],
  [/intercom/, "Intercom"],
  [/customeriomail\.com$|customer\.io$/, "Customer.io"],
  [/klaviyo/, "Klaviyo"],
  [/outreach\.io$/, "Outreach"],
];

/** Records companies add to prove to a service that the domain is theirs. */
const VERIFICATIONS: [pattern: RegExp, service: string][] = [
  [/^google-site-verification/i, "Google Search Console"],
  [/^ms=/i, "Microsoft 365"],
  [/^facebook-domain-verification/i, "Meta Business"],
  [/^apple-domain-verification/i, "Apple"],
  [/^atlassian-domain-verification/i, "Atlassian"],
  [/^docusign=/i, "DocuSign"],
  [/^hubspot-/i, "HubSpot"],
  [/^stripe-verification/i, "Stripe"],
  [/^slack-domain-verification/i, "Slack"],
  [/^notion-domain-verification|^notion_verify/i, "Notion"],
  [/^okta-verification|^okta-domain/i, "Okta"],
  [/^openai-domain-verification/i, "OpenAI"],
  [/^anthropic-/i, "Anthropic"],
  [/^cursor-domain-verification/i, "Cursor"],
  [/^zoom-domain-verification|^zoom_verify/i, "Zoom"],
  [/^miro-verification/i, "Miro"],
  [/^figma-/i, "Figma"],
  [/^linear-domain-verification/i, "Linear"],
  [/^1password-site-verification/i, "1Password"],
  [/^intercom-/i, "Intercom"],
  [/^zapier-domain-verification/i, "Zapier"],
  [/^segment-(?:site|domain)-verification/i, "Segment"],
  [/^canva-site-verification/i, "Canva"],
  [/^airtable-verification/i, "Airtable"],
  [/^loom-/i, "Loom"],
  [/^dropbox-domain-verification/i, "Dropbox"],
  [/^webex/i, "Webex"],
  [/^adobe-(?:idp|sign)/i, "Adobe"],
  [/^pardot/i, "Salesforce Pardot"],
  [/^drift-domain-verification/i, "Drift"],
  [/^onetrust-domain-verification/i, "OneTrust"],
  [/^vanta-|^drata-|^secureframe-/i, "a compliance automation tool"],
  [/^ahrefs-site-verification/i, "Ahrefs"],
  [/^hey-verification/i, "HEY"],
];

/** The company behind a hostname, or its own domain if it isn't a known one. */
export function serviceOf(hostname: string): string {
  const known = HOSTS.find(([pattern]) => pattern.test(hostname));
  return known?.[1] ?? hostname.split(".").slice(-2).join(".");
}

export const isSpf = (text: string) => /^v=spf1\b/i.test(text);

/** The services an SPF record lets send email for the domain. */
export function spfSenders(text: string): string[] {
  const hosts = [...text.matchAll(/\binclude:(\S+)/gi)].map(([, host]) => host!.toLowerCase());
  return [...new Set(hosts.map(serviceOf))];
}

/** The tool a TXT record belongs to, if it's a known kind. */
export function verifiedService(text: string): string | null {
  return VERIFICATIONS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}
