import { create } from "zustand";

export const useTemporaryStore = create((set) => ({
  data: null,
  setData: (data) => set({ data }),
}));
