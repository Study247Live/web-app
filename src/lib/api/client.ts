import type { AuthContextValue } from "@/lib/auth/types";
import { getPublicConfig } from "@/lib/config";

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  errors?: ApiFieldError[];
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly errors: ApiFieldError[] = [],
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type QueryValue = string | number | boolean | null | undefined;

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: BodyInit | object | null;
  query?: object;
  authentication?: "required" | "optional";
}

export type ApiClient = <T>(
  path: string,
  options?: ApiRequestOptions,
) => Promise<T>;

function trustedUrl(path: string, query?: ApiRequestOptions["query"]): URL {
  const base = getPublicConfig().apiUrl;
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("://")) {
    throw new Error("API paths must be root-relative");
  }
  if (path === "/api/v1" || path.startsWith("/api/v1/")) {
    throw new Error("API paths must not repeat the /api/v1 prefix");
  }
  const url = new URL(`/api/v1${path}`, base.origin);
  if (url.origin !== base.origin) {
    throw new Error("Refusing to send credentials to an untrusted origin");
  }
  for (const [key, rawValue] of Object.entries(query ?? {}) as Array<
    [string, QueryValue | QueryValue[]]
  >) {
    const values = Array.isArray(rawValue) ? rawValue : [rawValue];
    for (const value of values) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.append(key, String(value));
      }
    }
  }
  return url;
}

function isJsonRecord(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

async function parseBody(response: Response): Promise<unknown> {
  let text: string;
  try {
    text = await response.text();
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(
      "The server response could not be read. Please try again.",
      response.status,
    );
  }
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function asEnvelope(value: unknown): ApiResponse<unknown> | undefined {
  if (
    !isJsonRecord(value) ||
    typeof value.success !== "boolean" ||
    typeof value.message !== "string"
  ) {
    return undefined;
  }
  return value as unknown as ApiResponse<unknown>;
}

function fallbackMessage(status: number): string {
  if (status === 401) return "Your session is no longer valid";
  if (status === 403)
    return "You do not have permission to perform this action";
  return "The request could not be completed. Please try again.";
}

export function createApiClient(
  auth: Pick<AuthContextValue, "getAccessToken" | "refreshSession"> &
    Pick<Partial<AuthContextValue>, "handleUnauthorized">,
): ApiClient {
  return async function request<T>(
    path: string,
    options: ApiRequestOptions = {},
  ): Promise<T> {
    const { authentication = "required", query, ...fetchOptions } = options;
    const url = trustedUrl(path, query);
    const token = await auth.getAccessToken();
    if (!token && authentication === "required") {
      auth.handleUnauthorized?.();
      throw new ApiError("Authentication is required", 401);
    }

    const headers = new Headers(options.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    headers.set("Accept", "application/json");
    let body = options.body as BodyInit | null | undefined;
    if (isJsonRecord(body)) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(body);
    }

    const requestInit: RequestInit = { ...fetchOptions, headers, body };
    let response: Response;
    try {
      response = await fetch(url, requestInit);
      if (token && response.status === 401 && (await auth.refreshSession(-1))) {
        const replacement = await auth.getAccessToken();
        if (replacement) {
          headers.set("Authorization", `Bearer ${replacement}`);
          response = await fetch(url, requestInit);
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw error;
      }
      throw new ApiError(
        "We could not reach study247live. Check your connection and try again.",
        0,
      );
    }

    if (response.status === 204) return undefined as T;

    const responseBody = await parseBody(response);
    const envelope = asEnvelope(responseBody);
    if (!response.ok || !envelope?.success) {
      if (response.status === 401 && token) auth.handleUnauthorized?.();
      throw new ApiError(
        envelope?.message || fallbackMessage(response.status),
        response.status,
        envelope?.errors ?? [],
        responseBody,
      );
    }
    if (!envelope) {
      throw new ApiError(
        "The server returned an unexpected response. Please try again.",
        response.status,
        [],
        responseBody,
      );
    }
    return envelope.data as T;
  };
}
