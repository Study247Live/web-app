import { describe, expect, it } from "vitest";
import { getMatchedUserSubject } from "@/lib/matchmaking/identity";

describe("getMatchedUserSubject", () => {
  it("derives the counterpart when the current user is first", () => {
    expect(
      getMatchedUserSubject({ users: ["current", "other"] }, "current"),
    ).toBe("other");
  });

  it("derives the counterpart when the current user is second", () => {
    expect(
      getMatchedUserSubject({ users: ["other", "current"] }, "current"),
    ).toBe("other");
  });

  it("rejects participant arrays that do not contain exactly two users", () => {
    expect(() =>
      getMatchedUserSubject({ users: ["current"] }, "current"),
    ).toThrow("two users");
    expect(() =>
      getMatchedUserSubject(
        { users: ["current", "other", "third"] },
        "current",
      ),
    ).toThrow("two users");
  });

  it("rejects a match without the authenticated user", () => {
    expect(() =>
      getMatchedUserSubject({ users: ["one", "two"] }, "current"),
    ).toThrow("not a unique match participant");
  });

  it("rejects a match containing the authenticated user twice", () => {
    expect(() =>
      getMatchedUserSubject({ users: ["current", "current"] }, "current"),
    ).toThrow("not a unique match participant");
  });
});
