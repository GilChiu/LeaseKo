import { Suspense } from "react";
import { ActivateClient } from "./activate-client";

export default function PortalActivatePage() {
  return (
    <Suspense
      fallback={<div className="h-40 w-96 rounded-lg bg-slate-200 animate-pulse" />}
    >
      <ActivateClient />
    </Suspense>
  );
}
