"use client";

import { useBranchStore } from "@/store/branch-store";
import BranchSelectorModal from "@/business/BranchSelectorModal";

export default function BranchModalWrapper({ children }) {
  const selectedBranch = useBranchStore((state) => state.selectedBranch);
  return (
    <>
      {!selectedBranch && <BranchSelectorModal />}
      {children}
    </>
  );
}