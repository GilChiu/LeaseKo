"use client";

import { SignUp, useAuth } from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { activateTenant } from "@/lib/tenant-api";

type SubmitState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "error"; message: string };

export function ActivateClient() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [submit, setSubmit] = useState<SubmitState>({ status: "idle" });

  if (!token) {
    return (
      <Card title="Invalid invitation" className="w-96">
        <p className="text-sm text-slate-500">
          This activation link is missing its token. Please use the link from
          your invitation email.
        </p>
      </Card>
    );
  }

  if (!isLoaded) {
    return <div className="h-40 w-96 rounded-lg bg-slate-200 animate-pulse" />;
  }

  // Signed-out invitee: create an account, returning here (token preserved).
  if (!isSignedIn) {
    return (
      <SignUp
        routing="hash"
        signInUrl="/portal/login"
        fallbackRedirectUrl={`/portal/activate?token=${encodeURIComponent(token)}`}
      />
    );
  }

  async function handleActivate() {
    setSubmit({ status: "submitting" });
    const authToken = await getToken();
    if (!authToken) {
      router.push("/portal/login");
      return;
    }
    const result = await activateTenant(authToken, token);
    if (result.ok) {
      router.push("/portal");
      return;
    }
    setSubmit({ status: "error", message: result.message });
  }

  const isSubmitting = submit.status === "submitting";

  return (
    <Card title="Activate your tenant portal" className="w-96">
      <p className="text-sm text-slate-500 mb-4">
        You&apos;re signed in. Activate your account to access your lease,
        invoices, payments, and documents.
      </p>
      {submit.status === "error" && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-800">{submit.message}</p>
        </div>
      )}
      <Button
        onClick={() => void handleActivate()}
        disabled={isSubmitting}
      >
        {isSubmitting ? "Activating…" : "Activate portal"}
      </Button>
    </Card>
  );
}
