/**
 * Per-terminal session state.
 *
 * Two physical terminals may read the same records, but they must never share
 * their active interface state: opening one may not move, reset or control the
 * other. Sessions are therefore keyed by terminal id and owned outside React so
 * they survive closing and reopening a machine (and so a future third terminal
 * inherits isolation without touching the framework).
 */

export interface TerminalSessionStore<T extends object> {
  get: (terminalId: string) => Readonly<T>;
  update: (terminalId: string, patch: Partial<T> | ((current: Readonly<T>) => Partial<T>)) => void;
  subscribe: (terminalId: string, listener: () => void) => () => void;
  /** Replaces a session; used when a machine is deliberately reset. */
  reset: (terminalId: string) => void;
  /** Snapshot of every session, for diagnostics. */
  snapshot: () => Readonly<Record<string, Readonly<T>>>;
}

export function createTerminalSessionStore<T extends object>(createInitial: (terminalId: string) => T): TerminalSessionStore<T> {
  const sessions = new Map<string, T>();
  const listeners = new Map<string, Set<() => void>>();

  const get = (terminalId: string): Readonly<T> => {
    const existing = sessions.get(terminalId);
    if (existing) return existing;
    const created = createInitial(terminalId);
    sessions.set(terminalId, created);
    return created;
  };

  const notify = (terminalId: string) => {
    listeners.get(terminalId)?.forEach((listener) => listener());
  };

  return {
    get,
    update: (terminalId, patch) => {
      const current = get(terminalId);
      const next = typeof patch === "function" ? patch(current) : patch;
      sessions.set(terminalId, { ...current, ...next });
      notify(terminalId);
    },
    subscribe: (terminalId, listener) => {
      let set = listeners.get(terminalId);
      if (!set) {
        set = new Set();
        listeners.set(terminalId, set);
      }
      set.add(listener);
      return () => {
        set!.delete(listener);
      };
    },
    reset: (terminalId) => {
      sessions.set(terminalId, createInitial(terminalId));
      notify(terminalId);
    },
    snapshot: () => Object.fromEntries(sessions),
  };
}
