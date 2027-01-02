export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fields: Record<string, string> = {},
    /** Kinds of identity or card number found in what was typed. */
    readonly found: string[] = [],
  ) {
    super(message);
  }
}

const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  // With a key, sending the same request again cannot do the work twice, so a lost answer is safe to ask for again.
  const once = method === "POST" && !form && !/^\/(auth|voice|voice-agent)\//.test(path);
  const init: RequestInit = {
    method,
    headers: {
      "x-saksham": "1",
      ...(body && !form ? { "content-type": "application/json" } : {}),
      ...(once ? { "idempotency-key": newKey() } : {}),
    },
    body: form ? body : body === undefined ? undefined : JSON.stringify(body),
  };
  let res: Response | undefined;
  for (let attempt = 0; !res; attempt++) {
    const last = attempt === 2 || !(once || method === "GET");
    try {
      res = await fetch(`/api${path}`, init);
      if (res.status === 502 && !last) res = undefined;
    } catch {
      if (last) throw new ApiError("You seem to be offline. Check your connection and try again.", 0);
    }
    if (!res) await new Promise((r) => setTimeout(r, 400 * 2 ** attempt * (0.5 + Math.random() / 2)));
  }
  if (res.ok) {
    if (res.status === 204) return undefined as T;
    const type = res.headers.get("content-type") ?? "";
    return (type.includes("json") ? await res.json() : await res.blob()) as T;
  }
  const detail = (await res.json().catch(() => null))?.detail;
  if (detail && typeof detail === "object") throw new ApiError(detail.message, res.status, detail.fields, detail.private);
  throw new ApiError(detail ?? "The server is not responding. Try again in a moment.", res.status);
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body: unknown = {}) => request<T>("POST", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};
