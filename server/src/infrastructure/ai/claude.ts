import Anthropic from "@anthropic-ai/sdk";
import { aiConfig } from "../../config/ai";

let client: Anthropic | undefined;

/** The Claude client, or null when no API key is configured. Everything that
 *  uses it needs a sensible result without it. */
export function getClaude(): Anthropic | null {
  if (!aiConfig.enabled) return null;
  client ??= new Anthropic({ apiKey: aiConfig.apiKey ?? null, timeout: 60_000 });
  return client;
}
