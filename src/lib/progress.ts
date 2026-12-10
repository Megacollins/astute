"use client";

import { useSyncExternalStore } from "react";
import type { CurrencyCode } from "./format";

export type MissionId = "spot" | "swap" | "send";

export type MissionProgress = {
  done: boolean;
  correct: number;
  total: number;
  /** Mission-specific good habits, e.g. "checked the address before choosing". */
  habits: number;
  completedAt?: string;
};

export type Progress = {
  version: 1;
  currency: CurrencyCode | null;
  missions: Record<MissionId, MissionProgress>;
  /** Practice money that mistakes would have cost, in USD. */
  avoidedLossUsd: number;
  mistakes: Array<{ mission: MissionId; label: string; lossUsd: number; at: string }>;
};

const KEY = "astute:v1";
const empty = (): Progress => ({
  version: 1,
  currency: null,
  missions: {
    spot: { done: false, correct: 0, total: 0, habits: 0 },
    swap: { done: false, correct: 0, total: 0, habits: 0 },
    send: { done: false, correct: 0, total: 0, habits: 0 },
  },
  avoidedLossUsd: 0,
  mistakes: [],
});

let state: Progress = empty();
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...empty(), ...JSON.parse(raw) };
  } catch {
    /* corrupted storage: start fresh */
  }
}

function emit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode */
  }
  listeners.forEach((l) => l());
}

export function updateProgress(fn: (p: Progress) => Progress) {
  load();
  state = fn(state);
  emit();
}

export function resetProgress() {
  state = empty();
  emit();
}

const serverSnapshot = empty();

export function useProgress(): Progress {
  return useSyncExternalStore(
    (l) => {
      load();
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      load();
      return state;
    },
    () => serverSnapshot,
  );
}

export function recordMistake(mission: MissionId, label: string, lossUsd: number) {
  updateProgress((p) => ({
    ...p,
    avoidedLossUsd: p.avoidedLossUsd + Math.max(0, lossUsd),
    mistakes: [...p.mistakes, { mission, label, lossUsd: Math.max(0, lossUsd), at: new Date().toISOString() }].slice(-30),
  }));
}

export function completeMission(mission: MissionId, result: Omit<MissionProgress, "done" | "completedAt">) {
  updateProgress((p) => ({
    ...p,
    missions: { ...p.missions, [mission]: { ...result, done: true, completedAt: new Date().toISOString() } },
  }));
}
