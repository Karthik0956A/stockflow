export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
    cache: "no-store",
  });
  if (response.status === 204) return undefined as T;
  const payload = (await response.json()) as
    | { data: T }
    | { error: { message?: string } };
  if (!response.ok || !("data" in payload)) {
    const message = "error" in payload ? payload.error.message : undefined;
    throw new Error(message || `Request failed with status ${response.status}`);
  }
  return payload.data;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
