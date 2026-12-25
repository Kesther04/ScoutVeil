import { askWithChecks } from "../ask-with-checks";
import type { EvidenceItem } from "../evidence";
import type { ComputedScore } from "../threat-score/threatscore.types";
import { checkDigest, parseDigest } from "./digest.parser";
import {
  buildDigestInput,
  DIGEST_INSTRUCTIONS,
  digestAnswerSchema,
  type DigestAnswer,
} from "./digest.prompt";
import type { DigestPeriod } from "./digest.types";

/** Null when there's no language model, or its answers didn't hold up. */
export async function writeDigestWithAi(
  company: string,
  period: DigestPeriod,
  score: ComputedScore,
  evidence: EvidenceItem[]
): Promise<{ parsed: ReturnType<typeof parseDigest>; raw: DigestAnswer } | null> {
  if (!evidence.some(({ isNew }) => isNew)) return null;
  const raw = await askWithChecks({
    name: "weekly_digest",
    schema: digestAnswerSchema,
    instructions: DIGEST_INSTRUCTIONS,
    input: buildDigestInput(company, period, score, evidence),
    maxTokens: 2_500,
    check: (answer) => checkDigest(answer, evidence, { company, score }),
  });
  return raw && { parsed: parseDigest(raw, evidence), raw };
}
