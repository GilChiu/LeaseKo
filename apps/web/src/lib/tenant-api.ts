import { apiFetch } from "./api";
import { API_URL } from "./env";
import type {
  InvoiceStatus,
  Lease,
  MaintenancePriority,
  MaintenanceRequest,
  PagedDocuments,
  PagedInvoices,
  PagedPayments,
  TenantDashboard,
  TenantPortalContext,
} from "./types";

/** Resolve the current renter's portal context (used to confirm portal access). */
export async function getTenantMe(token: string): Promise<TenantPortalContext> {
  return apiFetch<TenantPortalContext>("/tenant/me", { token });
}

export type ActivateResult =
  | { ok: true }
  | { ok: false; status: number; message: string };

/** Bind the signed-in Clerk identity to an invitation token. */
export async function activateTenant(
  token: string,
  inviteToken: string,
): Promise<ActivateResult> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1/tenant/activate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ token: inviteToken }),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error — please check your connection.",
    };
  }

  if (response.ok) return { ok: true };

  let message = "Activation failed.";
  if (response.status === 400) {
    message = "This invitation is invalid or has expired.";
  } else if (response.status === 409) {
    message = "This account is already linked to a tenant portal.";
  } else {
    try {
      const body = (await response.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch {
      // keep default
    }
  }
  return { ok: false, status: response.status, message };
}

export async function getTenantDashboard(
  token: string,
): Promise<TenantDashboard> {
  return apiFetch<TenantDashboard>("/tenant/dashboard", { token });
}

export async function getTenantLease(token: string): Promise<Lease> {
  return apiFetch<Lease>("/tenant/lease", { token });
}

export async function getTenantInvoices(
  token: string,
  options: { page?: number; limit?: number; status?: InvoiceStatus } = {},
): Promise<PagedInvoices> {
  const { page = 1, limit = 50, status } = options;
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (status) params.set("status", status);
  return apiFetch<PagedInvoices>(`/tenant/invoices?${params.toString()}`, {
    token,
  });
}

export async function getTenantPayments(
  token: string,
  options: { page?: number; limit?: number } = {},
): Promise<PagedPayments> {
  const { page = 1, limit = 50 } = options;
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  return apiFetch<PagedPayments>(`/tenant/payments?${params.toString()}`, {
    token,
  });
}

export async function getTenantDocuments(
  token: string,
  options: { page?: number; limit?: number } = {},
): Promise<PagedDocuments> {
  const { page = 1, limit = 50 } = options;
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  return apiFetch<PagedDocuments>(`/tenant/documents?${params.toString()}`, {
    token,
  });
}

export interface SubmitMaintenanceRequest {
  title: string;
  description?: string;
  priority: MaintenancePriority;
}

export type SubmitMaintenanceResult =
  | { ok: true; request: MaintenanceRequest }
  | {
      ok: false;
      fieldErrors: Record<string, string[]>;
      generalError: string | null;
      status: number;
    };

interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: { fields?: Array<{ field: string; messages: string[] }> };
  };
}

const MAINTENANCE_FORM_FIELDS = new Set(["title", "description", "priority"]);

export async function submitTenantMaintenance(
  token: string,
  data: SubmitMaintenanceRequest,
): Promise<SubmitMaintenanceResult> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1/tenant/maintenance`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });
  } catch {
    return {
      ok: false,
      fieldErrors: {},
      generalError:
        "Network error — please check your connection and try again.",
      status: 0,
    };
  }

  if (response.ok) {
    const request = (await response.json()) as MaintenanceRequest;
    return { ok: true, request };
  }

  let body: ApiErrorBody | null = null;
  try {
    body = (await response.json()) as ApiErrorBody;
  } catch {
    return {
      ok: false,
      fieldErrors: {},
      generalError: response.statusText || "An unexpected error occurred.",
      status: response.status,
    };
  }

  const errorMessage = body?.error?.message ?? "An unexpected error occurred.";

  // 403 = no active lease → nothing to file a request against
  if (response.status === 403) {
    return {
      ok: false,
      fieldErrors: {},
      generalError:
        "You need an active lease before you can submit a maintenance request.",
      status: response.status,
    };
  }

  const serverFields = body?.error?.details?.fields ?? [];
  const fieldErrors: Record<string, string[]> = {};
  const unknownMessages: string[] = [];
  for (const { field, messages } of serverFields) {
    if (field === "_" || !MAINTENANCE_FORM_FIELDS.has(field)) {
      unknownMessages.push(...messages);
    } else {
      fieldErrors[field] = messages;
    }
  }

  let generalError: string | null = null;
  if (serverFields.length === 0) {
    generalError = errorMessage;
  } else if (unknownMessages.length > 0) {
    generalError = unknownMessages.join(" ");
  }

  return { ok: false, fieldErrors, generalError, status: response.status };
}

/** Fetch a document as a blob (authenticated) and return an object URL + name. */
async function fetchDocumentBlob(
  token: string,
  id: string,
): Promise<{ url: string; filename: string }> {
  const response = await fetch(
    `${API_URL}/api/v1/tenant/documents/${id}/download`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!response.ok) {
    throw new Error(`Failed to load document (${response.status})`);
  }
  const blob = await response.blob();
  const filename = extractFilename(
    response.headers.get("content-disposition"),
    "document",
  );
  return { url: URL.createObjectURL(blob), filename };
}

/** Download a document to disk via an anchor click. */
export async function downloadTenantDocument(
  token: string,
  id: string,
): Promise<void> {
  const { url, filename } = await fetchDocumentBlob(token, id);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/**
 * Preview a document in a new tab. The download endpoint requires an auth
 * header, so we fetch the blob and open its object URL (works for PDF/images).
 */
export async function previewTenantDocument(
  token: string,
  id: string,
): Promise<void> {
  const { url } = await fetchDocumentBlob(token, id);
  window.open(url, "_blank", "noopener,noreferrer");
  // Revoke a bit later so the new tab has time to load the blob.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function extractFilename(disposition: string | null, fallback: string): string {
  if (!disposition) return fallback;
  const match = /filename="?([^"]+)"?/.exec(disposition);
  return match?.[1] ?? fallback;
}
