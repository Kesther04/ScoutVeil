import { EventChannel } from "./event-channel";

export const competitorCreated = new EventChannel<{
  competitorId: string;
  organizationId: string;
}>("competitor.created");
