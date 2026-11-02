import { Suspense } from "react";
import ConfirmClient from "./confirm-client";

export const dynamic = "force-dynamic";

function LoadingUI() {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="eyebrow">INVITE</p>
      <h1 className="mt-2 text-2xl text-ink">Signing you in...</h1>
    </div>
  );
}

export default function ConfirmPage() {
  return (
    <Suspense fallback={<LoadingUI />}>
      <ConfirmClient />
    </Suspense>
  );
}
