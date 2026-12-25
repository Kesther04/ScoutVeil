/** What each public source is, for explaining where a finding came from. Keyed
 *  by the source names the server sends. */
const SOURCE_NOTES: Record<string, string> = {
  "Certificate logs":
    "Every certificate issued for a website is published in public logs. This was read there.",
  "Public DNS": "Read from a public DNS resolver, like any browser does to find a website.",
  "Domain registry": "Read from the public record that the domain's registry keeps.",
  "Web archive": "Read from a copy that the Internet Archive saved and made public.",
  "Website scripts": "Recognised from the scripts that the public homepage loads for any visitor.",
  BuiltWith: "Read from BuiltWith, which catalogues the technology behind public websites.",
};

const PASSIVE_NOTE = "Nothing was scanned, probed or logged in to.";

export function describeOsintSource(source: string): string {
  return `${SOURCE_NOTES[source] ?? "Read from a public source."} ${PASSIVE_NOTE}`;
}
