import type { Bike, Slot } from "../types/models";

export type TimeRange = {
  startMinutes: number;
  endMinutes: number;
};

export function parseClockTime(value: string, fallback = 9 * 60): number {
  const raw = String(value || "").trim();
  const match = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (match) {
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60) {
      return hours * 60 + minutes;
    }
  }
  return fallback;
}

function parseAmPmToken(token: string): number | null {
  const match = String(token || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (!match) return null;
  let hours = Number(match[1]) % 12;
  const minutes = Number(match[2] || 0);
  if (match[3].toUpperCase() === "PM") hours += 12;
  return hours * 60 + minutes;
}

export function parseSlotRange(label: string): TimeRange | null {
  const raw = String(label || "").trim();
  if (!raw) return null;

  const clockParts = raw.split(/\s*[–-]\s*/);
  if (clockParts.length === 2 && clockParts[0].includes(":")) {
    const startMinutes = parseClockTime(clockParts[0]);
    const endMinutes = parseClockTime(clockParts[1], startMinutes + 60);
    if (endMinutes > startMinutes) return { startMinutes, endMinutes };
  }

  const ampmParts = raw.split(/\s*-\s*/);
  if (ampmParts.length === 2) {
    const startMinutes = parseAmPmToken(ampmParts[0]);
    const endMinutes = parseAmPmToken(ampmParts[1]);
    if (startMinutes !== null && endMinutes !== null && endMinutes > startMinutes) {
      return { startMinutes, endMinutes };
    }
  }

  return null;
}

export function formatClockTime(minutes: number): string {
  const hours = Math.floor(minutes / 60) % 24;
  const mins = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function formatClockTimeLabel(minutes: number): string {
  const hours24 = Math.floor(minutes / 60) % 24;
  const mins = minutes % 60;
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  return mins ? `${hours12}:${String(mins).padStart(2, "0")} ${suffix}` : `${hours12} ${suffix}`;
}

export function formatSlotRange(range: TimeRange): string {
  return `${formatClockTime(range.startMinutes)}-${formatClockTime(range.endMinutes)}`;
}

export function formatSlotRangeLabel(range: TimeRange): string {
  return `${formatClockTimeLabel(range.startMinutes)} – ${formatClockTimeLabel(range.endMinutes)}`;
}

export function getBikeScheduleWindow(bike: Bike): TimeRange {
  const from = bike.schedule?.from || "09:00";
  const to = bike.schedule?.to || "17:00";
  const startMinutes = parseClockTime(from, 9 * 60);
  const endMinutes = Math.max(parseClockTime(to, 17 * 60), startMinutes + 60);
  return { startMinutes, endMinutes };
}

export function slotToRange(slot: Slot): TimeRange | null {
  return parseSlotRange(slot.t);
}

function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.startMinutes < b.endMinutes && b.startMinutes < a.endMinutes;
}

export function isRangeWithinWindow(range: TimeRange, window: TimeRange): boolean {
  return range.startMinutes >= window.startMinutes && range.endMinutes <= window.endMinutes;
}

export function rangeHasConflict(bike: Bike, range: TimeRange): boolean {
  const slots = bike.slots || [];
  return slots.some((slot) => {
    if (!slot.taken) return false;
    const booked = slotToRange(slot);
    return booked ? rangesOverlap(booked, range) : false;
  });
}

export function isRangeBookable(bike: Bike, range: TimeRange): boolean {
  const window = getBikeScheduleWindow(bike);
  if (!isRangeWithinWindow(range, window)) return false;
  if (range.endMinutes - range.startMinutes < 60) return false;
  return !rangeHasConflict(bike, range);
}

export function bookingHours(range: TimeRange): number {
  return Math.max(1, Math.round((range.endMinutes - range.startMinutes) / 60));
}

export function getAvailabilityLabel(bike: Bike): string {
  const window = getBikeScheduleWindow(bike);
  const open = (bike.slots || []).filter((slot) => !slot.taken).length;
  if (open === 0) return "Fully booked";
  return `${formatClockTimeLabel(window.startMinutes)} – ${formatClockTimeLabel(window.endMinutes)}`;
}

export function hasBookableAvailability(bike: Bike): boolean {
  if (bike.archived || bike.active === false || bike.avail === false) return false;
  return (bike.slots || []).some((slot) => !slot.taken);
}

export function openSlotCount(bike: Bike): number {
  return Array.isArray(bike.slots) ? bike.slots.filter((slot) => !slot.taken).length : 0;
}

export function getDefaultBookingRange(bike: Bike): TimeRange {
  const window = getBikeScheduleWindow(bike);
  const firstOpen = (bike.slots || []).find((slot) => !slot.taken);
  const booked = firstOpen ? slotToRange(firstOpen) : null;
  if (booked) {
    return {
      startMinutes: booked.startMinutes,
      endMinutes: Math.min(booked.endMinutes, booked.startMinutes + 60),
    };
  }
  return {
    startMinutes: window.startMinutes,
    endMinutes: Math.min(window.startMinutes + 60, window.endMinutes),
  };
}
