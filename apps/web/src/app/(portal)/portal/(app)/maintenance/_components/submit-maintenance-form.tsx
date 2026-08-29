"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { submitTenantMaintenance } from "@/lib/tenant-api";
import type { MaintenancePriority } from "@/lib/types";

interface FormValues {
  title: string;
  description: string;
  priority: string;
}

type FormFieldErrors = Partial<Record<keyof FormValues, string>>;

type SubmitState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "error"; generalError: string | null };

const PRIORITY_OPTIONS: Array<{ value: MaintenancePriority; label: string }> = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
];

function validateForm(values: FormValues): FormFieldErrors {
  const errors: FormFieldErrors = {};
  if (!values.title.trim()) errors.title = "Title is required";
  else if (values.title.length > 200)
    errors.title = "Must be 200 characters or fewer";
  if (!values.priority) errors.priority = "Select a priority";
  if (values.description.length > 2000)
    errors.description = "Must be 2000 characters or fewer";
  return errors;
}

export function SubmitMaintenanceForm({
  onSubmitted,
  onCancel,
}: {
  onSubmitted: () => void;
  onCancel: () => void;
}) {
  const { getToken } = useAuth();
  const router = useRouter();
  const [values, setValues] = useState<FormValues>({
    title: "",
    description: "",
    priority: "",
  });
  const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});
  const [submit, setSubmit] = useState<SubmitState>({ status: "idle" });

  function setField(field: keyof FormValues, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errors = validateForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    const token = await getToken();
    if (!token) {
      router.push("/portal/login");
      return;
    }
    setSubmit({ status: "submitting" });
    const result = await submitTenantMaintenance(token, {
      title: values.title,
      description: values.description.trim() || undefined,
      priority: values.priority as MaintenancePriority,
    });
    if (result.ok) {
      onSubmitted();
      return;
    }
    if (result.status === 401) {
      router.push("/portal/login");
      return;
    }
    const serverFieldErrors: FormFieldErrors = {};
    for (const [field, messages] of Object.entries(result.fieldErrors)) {
      if (messages.length > 0) {
        serverFieldErrors[field as keyof FormValues] = messages[0];
      }
    }
    setFieldErrors(serverFieldErrors);
    setSubmit({ status: "error", generalError: result.generalError });
  }

  const isSubmitting = submit.status === "submitting";
  const generalError =
    submit.status === "error" ? submit.generalError : null;

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      noValidate
      className="max-w-2xl rounded-lg border border-slate-200 bg-white p-4"
    >
      {generalError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-800">{generalError}</p>
        </div>
      )}
      <div className="space-y-4">
        <Input
          id="title"
          label="Title *"
          value={values.title}
          onChange={(e) => setField("title", e.target.value)}
          error={fieldErrors.title}
          disabled={isSubmitting}
        />
        <div className="flex flex-col gap-1">
          <label
            htmlFor="description"
            className="text-sm font-medium text-slate-700"
          >
            Description
          </label>
          <textarea
            id="description"
            rows={4}
            value={values.description}
            onChange={(e) => setField("description", e.target.value)}
            disabled={isSubmitting}
            className={cn(
              "resize-none rounded-md border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:opacity-50",
              fieldErrors.description
                ? "border-red-500 focus:ring-red-500"
                : "border-slate-300",
            )}
          />
          {fieldErrors.description && (
            <p className="text-xs text-red-600">{fieldErrors.description}</p>
          )}
        </div>
        <Select
          id="priority"
          label="Priority *"
          value={values.priority}
          onChange={(v) => setField("priority", v)}
          error={fieldErrors.priority}
          disabled={isSubmitting}
          placeholder="Select a priority"
          options={PRIORITY_OPTIONS}
        />
      </div>
      <div className="mt-6 flex gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Submitting…" : "Submit request"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={isSubmitting}
          onClick={onCancel}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
