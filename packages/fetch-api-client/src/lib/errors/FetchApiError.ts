export class FetchApiError<Details = unknown> extends Error {
  public httpStatusCode?: number | string;
  /** Response body, unmodified. */
  public detail?: Details | string;
  /** Response body flattened to a string. Nested values are not readable; use `detail` for those. */
  public details?: Details | string;
  public url?: string;
  public traceId?: string;

  constructor(
    httpStatusCode: number | string,
    message: string,
    details?: Details | string,
    url?: string,
    traceId?: string
  ) {
    super(message);

    this.httpStatusCode = httpStatusCode;
    this.message = message;
    this.traceId = traceId;
    this.detail = details;
    this.details = FetchApiError.getErrorDetails(details);
    this.url = url;
  }

  static isFetchApError = (error: unknown): error is FetchApiError => {
    return error instanceof FetchApiError;
  };

  static getErrorDetails = <Details = unknown>(details: Details) => {
    if (!details) return undefined;

    if (typeof details === "object" && !(details instanceof Date)) {
      const messages = Object.keys(details).map(
        fieldName => (details as Record<string, string>)[fieldName]
      );
      return messages.join(", ");
    }
    return details?.toString();
  };
}
