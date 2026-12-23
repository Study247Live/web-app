"use client";

import { useContext } from "react";
import { MatchmakingContext } from "@/providers/matchmaking-provider";

export function useMatchmaking() {
  const context = useContext(MatchmakingContext);
  if (!context) {
    throw new Error("useMatchmaking must be used inside MatchmakingProvider");
  }
  return context;
}
