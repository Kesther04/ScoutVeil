/** Writes digests, stories and recommendations for ten made-up competitors with the real language model, to
 *  read and judge. Uses about 30 of the day's requests and takes a few
 *  minutes, since the model limits tokens per minute. No database needed.
 *
 *    npm run check:digests            all ten
 *    npm run check:digests -- Cheapr  only some */
import { buildEvidence } from "../../src/modules/ai-interpretation/evidence";
import { writeDigestWithAi } from "../../src/modules/ai-interpretation/digest/digest.ai";
import { periodUntil } from "../../src/modules/ai-interpretation/digest/digest.service";
import { findStoriesWithAi } from "../../src/modules/ai-interpretation/narrative/narrative.ai";
import { recommendWithAi } from "../../src/modules/ai-interpretation/recommendations/recommendation.ai";
import { computeThreatScore } from "../../src/modules/ai-interpretation/threat-score/threatscore.calculator";
import { HISTORIES, PERIOD_END, TRACKED_SINCE } from "../fixtures/histories";

async function main() {
  const only = process.argv.slice(2);
  const period = periodUntil(PERIOD_END);

  for (const { name, about, signals } of HISTORIES) {
    if (only.length > 0 && !only.includes(name)) continue;
    console.log(`\n=== ${name}: ${about}`);
    const fresh = signals.filter(({ detectedAt }) => detectedAt >= period.start);
    if (fresh.length === 0) {
      console.log("(nothing happened, so the model isn't asked)");
      continue;
    }
    const earlier = signals.filter(({ detectedAt }) => detectedAt < period.start);
    const score = computeThreatScore(signals, TRACKED_SINCE, PERIOD_END);
    const digest = await writeDigestWithAi(name, period, score, buildEvidence(fresh, earlier));
    if (!digest) console.log("NO USABLE DIGEST");
    else {
      const { headline, summary, reasoning, actions } = digest.parsed;
      const back = (refs: { summary: string }[]) => `   <- ${refs.length} signal(s)`;
      console.log(`[${score.level} ${score.score}] ${headline}`);
      summary.forEach((item) => console.log(`- ${item.text}${back(item.signals)}`));
      console.log(`why: ${reasoning.text}${back(reasoning.signals)}`);
      actions.forEach((a) => console.log(`> ${a.title}. ${a.detail}${back(a.signals)}`));
    }
    const major = fresh.filter(({ severity }) => severity === "HIGH" || severity === "CRITICAL");
    if (major.length > 0) {
      const advice = await recommendWithAi(name, major, earlier);
      if (advice.size === 0) console.log("NO USABLE RECOMMENDATIONS");
      major.forEach(({ id, summary }) => {
        const action = advice.get(id);
        if (action) console.log(`! ${summary}\n  ${action.title}. ${action.detail}`);
      });
    }
    const kinds = new Set(signals.map(({ signalType }) => signalType));
    if (signals.length < 3 || kinds.size < 2) continue;
    const stories = await findStoriesWithAi(name, buildEvidence(signals));
    if (!stories) console.log("NO USABLE STORIES");
    else if (stories.length === 0) console.log("(no story)");
    stories?.forEach((s) => console.log(`* ${s.title}: ${s.description} (${s.signals.length})`));
  }
}

void main();
