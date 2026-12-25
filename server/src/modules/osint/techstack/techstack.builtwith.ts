import { osintConfig } from "../../../config/osint";
import { osintSources } from "../../../infrastructure/http/osint-sources";
import { SourceError } from "../../../infrastructure/http/public-source";
import type { Technology } from "./techstack.types";

type BuiltWithResponse = {
  Results?: {
    Result?: {
      Paths?: {
        Technologies?: {
          Name: string;
          Tag?: string;
          /** Milliseconds since 1970. */
          LastDetected?: number;
        }[];
      }[];
    };
  }[];
  Errors?: { Message?: string }[];
};

/** BuiltWith lists everything it ever saw on a domain. What it hasn't seen
 *  for this long before its latest visit is gone. */
const STALE_MS = 60 * 24 * 60 * 60 * 1000;

export async function lookupBuiltWith(domain: string): Promise<Technology[]> {
  const response = await osintSources.builtWith.getJson<BuiltWithResponse>("/v21/api.json", {
    KEY: osintConfig.builtWith.apiKey ?? "",
    LOOKUP: domain,
    LIVEONLY: "yes",
    NOPII: "yes",
    NOMETA: "yes",
    NOATTR: "yes",
  });
  return parseBuiltWith(response);
}

export function parseBuiltWith({ Results, Errors }: BuiltWithResponse): Technology[] {
  if (Errors?.length) {
    // A wrong key or no credits left. Neither is fixed by trying again.
    const message = Errors.map((error) => error.Message ?? "unknown error").join("; ");
    throw new SourceError(osintSources.builtWith.name, "invalid", message);
  }
  const all = (Results ?? []).flatMap(({ Result }) =>
    (Result?.Paths ?? []).flatMap(({ Technologies }) => Technologies ?? [])
  );
  const latest = Math.max(0, ...all.map(({ LastDetected }) => LastDetected ?? 0));
  const technologies = new Map<string, Technology>();
  for (const { Name, Tag, LastDetected } of all) {
    if (LastDetected !== undefined && latest - LastDetected > STALE_MS) continue;
    technologies.set(Name, { name: Name, category: Tag ?? null });
  }
  return [...technologies.values()];
}
