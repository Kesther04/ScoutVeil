import { env } from "./env";

/** Language model access for the AI interpretation modules. */
export const aiConfig = {
  enabled: Boolean(env.ANTHROPIC_API_KEY),
  apiKey: env.ANTHROPIC_API_KEY,
  model: env.AI_MODEL,
};
