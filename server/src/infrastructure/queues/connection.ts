import { Queue, type DefaultJobOptions } from "bullmq";
import { env } from "../../config/env";
import { logger } from "../../shared/utils/logger";

/** BullMQ needs maxRetriesPerRequest: null, so that a worker waits for Redis
 *  to come back instead of giving up. */
export const redisConnection = { url: env.REDIS_URL, maxRetriesPerRequest: null };

/** Tests use their own prefix, so they never touch development jobs. */
export const queuePrefix = env.NODE_ENV === "test" ? `scoutveil-test-${process.pid}` : "scoutveil";

const defaultJobOptions: DefaultJobOptions = {
  attempts: 3,
  backoff: { type: "exponential", delay: 60_000, jitter: 0.5 },
  removeOnComplete: { age: 24 * 60 * 60, count: 1_000 },
  removeOnFail: { age: 7 * 24 * 60 * 60 },
};

const openQueues = new Map<string, Queue>();

/** Declares a queue without connecting. The connection opens on first use, so
 *  importing a queue file has no side effects. */
export function defineQueue<Data>(name: string): () => Queue<Data> {
  return () => {
    let queue = openQueues.get(name);
    if (!queue) {
      queue = new Queue(name, {
        connection: redisConnection,
        prefix: queuePrefix,
        defaultJobOptions,
      });
      queue.on("error", createRedisErrorLogger(`Queue ${name}`));
      openQueues.set(name, queue);
    }
    return queue as unknown as Queue<Data>;
  };
}

export async function closeQueues(): Promise<void> {
  await Promise.all([...openQueues.values()].map((queue) => queue.close()));
  openQueues.clear();
}

/** While Redis is down, clients emit an error on every reconnect attempt.
 *  Logs the first, then at most one a minute. */
export function createRedisErrorLogger(source: string) {
  let lastLoggedAt = 0;
  return (error: Error) => {
    if (Date.now() - lastLoggedAt < 60_000) return;
    lastLoggedAt = Date.now();
    logger.error(`${source}: Redis error`, { error });
  };
}
