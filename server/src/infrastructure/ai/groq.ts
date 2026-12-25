import Groq from "groq-sdk";
import { z } from "zod";
import { aiConfig } from "../../config/ai";

let client: Groq | undefined;

type JsonRequest<Schema extends z.ZodType> = {
  /** Names the answer for the model, e.g. "job_departments". */
  name: string;
  /** Every field must be required. Use nullable() for ones that may be empty. */
  schema: Schema;
  instructions: string;
  /** Sent as JSON, apart from the instructions, since much of what we analyse
   *  is text from other people's websites. */
  input: unknown;
  /** Counts towards Groq's tokens-per-minute limit whether used or not, so
   *  keep it close to what's needed. Includes the model's reasoning. */
  maxTokens: number;
};

/** Asks the language model a question and returns its answer in the shape of
 *  `schema`. Null when no API key is set: everything that uses AI needs a
 *  sensible result without it. Throws when the request fails. */
export async function askForJson<Schema extends z.ZodType>(
  request: JsonRequest<Schema>
): Promise<z.infer<Schema> | null> {
  if (!aiConfig.enabled) return null;
  // Waits as long as Groq asks before retrying a rate limit
  client ??= new Groq({ apiKey: aiConfig.apiKey, timeout: 60_000, maxRetries: 3 });

  const completion = await client.chat.completions.create({
    model: aiConfig.model,
    max_completion_tokens: request.maxTokens,
    messages: [
      { role: "system", content: request.instructions },
      { role: "user", content: JSON.stringify(request.input) },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: request.name,
        strict: true,
        schema: z.toJSONSchema(request.schema) as Record<string, unknown>,
      },
    },
    // Other models have their own levels, or none
    ...(aiConfig.model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" as const } : {}),
  });

  const choice = completion.choices[0];
  if (choice?.finish_reason !== "stop" || !choice.message.content) {
    throw new Error(`The model gave no complete answer (${choice?.finish_reason ?? "empty"})`);
  }
  return request.schema.parse(JSON.parse(choice.message.content));
}
