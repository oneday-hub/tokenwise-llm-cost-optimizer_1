import { WorkloadLineInput } from "@/types/optimizer";
import { workloadFormSchema } from "@/lib/schemas";

const WORKLOAD_STORAGE_KEY = "tokenwise:workload:v1";
const INTAKE_DRAFT_KEY = "tokenwise:intake-draft:v1";

export function saveWorkloadToStorage(lines: WorkloadLineInput[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WORKLOAD_STORAGE_KEY, JSON.stringify({ lines, updatedAt: Date.now() }));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadWorkloadFromStorage(): WorkloadLineInput[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WORKLOAD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const validated = workloadFormSchema.safeParse({ lines: parsed?.lines });
    if (!validated.success) return null;
    return validated.data.lines;
  } catch {
    return null;
  }
}

export function clearWorkloadStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(WORKLOAD_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function saveIntakeDraft(text: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INTAKE_DRAFT_KEY, text);
  } catch {
    // Ignore
  }
}

export function loadIntakeDraft(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(INTAKE_DRAFT_KEY) ?? "";
  } catch {
    return "";
  }
}
