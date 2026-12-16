const DEFAULT_RETURN_PATH = "/dashboard/";

export function safeReturnPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return DEFAULT_RETURN_PATH;
  }
  try {
    const parsed = new URL(value, "https://study247live.invalid");
    if (
      parsed.origin !== "https://study247live.invalid" ||
      parsed.username ||
      parsed.password
    ) {
      return DEFAULT_RETURN_PATH;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return DEFAULT_RETURN_PATH;
  }
}

export function currentReturnPath(): string {
  if (typeof window === "undefined") return DEFAULT_RETURN_PATH;
  return safeReturnPath(`${window.location.pathname}${window.location.search}`);
}
