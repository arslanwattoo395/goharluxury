import { create } from "zustand";
import { persist } from "zustand/middleware";

const clientStorage = {
  getItem: (name) => {
    if (typeof window === "undefined") return null;
    const value = localStorage.getItem(name);
    return value ? JSON.parse(value) : null;
  },
  setItem: (name, value) => {
    if (typeof window === "undefined") return;
    localStorage.setItem(name, JSON.stringify(value));
  },
  removeItem: (name) => {
    if (typeof window === "undefined") return;
    localStorage.removeItem(name);
  },
};

export const useBranchStore = create(
  persist(
    (set) => ({
      selectedBranch: null,
      setBranch: (branch) => set({ selectedBranch: branch }),
      clearBranch: () => set({ selectedBranch: null }),
    }),
    {
      name: "selectedBranch",
      storage: clientStorage,
    }
  )
);