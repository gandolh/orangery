import { errorBodySchema, OWNER_HEADER } from "@orangery/shared";
import { API_BASE } from "./base";

export type ApiErrorCode =
  | "validation"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "day_closed"
  | "older_count"
  | "already_owned"
  | "not_enough_coins"
  | "not_owned"
  | "other_account"
  | "rate_limited"
  | "internal"
  | "signed_out"
  | "network"
  | "bad_response"
  | "unknown_answer"
  | (string & {});

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function isApiError(error: unknown, code?: ApiErrorCode): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code);
}

export function asApiError(error: unknown): ApiError {
  if (isApiError(error)) return error;
  return new ApiError(0, "bad_response", "Something went wrong on this page. Reload it.", { cause: error });
}

/**
 * Whether the server may have done what was asked, whatever this failure says: it wasn't reached or was too slow, it is
 * in trouble, or it did the work and sent an answer this page can't read. A 429 says that nothing was done.
 */
export function mayBeDone({ code, status }: ApiError): boolean {
  if (code === "network" || status >= 500) return true;
  return (code === "bad_response" || code === "unknown_answer") && status >= 200 && status < 300;
}

/** Whether the page stopped waiting for the answer. The server may still be at work on what was asked then. */
export function ranOutOfTime({ cause }: ApiError): boolean {
  return cause instanceof DOMException && cause.name === "TimeoutError";
}

const signedOutListeners = new Set<() => void>();

export function onSignedOut(listener: () => void): () => void {
  signedOutListeners.add(listener);
  return () => {
    signedOutListeners.delete(listener);
  };
}

let pageOwner: string | null = null;

/**
 * Says whose page is on the screen. Every request names that person from now on, and the server refuses one that the
 * session of somebody else would answer. The sign-in page doesn't change it: what a page left behind keeps its name.
 */
export function setPageOwner(username: string): void {
  pageOwner = username;
}

/** Whose page is on the screen, or null before the first one. */
export function currentPageOwner(): string | null {
  return pageOwner;
}

const otherAccountListeners = new Set<(username: string) => void>();

/** Calls with the name on a request that was refused because the session is somebody else's. */
export function onOtherAccount(listener: (username: string) => void): () => void {
  otherAccountListeners.add(listener);
  return () => {
    otherAccountListeners.delete(listener);
  };
}

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export interface ResponseSchema<T> {
  safeParse(data: unknown): { success: true; data: T } | { success: false };
}

export interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
  /**
   * The person the request names, or null for nobody; the page's owner when it is left out. An action with more than one
   * request takes the name once, when it starts: the page may be somebody else's before its last one.
   */
  owner?: string | null;
}

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

/** How long a request may take. The proxy holds one for up to 10 seconds while the server restarts. */
const LIMIT_MS = 15_000;

/**
 * `fetch` that ends. The answer is read whole here, so a body that stops coming runs out of time too. The caller's own
 * signal still ends it first, and it throws as `fetch` does.
 */
export async function fetchInTime(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const limit = new AbortController();
  const theirs = init.signal;
  const stop = () => limit.abort(theirs?.reason);
  if (theirs?.aborted) stop();
  theirs?.addEventListener("abort", stop);
  const timer = setTimeout(() => limit.abort(new DOMException("No answer in time", "TimeoutError")), LIMIT_MS);
  try {
    const response = await fetch(input, { ...init, signal: limit.signal });
    const body = await response.arrayBuffer();
    return new Response(body.byteLength === 0 ? null : body, response);
  } catch (error) {
    // A browser ends a body that was cut off with an AbortError of its own, which doesn't say why.
    throw limit.signal.aborted ? limit.signal.reason : error;
  } finally {
    clearTimeout(timer);
    theirs?.removeEventListener("abort", stop);
  }
}

export function apiRequest<T>(path: string, options: RequestOptions & { schema: ResponseSchema<T> }): Promise<T>;
export function apiRequest(path: string, options?: RequestOptions): Promise<void>;
export async function apiRequest<T>(
  path: string,
  options: RequestOptions & { schema?: ResponseSchema<T> } = {},
): Promise<T | void> {
  const { method = "GET", body, signal, schema, owner = pageOwner } = options;
  const headers: Record<string, string> = { accept: "application/json" };
  if (owner !== null) headers[OWNER_HEADER] = encodeURIComponent(owner);
  const init: RequestInit = { method, headers, credentials: "same-origin", signal };
  if (body !== undefined) {
    headers["content-type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  const response = await send(apiUrl(path), init, signal);

  if (response.status === 401) {
    for (const listener of signedOutListeners) listener();
    throw new ApiError(401, "signed_out", "Your session ended. Sign in again.");
  }
  if (!response.ok) {
    const error = await failure(response);
    if (error.code === "other_account" && owner !== null) {
      for (const listener of otherAccountListeners) listener(owner);
    }
    throw error;
  }
  if (!schema) return;

  const data: unknown = await response.json().catch(() => undefined);
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    // An answer that isn't JSON came from something in between or was cut short, and that passes. One that came whole
    // and doesn't fit is a newer server's, and this page never learns to read it.
    throw new ApiError(
      response.status,
      data === undefined ? "bad_response" : "unknown_answer",
      "Orangery sent an answer this page doesn't understand. Reload it.",
    );
  }
  return parsed.data;
}

async function send(url: string, init: RequestInit, signal: AbortSignal | undefined): Promise<Response> {
  try {
    return await fetchInTime(url, init);
  } catch (error) {
    if (signal?.aborted) throw signal.reason ?? error;
    throw new ApiError(0, "network", "Orangery can't be reached. Check your connection and try again.", {
      cause: error,
    });
  }
}

async function failure(response: Response): Promise<ApiError> {
  const parsed = errorBodySchema.safeParse(await response.json().catch(() => undefined));
  if (parsed.success) return new ApiError(response.status, parsed.data.error.code, parsed.data.error.message);
  return new ApiError(response.status, "bad_response", "Orangery isn't answering right now. Try again in a moment.");
}
