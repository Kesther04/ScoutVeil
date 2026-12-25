import { env } from "./env";

/** Language model access, through Groq, for everything that uses AI. */
export const aiConfig = {
  enabled: Boolean(env.GROQ_API_KEY),
  apiKey: env.GROQ_API_KEY,
  model: env.GROQ_MODEL,
};
