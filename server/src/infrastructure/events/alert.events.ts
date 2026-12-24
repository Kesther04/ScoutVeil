import type { Signal } from "@prisma/client";
import { EventChannel } from "./event-channel";

/** A signal is important enough to tell the user about right away. */
export const alertRaised = new EventChannel<{ signal: Signal }>("alert.raised");
