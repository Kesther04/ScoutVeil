export class AppError extends Error {
  status: number;
  fieldErrors: Record<string, string>;
  /** Machine-readable reason, for errors the client handles specially. */
  code: string | undefined;

  constructor(
    message: string,
    status = 400,
    fieldErrors: Record<string, string> = {},
    code?: string
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.code = code;
  }
}
