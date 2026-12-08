import { create } from "zustand";

export const useAuthStore = create((set) => ({
  user: null,
  ready: false,
  locked: false,
  lockEpoch: 0,
  temporaryMode: ["/mode-sementara", "/data-sementara"].includes(globalThis.location?.pathname),
  setUser: (user) => set({ user, ready: true }),
  setLocked: (locked) => set((state) => ({ locked, lockEpoch: state.lockEpoch + (locked && !state.locked ? 1 : 0) })),
  setTemporaryMode: (temporaryMode) => set({ temporaryMode }),
  clear: () => set((state) => ({ user: null, ready: true, locked: false, lockEpoch: state.lockEpoch + 1 })),
}));
