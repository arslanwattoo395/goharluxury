import { useBranchStore } from "@/store/branch-store";

export const useBranch = () => {
  const branch = useBranchStore((s) => s.selectedBranch);

  return {
    branch,
    branchId: branch?.id || null,
    branchName: branch?.name || null,
  };
};