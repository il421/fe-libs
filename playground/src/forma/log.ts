import { useSyncExternalStore } from "react";

export interface LogEntry {
  id: number;
  event: string;
  detail: string;
}

// Kept outside React state, so writing to the log does not render the form
export interface Log {
  add: (event: string, detail?: unknown) => void;
  clear: () => void;
  get: () => LogEntry[];
  subscribe: (listener: () => void) => () => void;
}

export const toText = (value: unknown): string =>
  typeof value === "string" ? value : (JSON.stringify(value) ?? "undefined");

export const createLog = (): Log => {
  const listeners = new Set<() => void>();
  let entries: LogEntry[] = [];
  let count = 0;

  const update = (next: LogEntry[]): void => {
    entries = next;
    listeners.forEach(listener => listener());
  };

  return {
    add: (event, detail = "") => {
      count += 1;
      update([{ id: count, event, detail: toText(detail) }, ...entries]);
    },
    clear: () => update([]),
    get: () => entries,
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
};

export const useLog = (log: Log): LogEntry[] =>
  useSyncExternalStore(log.subscribe, log.get);
