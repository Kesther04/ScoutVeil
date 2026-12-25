import type { CitedSignal } from "../evidence";

/** Signals of different kinds that tell one story. */
export type Story = { title: string; description: string; signals: CitedSignal[] };

export interface NarrativeDTO extends Story {
  id: string;
  competitorId: string;
  competitorName: string;
  createdAt: string;
  updatedAt: string;
}
