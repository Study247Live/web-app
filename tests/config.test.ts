import { afterEach, describe, expect, it } from "vitest";
import { __resetConfigForTests, getPublicConfig } from "@/lib/config";

const originalMatcherUrl = process.env.NEXT_PUBLIC_MATCHER_URL;

describe("public matcher configuration", () => {
  afterEach(() => {
    process.env.NEXT_PUBLIC_MATCHER_URL = originalMatcherUrl;
    __resetConfigForTests();
  });

  it("loads a localhost matcher origin during development", () => {
    process.env.NEXT_PUBLIC_MATCHER_URL = "http://localhost:8090";
    __resetConfigForTests();

    expect(getPublicConfig().matcherUrl.origin).toBe("http://localhost:8090");
  });

  it("rejects matcher URLs containing a path", () => {
    process.env.NEXT_PUBLIC_MATCHER_URL = "http://localhost:8090/api/v1";
    __resetConfigForTests();

    expect(() => getPublicConfig()).toThrow(
      "NEXT_PUBLIC_MATCHER_URL must not include a path",
    );
  });
});
