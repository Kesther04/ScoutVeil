import { logger } from "../../shared/utils/logger";
import { PublicSource, SourceError } from "../http/public-source";
import { isPublicHost } from "./url-guard";

const OUR_NAME = "scoutveil";
const KEEP_MS = 24 * 60 * 60 * 1000;

type Rule = { allow: boolean; pattern: RegExp; length: number };
const cache = new Map<string, { rules: Rule[] | "none allowed"; until: number }>();

/** Whether a site's robots.txt lets us read a page. Used for sites that aren't
 *  the competitor's own, such as review sites. When the file can't be read, the
 *  answer is no: we'd rather miss a page than go where we aren't wanted. */
export async function isAllowedByRobots(url: string): Promise<boolean> {
  const { origin, pathname, search } = new URL(url);
  let entry = cache.get(origin);
  if (!entry || entry.until < Date.now()) {
    entry = { rules: await readRobots(origin), until: Date.now() + KEEP_MS };
    cache.set(origin, entry);
  }
  return entry.rules !== "none allowed" && isPathAllowed(entry.rules, pathname + search);
}

async function readRobots(origin: string): Promise<Rule[] | "none allowed"> {
  try {
    if (!(await isPublicHost(new URL(origin).hostname))) return "none allowed";
    const site = new PublicSource({
      name: "robots.txt",
      baseUrl: origin,
      timeoutMs: 15_000,
      maxBytes: 1024 * 1024,
      attempts: 1,
      followsRedirectsElsewhere: true,
    });
    return parseRobots(await site.getText("/robots.txt"));
  } catch (error) {
    if (error instanceof SourceError && error.reason === "not_found") return [];
    logger.warn("Couldn't read robots.txt", { origin, error });
    return "none allowed";
  }
}

/** The rules that apply to us: those naming us, or else those for everyone. */
export function parseRobots(text: string): Rule[] {
  const groups: { agents: string[]; rules: Rule[] }[] = [];
  let isReadingAgents = false;

  for (const line of text.split(/\r?\n/)) {
    const [, field = "", value = ""] = /^\s*([\w-]+)\s*:\s*([^#]*)/.exec(line) ?? [];
    const name = field.toLowerCase();
    const content = value.trim();
    if (name === "user-agent") {
      if (!isReadingAgents) groups.push({ agents: [], rules: [] });
      groups[groups.length - 1]!.agents.push(content.toLowerCase());
      isReadingAgents = true;
    } else if (name === "allow" || name === "disallow") {
      isReadingAgents = false;
      // An empty "Disallow:" forbids nothing
      if (content) groups[groups.length - 1]?.rules.push(toRule(name === "allow", content));
    }
  }
  const forAgent = (agent: string) => groups.filter(({ agents }) => agents.includes(agent));
  const named = forAgent(OUR_NAME);
  return (named.length > 0 ? named : forAgent("*")).flatMap(({ rules }) => rules);
}

function toRule(allow: boolean, path: string): Rule {
  const isAnchored = path.endsWith("$");
  const body = (isAnchored ? path.slice(0, -1) : path)
    .split(/\*+/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return { allow, length: path.length, pattern: new RegExp(`^${body}${isAnchored ? "$" : ""}`) };
}

/** The most specific rule wins, and "allow" wins a tie. */
export function isPathAllowed(rules: Rule[], path: string): boolean {
  const [strongest] = rules
    .filter(({ pattern }) => pattern.test(path))
    .sort((a, b) => b.length - a.length || Number(b.allow) - Number(a.allow));
  return strongest?.allow ?? true;
}
