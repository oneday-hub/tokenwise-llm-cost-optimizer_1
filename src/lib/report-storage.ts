export type ReportStorageMode = "supabase" | "local-demo";

export interface ReportStorageEnvironment {
  NODE_ENV?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

/** A storage/configuration failure, distinct from a report that does not exist. */
export class ReportStorageUnavailableError extends Error {
  readonly code = "REPORT_STORAGE_UNAVAILABLE";

  constructor(message = "Report storage is temporarily unavailable.", options?: ErrorOptions) {
    super(message, options);
    this.name = "ReportStorageUnavailableError";
  }
}

/**
 * Select the report backend without silently falling back in production.
 * Local JSON storage is deliberately limited to development and automated tests.
 */
export function getReportStorageMode(
  env: ReportStorageEnvironment = process.env
): ReportStorageMode {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (url && serviceRoleKey) return "supabase";

  if (url || serviceRoleKey) {
    throw new ReportStorageUnavailableError(
      "Supabase report storage is only partially configured. Set both the project URL and service-role key."
    );
  }

  if (env.NODE_ENV === "development" || env.NODE_ENV === "test") {
    return "local-demo";
  }

  throw new ReportStorageUnavailableError(
    "Supabase report storage must be configured before reports can be saved or opened in production."
  );
}
