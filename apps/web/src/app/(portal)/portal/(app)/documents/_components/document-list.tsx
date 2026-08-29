"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import {
  downloadTenantDocument,
  getTenantDocuments,
  previewTenantDocument,
} from "@/lib/tenant-api";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import type { Document } from "@/lib/types";

type PageState =
  | { status: "loading" }
  | { status: "success"; items: Document[] }
  | { status: "empty" }
  | { status: "error-forbidden" }
  | { status: "error-server" };

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentList() {
  const { isLoaded, getToken } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<PageState>({ status: "loading" });
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const token = await getToken();
      if (!token) {
        router.push("/portal/login");
        return;
      }
      const data = await getTenantDocuments(token, { page: 1, limit: 50 });
      setState(
        data.items.length === 0
          ? { status: "empty" }
          : { status: "success", items: data.items },
      );
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.status === 401) {
          router.push("/portal/login");
          return;
        }
        if (e.status === 403) {
          setState({ status: "error-forbidden" });
          return;
        }
      }
      setState({ status: "error-server" });
    }
  }, [getToken, router]);

  useEffect(() => {
    if (!isLoaded) return;
    void load();
  }, [isLoaded, load]);

  async function runAction(
    id: string,
    kind: "download" | "preview",
  ): Promise<void> {
    setBusy(`${id}:${kind}`);
    setActionError(null);
    try {
      const token = await getToken();
      if (!token) {
        router.push("/portal/login");
        return;
      }
      if (kind === "download") {
        await downloadTenantDocument(token, id);
      } else {
        await previewTenantDocument(token, id);
      }
    } catch {
      setActionError("Failed to open the document. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 rounded-lg bg-slate-200 animate-pulse" />
        ))}
      </div>
    );
  }

  if (state.status === "empty") {
    return (
      <div className="text-center py-16">
        <p className="text-base text-slate-500">No documents shared yet.</p>
        <p className="text-sm text-slate-400 mt-2">
          Documents your landlord shares will appear here.
        </p>
      </div>
    );
  }

  if (state.status === "error-forbidden") {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
        <p className="text-sm text-amber-800">
          This area is for tenant accounts.
        </p>
      </div>
    );
  }

  if (state.status === "error-server") {
    return (
      <div className="text-center py-16">
        <p className="text-base text-slate-500 mb-6">
          Failed to load documents. Please try again.
        </p>
        <button
          onClick={() => void load()}
          className="inline-flex items-center rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      {actionError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-800">{actionError}</p>
        </div>
      )}
      <div className="flex flex-col gap-3">
        {state.items.map((doc) => (
          <div
            key={doc.id}
            className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">
                  {doc.fileName}
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  {formatSize(doc.size)} · {formatDate(doc.createdAt)}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy === `${doc.id}:preview`}
                  onClick={() => void runAction(doc.id, "preview")}
                >
                  {busy === `${doc.id}:preview` ? "Opening…" : "Preview"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy === `${doc.id}:download`}
                  onClick={() => void runAction(doc.id, "download")}
                >
                  {busy === `${doc.id}:download` ? "Preparing…" : "Download"}
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
