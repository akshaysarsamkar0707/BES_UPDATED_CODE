export type QueryValue = string | number | boolean | null | undefined;
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: HeadersInit;
  query?: Record<string, QueryValue>;
  skipSessionExpiry?: boolean;
  skipAuth?: boolean;
  skipGlobalLoader?: boolean;
  responseHandler?: (response: Response) => Promise<unknown>;
}
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
