/**
 * Returns the explicitly configured Meterline booking destination.
 *
 * Booking CTAs are hidden unless a valid HTTPS URL is configured. The app
 * deliberately has no default destination so it cannot send users to an
 * unverified booking page.
 */
export function getMeterlineBookingUrl(): string | null {
  const configuredUrl = process.env.NEXT_PUBLIC_METERLINE_BOOKING_URL?.trim();
  if (!configuredUrl) return null;

  try {
    const url = new URL(configuredUrl);
    if (
      url.protocol !== "https:" ||
      !url.hostname ||
      url.username.length > 0 ||
      url.password.length > 0
    ) {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}
