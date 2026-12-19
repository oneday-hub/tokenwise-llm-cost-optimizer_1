import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_WORKLOAD_LINES, WORKLOAD_PRESETS } from "@/lib/presets";
import { workloadFormSchema, type WorkloadFormInput } from "@/lib/schemas";
import {
  clearWorkloadStorage,
  loadWorkloadDraftFromStorage,
  loadWorkloadFromStorage,
  saveWorkloadDraftToStorage,
  saveWorkloadToStorage,
  WORKLOAD_STORAGE_KEY,
} from "@/lib/storage";
class MemoryStorage implements Storage {
  private values = new Map<string, string>();
  get length(): number { return this.values.size; }
  clear(): void { this.values.clear(); }
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  key(index: number): string | null { return Array.from(this.values.keys())[index] ?? null; }
  removeItem(key: string): void { this.values.delete(key); }
  setItem(key: string, value: string): void { this.values.set(key, String(value)); }
}
let storage: MemoryStorage;
beforeEach(() => {
  storage = new MemoryStorage();
  vi.stubGlobal("window", { localStorage: storage, dispatchEvent: vi.fn(() => true) });
});
afterEach(() => vi.unstubAllGlobals());
describe("empty-first workload form", () => {
  it("rejects an empty form and blank required values", () => {
    expect(workloadFormSchema.safeParse({ lines: [] }).success).toBe(false);
    const blankLine = {
      ...DEFAULT_WORKLOAD_LINES[0],
      name: "",
      provider: "",
      modelId: "",
      requestsPerMonth: "",
      avgInputTokens: "",
      avgOutputTokens: "",
    };
    expect(workloadFormSchema.safeParse({ lines: [blankLine] }).success).toBe(false);
  });
  it("accepts zero output tokens but rejects an empty output field", () => {
    const line = { ...DEFAULT_WORKLOAD_LINES[0], id: "zero-output" };
    expect(workloadFormSchema.safeParse({ lines: [{ ...line, avgOutputTokens: 0 }] }).success).toBe(true);
    expect(workloadFormSchema.safeParse({ lines: [{ ...line, avgOutputTokens: "" }] }).success).toBe(false);
  });
  it("stores incomplete drafts without making them valid for results", () => {
    const draft: WorkloadFormInput["lines"][number] = {
      ...DEFAULT_WORKLOAD_LINES[0],
      name: "",
      provider: "",
      modelId: "",
      requestsPerMonth: "",
      avgInputTokens: "",
      avgOutputTokens: "",
    };
    saveWorkloadDraftToStorage([draft]);
    expect(loadWorkloadDraftFromStorage()).toEqual([draft]);
    expect(loadWorkloadFromStorage()).toBeNull();
  });
  it("preserves a custom workload across a storage reload", () => {
    const custom = DEFAULT_WORKLOAD_LINES.map((line, index) => ({
      ...line,
      id: "custom-" + index,
      requestsPerMonth: line.requestsPerMonth + 1,
    }));
    saveWorkloadToStorage(custom);
    expect(loadWorkloadFromStorage()).toEqual(custom);
  });
  it("preserves an explicitly selected preset with fresh IDs", () => {
    const selected = WORKLOAD_PRESETS[1].lines.map((line, index) => ({
      ...line,
      id: "selected-preset-" + index,
    }));
    saveWorkloadToStorage(selected);
    expect(loadWorkloadFromStorage()).toEqual(selected);
    expect(storage.getItem(WORKLOAD_STORAGE_KEY)).not.toBeNull();
  });
  it("clears only the exact untouched legacy auto-sample", () => {
    storage.setItem(WORKLOAD_STORAGE_KEY, JSON.stringify({ lines: DEFAULT_WORKLOAD_LINES, updatedAt: 1 }));
    expect(loadWorkloadDraftFromStorage()).toBeNull();
    expect(storage.getItem(WORKLOAD_STORAGE_KEY)).toBeNull();
  });
  it("preserves edited legacy sample data", () => {
    const edited = DEFAULT_WORKLOAD_LINES.map((line, index) => ({
      ...line,
      requestsPerMonth: index === 0 ? line.requestsPerMonth + 1 : line.requestsPerMonth,
    }));
    storage.setItem(WORKLOAD_STORAGE_KEY, JSON.stringify({ lines: edited, updatedAt: 1 }));
    expect(loadWorkloadFromStorage()).toEqual(edited);
    expect(storage.getItem(WORKLOAD_STORAGE_KEY)).not.toBeNull();
  });
  it("clears workload storage on reset", () => {
    saveWorkloadToStorage(DEFAULT_WORKLOAD_LINES);
    clearWorkloadStorage();
    expect(storage.getItem(WORKLOAD_STORAGE_KEY)).toBeNull();
  });
});
