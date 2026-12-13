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

/** A practice receipt: what happened in a mission, in money where there is a real figure. */
export type Activity = {
  mission: MissionId;
  title: string;
  /** USD. Shown in the learner's currency. Null when there's no money figure. */
  amountUsd: number | null;
  /** loss: practice money lost · kept: money a caught mistake would have cost · neutral: no money moved */
  tone: "loss" | "kept" | "neutral";
  /** A word under the amount when it needs one, e.g. "difference". */
  amountNote?: string;
  lesson: string;
  at: string;
};

export type Progress = {
  version: 1;
  currency: CurrencyCode | null;
  missions: Record<MissionId, MissionProgress>;
  /** Practice money that mistakes would have cost, in USD. */
  avoidedLossUsd: number;
  mistakes: Array<{ mission: MissionId; label: string; lossUsd: number; at: string }>;
  activity: Activity[];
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
  activity: [],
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

/** The saved progress right now, outside React (e.g. to know what was already there on arrival). */
export function readProgress(): Progress {
  load();
  return state;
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

export function recordActivity(a: Omit<Activity, "at">) {
  updateProgress((p) => ({ ...p, activity: [...(p.activity ?? []), { ...a, at: new Date().toISOString() }].slice(-30) }));
}

export function completeMission(mission: MissionId, result: Omit<MissionProgress, "done" | "completedAt">) {
  updateProgress((p) => ({
    ...p,
    missions: { ...p.missions, [mission]: { ...result, done: true, completedAt: new Date().toISOString() } },
  }));
}
