import type { Prisma } from "@prisma/client";

/** A scan that ran but got nothing. `retryable` is false when trying again
 *  soon can't help, such as a domain that doesn't exist. */
export class ScanError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
    readonly details: Prisma.InputJsonValue
  ) {
    super(message);
    this.name = "ScanError";
  }
}
