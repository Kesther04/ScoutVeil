import type { z } from "zod";
import { askForJson } from "../../infrastructure/ai/groq";
import { logger } from "../../shared/utils/logger";
import { tidy } from "./evidence";

const MAX_ATTEMPTS = 3;

type CheckedRequest<Schema extends z.ZodType> = {
  name: string;
  schema: Schema;
  instructions: string;
  input: Record<string, unknown>;
  maxTokens: number;
  /** What's wrong with an answer. Empty when it can be used. */
  check: (answer: z.infer<Schema>) => string[];
};

/** Asks the language model until its answer passes our checks, telling it each
 *  time what was wrong. Null when there's no model or it never got it right:
 *  the caller then writes something plain from the signals alone, because a
 *  dull digest beats an invented one. */
export async function askWithChecks<Schema extends z.ZodType>({
  check,
  input,
  ...request
}: CheckedRequest<Schema>): Promise<z.infer<Schema> | null> {
  let feedback: { yourLastAnswer: unknown; problemsToFix: string[] } | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const answer = await askForJson({ ...request, input: { ...input, ...feedback } });
      if (answer === null) return null;
      tidyTexts(answer);
      const problems = check(answer);
      if (problems.length === 0) return answer;
      logger.info("A model answer didn't pass", { name: request.name, attempt, problems });
      feedback = { yourLastAnswer: answer, problemsToFix: problems.slice(0, 8) };
    } catch (error) {
      logger.warn("The language model gave no usable answer", {
        name: request.name,
        attempt,
        error,
      });
    }
  }
  return null;
}

/** Cleans every text in an answer, in place. What code can put right isn't
 *  worth another request. */
function tidyTexts(value: unknown): void {
  if (typeof value !== "object" || value === null) return;
  const fields = value as Record<string, unknown>;
  for (const [key, field] of Object.entries(fields)) {
    if (typeof field === "string") fields[key] = tidy(field);
    else tidyTexts(field);
  }
}
