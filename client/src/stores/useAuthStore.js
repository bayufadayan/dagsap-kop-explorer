import { create } from "zustand";

export const useAuthStore = create((set) => ({
  user: null,
  ready: false,
  setUser: (user) => set({ user, ready: true }),
  clear: () => set({ user: null, ready: true }),
}));
