"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useBranchStore } from "@/store/branch-store";
import { Store, X } from "lucide-react";

export default function BranchSelectorModal() {
  const { selectedBranch, setBranch } = useBranchStore();
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);

  // If a branch is already selected, do not render anything
  if (selectedBranch) return null;

  useEffect(() => {
    const fetchBranches = async () => {
      const { data, error } = await supabase
        .from("branches")
        .select("id, name, city, cover_image")
        .eq("is_active", true)
        .order("name");
      if (!error) setBranches(data || []);
      setLoading(false);
    };
    fetchBranches();
  }, []);

  const handleSelect = (branch) => {
    setBranch({ id: branch.id, name: branch.name, city: branch.city });
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-6">
          <div className="animate-spin h-8 w-8 border-4 border-red-500 border-t-transparent rounded-full mx-auto" />
          <p className="mt-4 text-gray-600">Loading branches...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-xl font-bold">Welcome! Choose your branch</h2>
          {/* No close button – user must select a branch */}
        </div>
        <div className="p-4 max-h-[70vh] overflow-y-auto space-y-3">
          {branches.map((branch) => (
            <button
              key={branch.id}
              onClick={() => handleSelect(branch)}
              className="w-full flex items-center gap-4 p-3 border rounded-xl hover:shadow-md transition-all hover:border-red-200"
            >
              <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center overflow-hidden">
                {branch.cover_image ? (
                  <img src={branch.cover_image} alt={branch.name} className="w-full h-full object-cover" />
                ) : (
                  <Store size={24} className="text-gray-400" />
                )}
              </div>
              <div className="text-left">
                <div className="font-semibold">{branch.name}</div>
                <div className="text-sm text-gray-500">{branch.city}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}