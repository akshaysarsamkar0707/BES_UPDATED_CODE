import { BASEURL } from "@/config/environment";
import { useTokenStore } from "@/store/tokenStore";
import { API_ENDPOINTS } from "@/services/api/apiEndpoints";
import { ApiError, type RequestOptions } from "@/types/api.types";
import { startRequest, finishRequest } from "@/store/requestCounter";
import type { RefreshResponse } from "@/features/auth/types/auth.types";

let onUnauthorized: (() => void) | undefined;

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

export class ServiceUnavailableError extends Error {}

export async function authenticatedGet(path: string, token?: string | null): Promise<Response> {
  void token;
  try {
    return await http.get<Response>(path, {
      skipGlobalLoader: true,
      responseHandler: async (response) => response,
    });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) {
      throw new ServiceUnavailableError(error.message);
    }
    throw error;
  }
}

let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(failedToken: string): Promise<string> {
  const current = useTokenStore.getState();
  if (current.accessToken && current.accessToken !== failedToken)
    return current.accessToken;
  if (refreshPromise) return refreshPromise;
  const refreshToken = current.refreshToken;
  if (!refreshToken) throw new Error("No refresh token available.");
  refreshPromise = (async () => {
    const result = await request<RefreshResponse>(
      "POST",
      API_ENDPOINTS.auth.refreshToken,
      { refreshToken },
      { skipSessionExpiry: true, skipAuth: true, skipGlobalLoader: true },
    );
    if (!result || result.status === false || result.SUCCESS === false)
      throw new Error("Unable to refresh session.");
    const data = result.data ?? result.DATA ?? result;
    const token = data.accessToken ?? data.token;
    if (!token || useTokenStore.getState().refreshToken !== refreshToken)
      throw new Error("Session changed or token missing.");
    useTokenStore
      .getState()
      .setTokens(token, data.refreshToken ?? refreshToken);
    return token;
  })().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

async function executeRequest<T>( method: string, path: string, body?: unknown, options: RequestOptions = {},): Promise<T> {
  const query = new URLSearchParams();

  Object.entries(options.query ?? {}).forEach(([key, value]) => {if (value != null) query.set(key, String(value));});
  
  const url = `${BASEURL.replace(/\/$/, "")}/${path.replace(/^\//, "")}${query.size ? `?${query}` : ""}`;
  const headers = new Headers(options.headers);

  headers.set("Accept", "application/json");
  const token = useTokenStore.getState().accessToken;

  if (token && !options.skipAuth && !headers.has("Authorization"))
    headers.set("Authorization", `Bearer ${token}`);

  const isForm = body instanceof FormData;
  
  if (body !== undefined && !isForm && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");

  let response: Response;
  try {  response = await fetch(url, {method,headers,credentials: "omit",signal: options.signal,body:body === undefined ? undefined : isForm ? body : JSON.stringify(body),});
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new ApiError(
      "Unable to connect. Check your connection and try again.",
      0,
      error,
    );
  }
  if (  response.status === 401 &&  method === "GET" &&  token &&  !options.skipAuth) {
    try {
      const nextToken = await refreshAccessToken(token);
      if (options.signal?.aborted)
        throw new DOMException("Request aborted.", "AbortError");
      headers.set("Authorization", `Bearer ${nextToken}`);
      response = await fetch(url, {
        method,
        headers,
        credentials: "omit",
        signal: options.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") throw error;
      if (useTokenStore.getState().accessToken === token) {
        useTokenStore.getState().clearTokens();
        onUnauthorized?.();
      }
      throw new ApiError(
        "Your session could not be refreshed. Please sign in again.",
        401,
        error,
      );
    }
  }
  if (response.ok && options.responseHandler) {
    return await options.responseHandler(response) as T;
  }
  let text: string;
  try {
    text = await response.text();
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new ApiError(
      "Unable to read the server response.",
      response.status,
      error,
    );
  }
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = text;
    }
  }
  if (!response.ok) {
    if (response.status === 401 && !options.skipSessionExpiry) {
      useTokenStore.getState().clearTokens();
      onUnauthorized?.();
    }
    const message =
      typeof data === "string"
        ? data
        : data &&
            typeof data === "object" &&
            "message" in data &&
            typeof data.message === "string"
          ? data.message
          : data &&
              typeof data === "object" &&
              "MESSAGE" in data &&
              typeof data.MESSAGE === "string"
            ? data.MESSAGE
            : data &&
                typeof data === "object" &&
                "detail" in data &&
                typeof data.detail === "string"
              ? data.detail
              : data &&
                  typeof data === "object" &&
                  "errors" in data &&
                  data.errors &&
                  typeof data.errors === "object" &&
                  "detail" in data.errors &&
                  typeof data.errors.detail === "string"
                ? data.errors.detail
                : response.status === 401
                  ? "Your session has expired."
                  : response.status === 403
                    ? "You do not have permission to do that."
                    : `Request failed (${response.status}).`;
    throw new ApiError(message, response.status, data);
  }
  return data as T;
}
async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<T> {
  if (!options.skipGlobalLoader) startRequest();
  try {
    return await executeRequest<T>(method, path, body, options);
  } finally {
    if (!options.skipGlobalLoader) finishRequest();
  }
}

export const http = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>("GET", path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("POST", path, body, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PUT", path, body, options),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>("PATCH", path, body, options),
  postStream: <T>(path: string, body: FormData, handler: (response: Response) => Promise<T>, options?: RequestOptions) =>
    request<T>("POST", path, body, { ...options, responseHandler: handler }),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>("DELETE", path, undefined, options),
};
