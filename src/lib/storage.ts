import { DEFAULT_WORKLOAD_LINES } from "@/lib/presets";
import { workloadDraftSchema, workloadFormSchema, type WorkloadFormInput } from "@/lib/schemas";
import type { WorkloadLineInput } from "@/types/optimizer";
export const WORKLOAD_STORAGE_KEY = "tokenwise:workload:v1";
export const WORKLOAD_STORAGE_CHANGE_EVENT = "tokenwise:workload-storage-change";
const INTAKE_DRAFT_KEY = "tokenwise:intake-draft:v1";
function notifyWorkloadStorageChanged(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(WORKLOAD_STORAGE_CHANGE_EVENT));
  } catch {
    // Storage can be unavailable in private browsing or test environments.
  }
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isExactLegacyAutoSample(lines: unknown): boolean {
  if (!Array.isArray(lines) || lines.length !== DEFAULT_WORKLOAD_LINES.length) return false;
  return DEFAULT_WORKLOAD_LINES.every((expected, index) => {
    const candidate = lines[index];
    if (!isRecord(candidate)) return false;
    const expectedKeys = Object.keys(expected).sort();
    const candidateKeys = Object.keys(candidate).sort();
    if (
      expectedKeys.length !== candidateKeys.length ||
      expectedKeys.some((key, keyIndex) => key !== candidateKeys[keyIndex])
    ) {
      return false;
    }
    return expectedKeys.every(
      (key) => JSON.stringify(candidate[key]) === JSON.stringify(expected[key as keyof WorkloadLineInput])
    );
  });
}
export function saveWorkloadDraftToStorage(lines: WorkloadFormInput["lines"]): void {
  if (typeof window === "undefined") return;
  if (lines.length === 0) {
    clearWorkloadStorage();
    return;
  }
  const validated = workloadDraftSchema.safeParse({ lines });
  if (!validated.success) return;
  try {
    window.localStorage.setItem(
      WORKLOAD_STORAGE_KEY,
      JSON.stringify({ lines: validated.data.lines, updatedAt: Date.now() })
    );
    notifyWorkloadStorageChanged();
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}
export function saveWorkloadToStorage(lines: WorkloadLineInput[]): void {
  const validated = workloadFormSchema.safeParse({ lines });
  if (!validated.success) return;
  saveWorkloadDraftToStorage(validated.data.lines);
}
export function loadWorkloadDraftFromStorage(): WorkloadFormInput["lines"] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WORKLOAD_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    if (isExactLegacyAutoSample(parsed.lines)) {
      clearWorkloadStorage();
      return null;
    }
    const validated = workloadDraftSchema.safeParse({ lines: parsed.lines });
    return validated.success ? validated.data.lines : null;
  } catch {
    return null;
  }
}
export function loadWorkloadFromStorage(): WorkloadLineInput[] | null {
  const draft = loadWorkloadDraftFromStorage();
  if (!draft) return null;
  const validated = workloadFormSchema.safeParse({ lines: draft });
  return validated.success ? validated.data.lines : null;
}
export function clearWorkloadStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(WORKLOAD_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
  notifyWorkloadStorageChanged();
}
export function saveIntakeDraft(text: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INTAKE_DRAFT_KEY, text);
  } catch {
    // Ignore storage quota or private browsing errors.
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
