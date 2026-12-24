import { logger } from "../../shared/utils/logger";

type Handler<Payload> = (payload: Payload) => void | Promise<void>;

/** One named in-process event. Modules announce what happened here instead of
 *  importing whoever cares about it. A failing handler is logged and never
 *  affects the emitter or the other handlers. Handlers run in the process
 *  that emitted; work meant for a worker should go through a queue. */
export class EventChannel<Payload> {
  private readonly handlers = new Set<Handler<Payload>>();

  constructor(readonly name: string) {}

  /** Returns a function that unsubscribes. */
  on(handler: Handler<Payload>): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  emit(payload: Payload): void {
    for (const handler of this.handlers) {
      Promise.resolve()
        .then(() => handler(payload))
        .catch((error) => logger.error(`Handler for ${this.name} failed`, { error }));
    }
  }
}
