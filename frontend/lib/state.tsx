"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ScopeIn } from "./types";

// Shared geographic context across pages: selected year, analysis scope and the
// country currently in focus. Persisted locally so the journey Global → Region →
// Equity → Allocation → Scenarios keeps its context.

interface AppState {
  year: number;
  setYear: (y: number) => void;
  scope: ScopeIn;
  setScope: (s: ScopeIn) => void;
  focus: string | null;
  setFocus: (iso3: string | null) => void;
}

const Ctx = createContext<AppState | null>(null);
const KEY = "airaware:v1";
export const DEFAULT_YEAR = 2024;

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [year, setYearS] = useState(DEFAULT_YEAR);
  const [scope, setScopeS] = useState<ScopeIn>({ type: "all", values: [] });
  const [focus, setFocusS] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate persisted state once on mount
      if (typeof s.year === "number" && s.year >= 2000 && s.year <= 2024) setYearS(s.year);
      if (s.scope && typeof s.scope.type === "string") setScopeS(s.scope);
      if (typeof s.focus === "string") setFocusS(s.focus);
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(KEY, JSON.stringify({ year, scope, focus }));
  }, [year, scope, focus, loaded]);

  const setYear = useCallback((y: number) => setYearS(y), []);
  const setScope = useCallback((s: ScopeIn) => setScopeS(s), []);
  const setFocus = useCallback((f: string | null) => setFocusS(f), []);
  const v = useMemo(() => ({ year, setYear, scope, setScope, focus, setFocus }), [year, setYear, scope, setScope, focus, setFocus]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export function useAppState() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppState outside provider");
  return v;
}

export function scopeLabel(s: ScopeIn) {
  if (s.type === "all" || !s.values.length) return "All countries";
  return s.values.join(", ");
}
