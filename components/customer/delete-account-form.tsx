"use client";

import { useState, useTransition } from "react";
import { deleteAccountAction } from "@/app/(customer)/account/data/actions";

export function DeleteAccountForm() {
  const [confirmText, setConfirmText] = useState("");
  const [pending, startTransition] = useTransition();

  const canDelete = confirmText === "DELETE";

  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-stone">
        Type DELETE to confirm
      </label>
      <input
        value={confirmText}
        onChange={(e) => setConfirmText(e.target.value)}
        placeholder="DELETE"
        className="w-full max-w-xs rounded-sm border border-fog bg-white px-3 py-2 text-sm"
      />
      <div className="mt-4">
        <button
          onClick={() => {
            if (!confirm("This will sign you out and delete your account. Continue?")) return;
            startTransition(async () => { await deleteAccountAction(); });
          }}
          disabled={!canDelete || pending}
          className="rounded-sm border border-error px-5 py-2.5 text-sm font-medium text-error hover:bg-error hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Deleting…" : "Delete my account"}
        </button>
      </div>
    </div>
  );
}
