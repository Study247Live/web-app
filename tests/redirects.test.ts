import { describe, expect, it } from "vitest";
import { safeReturnPath } from "@/lib/auth/redirects";

describe("safeReturnPath", () => {
  it.each([
    "https://evil.example/path",
    "//evil.example/path",
    "javascript:alert(1)",
    "",
    null,
  ])("rejects unsafe destination %s", (input) =>
    expect(safeReturnPath(input)).toBe("/dashboard/"),
  );

  it("preserves an application-relative path, query, and fragment", () => {
    expect(safeReturnPath("/settings/security/?from=profile#password")).toBe(
      "/settings/security/?from=profile#password",
    );
  });
});
