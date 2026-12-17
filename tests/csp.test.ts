import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("generated Content Security Policy", () => {
  it("allows the same-origin silent SSO callback iframe", async () => {
    const policy = await readFile("deployment/csp.generated.conf", "utf8");

    expect(policy).toContain("frame-src 'self' https://auth.study247live.com");
  });
});
