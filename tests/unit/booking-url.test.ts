import { afterEach, describe, expect, it, vi } from "vitest";
import { getMeterlineBookingUrl } from "@/lib/booking-url";

describe("getMeterlineBookingUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns null when no booking URL is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_METERLINE_BOOKING_URL", "");
    expect(getMeterlineBookingUrl()).toBeNull();
  });

  it("returns a configured HTTPS booking URL", () => {
    vi.stubEnv(
      "NEXT_PUBLIC_METERLINE_BOOKING_URL",
      "https://booking.example.com/meterline"
    );
    expect(getMeterlineBookingUrl()).toBe("https://booking.example.com/meterline");
  });

  it("trims whitespace around a configured URL", () => {
    vi.stubEnv(
      "NEXT_PUBLIC_METERLINE_BOOKING_URL",
      "  https://booking.example.com/cost-review  "
    );
    expect(getMeterlineBookingUrl()).toBe("https://booking.example.com/cost-review");
  });

  it("rejects insecure HTTP destinations", () => {
    vi.stubEnv(
      "NEXT_PUBLIC_METERLINE_BOOKING_URL",
      "http://booking.example.com/cost-review"
    );
    expect(getMeterlineBookingUrl()).toBeNull();
  });

  it("rejects malformed URLs", () => {
    vi.stubEnv("NEXT_PUBLIC_METERLINE_BOOKING_URL", "not-a-url");
    expect(getMeterlineBookingUrl()).toBeNull();
  });

  it("rejects URLs containing embedded credentials", () => {
    vi.stubEnv(
      "NEXT_PUBLIC_METERLINE_BOOKING_URL",
      "https://user:password@booking.example.com/cost-review"
    );
    expect(getMeterlineBookingUrl()).toBeNull();
  });
});
