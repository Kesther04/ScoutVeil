import axios from "axios";

/** What every failed API call rejects with, so UI code never has to know
 *  about axios or the shape of the server's error body. */
export class ApiError extends Error {
  /** HTTP status, or 0 when the server couldn't be reached. */
  status: number;
  fieldErrors: Record<string, string>;
  /** Machine-readable reason, e.g. "PLAN_LIMIT_REACHED". */
  code?: string;

  constructor(
    message: string,
    status: number,
    fieldErrors: Record<string, string> = {},
    code?: string
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.code = code;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return new ApiError("Can't reach ScoutVeil right now. Check your connection.", 0);
    }
    const { status, data } = error.response;
    return new ApiError(
      data?.message ?? "Something went wrong. Please try again.",
      status,
      data?.errors ?? {},
      data?.code
    );
  }
  return new ApiError("Something went wrong. Please try again.", 0);
}

export function getErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}
