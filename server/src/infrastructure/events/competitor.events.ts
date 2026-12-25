import { EventChannel } from "./event-channel";

export const competitorCreated = new EventChannel<{
  competitorId: string;
  organizationId: string;
}>("competitor.created");

/** We learned where else to find a competitor, or the user told us. */
export const profilesChanged = new EventChannel<{
  competitorId: string;
  organizationId: string;
}>("competitor.profiles_changed");
