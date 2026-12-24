import type { Signal } from "@prisma/client";
import type { DbClient } from "../../../shared/database";
import type { RecordSignalInput } from "./changelog.types";

export const changelogRepository = {
  /** Writes one detection to the unified evidence log. Takes the caller's
   *  transaction, so a signal and the detail it points to are saved together
   *  or not at all. Recording the same source row twice is a no-op. */
  record(db: DbClient, input: RecordSignalInput): Promise<Signal> {
    const dedupeKey = `${input.sourceTable}:${input.sourceRef}`;
    return db.signal.upsert({
      where: { competitorId_dedupeKey: { competitorId: input.competitorId, dedupeKey } },
      create: { ...input, dedupeKey },
      update: {},
    });
  },
};
