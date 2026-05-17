import type { Bike, Booking, Review, UserProfileDoc } from "../types/models";

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function toDateObject(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === "object" && value && "toDate" in value && typeof (value as { toDate: () => Date }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate();
  }
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function compareByCreatedDesc<T extends { createdAt?: unknown }>(a: T, b: T): number {
  return (toDateObject(b.createdAt)?.getTime() ?? 0) - (toDateObject(a.createdAt)?.getTime() ?? 0);
}

export function formatCurrency(amount = 0): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

export function formatDistance(distanceKm: number | null | undefined): string {
  if (distanceKm === null || distanceKm === undefined || !Number.isFinite(distanceKm)) {
    return "Nearby";
  }
  if (distanceKm < 1) return `${Math.max(50, Math.round(distanceKm * 1000))} m`;
  return `${distanceKm.toFixed(1)} km`;
}

export function haversineKm(a?: { lat?: number; lng?: number } | null, b?: { lat?: number; lng?: number } | null): number | null {
  if (!a?.lat || !a?.lng || !b?.lat || !b?.lng) return null;
  const toRad = (value: number) => (value * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export { getAvailabilityLabel, hasBookableAvailability, openSlotCount } from "./schedule";

export function getBikeAverageRating(bike: Bike): number | null {
  return Number.isFinite(Number(bike.rating)) && Number(bike.rating) > 0 ? Number(bike.rating) : null;
}

export function getBikeReviewCount(bike: Bike): number {
  return Math.max(0, Number(bike.reviewCount || 0));
}

export function getBikeLocationLabel(bike: Bike, ownerProfile?: Partial<UserProfileDoc> | null): string {
  return (
    bike.locationLabel ||
    bike.ownerCity ||
    ownerProfile?.location?.label ||
    ownerProfile?.city ||
    "Owner pickup location"
  );
}

export function buildFullName(profile: Partial<UserProfileDoc> | null | undefined, user?: { displayName?: string | null; email?: string | null } | null): string {
  return (
    profile?.fullName ||
    profile?.displayName ||
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "RideShare user"
  );
}

export function initialsFromName(name: string): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "RS"
  );
}

export function getBookingState(booking: Booking): "active" | "upcoming" | "past" {
  if (booking.paymentStatus !== "captured") return "upcoming";
  if (booking.status === "active") return "active";
  return "past";
}

export function getDamageEstimate(severity: "minor" | "moderate" | "severe") {
  if (severity === "moderate") return { label: "Moderate body repair", repair: 1400, service: 250 };
  if (severity === "severe") return { label: "Accident & part replacement", repair: 4200, service: 500 };
  return { label: "Minor scratch / dent repair", repair: 525, service: 75 };
}

export function toUserFacingErrorMessage(error: unknown, fallback = "Something went wrong.") {
  const raw = String((error as { message?: string })?.message || error || "").trim();
  if (!raw) return fallback;
  if (/UNAUTHENTICATED|Expected OAuth 2 access token|invalid authentication credential/i.test(raw)) {
    return "The RideShare server is not authenticated with Firebase yet. Update the EC2 Firebase admin credentials and restart the API.";
  }
  if (/Failed to fetch|NetworkError|Load failed|network request/i.test(raw)) {
    return "RideShare could not reach the backend. Check the EC2 API URL, CORS settings, and your connection.";
  }
  return raw;
}

export function formatReviewSnippet(review?: Review | null): string {
  if (!review) return "Be the first renter to leave a review for this bike.";
  return `"${review.text || "Good ride."}" — ${review.renterName || "Renter"}, ${review.date || "recently"}`;
}

export function telLink(phone?: string): string | null {
  const cleaned = String(phone || "").replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : null;
}
