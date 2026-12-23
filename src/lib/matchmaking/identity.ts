import type { ActiveMatch } from "@/lib/matchmaking/types";

export interface MatchCreatedData {
  matchId: string;
  users: readonly string[];
  createdAt: number;
  expiresAt: number;
}

export function getMatchedUserSubject(
  match: Pick<MatchCreatedData, "users">,
  authenticatedSubject: string,
): string {
  if (match.users.length !== 2) {
    throw new Error("The matchmaking response did not contain two users");
  }
  const ownSubjectCount = match.users.filter(
    (subject) => subject === authenticatedSubject,
  ).length;
  if (ownSubjectCount !== 1) {
    throw new Error("The authenticated user is not a unique match participant");
  }
  const matchedSubject = match.users.find(
    (subject) => subject !== authenticatedSubject,
  );
  if (!matchedSubject) {
    throw new Error("The matched user could not be identified");
  }
  return matchedSubject;
}

export function createActiveMatch(
  match: MatchCreatedData,
  authenticatedSubject: string,
): ActiveMatch {
  const matchedUserSubject = getMatchedUserSubject(match, authenticatedSubject);
  return {
    matchId: match.matchId,
    participantSubjects: [match.users[0]!, match.users[1]!],
    matchedUserSubject,
    createdAt: match.createdAt,
    expiresAt: match.expiresAt,
  };
}
