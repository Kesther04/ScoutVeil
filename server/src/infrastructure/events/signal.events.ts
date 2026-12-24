import type { Signal } from "@prisma/client";
import { EventChannel } from "./event-channel";

/** A new entry was written to the evidence log, from any source. */
export const signalDetected = new EventChannel<Signal>("signal.detected");
