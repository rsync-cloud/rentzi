"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function ConfirmClient() {
  const router = useRouter();
  const params = useSearchParams();

  useEffect(() => {
    const token = params.get("token");
    const after = params.get("after");
    if (token) {
      const target = `/reset-password?token=${encodeURIComponent(token)}${after ? `&after=${encodeURIComponent(after)}` : ""}`;
      router.replace(target);
    } else {
      router.replace("/login");
    }
  }, [params, router]);

  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="eyebrow">REDIRECTING</p>
      <h1 className="mt-2 text-2xl text-ink">Continuing...</h1>
    </div>
  );
}
