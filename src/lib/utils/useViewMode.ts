"use client";

import { useCallback, useEffect, useState } from "react";

export type ViewMode = "kanban" | "list";

const SYNC_EVENT = "qa-hub-view-mode-sync";

export function useViewMode(
  storageKey: string,
  defaultMode: ViewMode = "kanban"
): [ViewMode, (mode: ViewMode) => void] {
  const [mode, setModeState] = useState<ViewMode>(defaultMode);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const readSaved = () => {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === "kanban" || saved === "list") {
        setModeState(saved);
      }
    };

    readSaved();

    const handleSync = () => readSaved();
    window.addEventListener(SYNC_EVENT, handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener(SYNC_EVENT, handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, [storageKey]);

  const setMode = useCallback(
    (next: ViewMode) => {
      setModeState(next);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(storageKey, next);
        window.dispatchEvent(new Event(SYNC_EVENT));
      }
    },
    [storageKey]
  );

  return [mode, setMode];
}
