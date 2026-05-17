import type { Booking } from "../../types/models";
import { formatCurrency, telLink, toDateObject } from "../../utils/format";
import { StatusBadge } from "./StatusBadge";

type BookingCardProps = {
  booking: Booking;
};

export function BookingCard({ booking }: BookingCardProps) {
  const status = booking.status || booking.paymentStatus || "pending";
  const bookedAt = toDateObject(booking.createdAt)?.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const dial = telLink(booking.ownerPhone);
  const price = booking.total ?? booking.price;

  return (
    <article className="booking-card-pro">
      <div className="booking-card-pro-icon" aria-hidden="true" />
      <div className="booking-card-pro-body">
        <div className="booking-card-pro-head">
          <h3>{booking.bikeName || "Bike booking"}</h3>
          <StatusBadge status={status} />
        </div>
        <p className="booking-card-pro-meta">
          <span>{booking.slot || "Slot pending"}</span>
          <span className="meta-dot" aria-hidden="true" />
          <span>{booking.owner || "Owner"}</span>
        </p>
        {bookedAt ? <time className="booking-card-pro-time">{bookedAt}</time> : null}
        {price != null && Number(price) > 0 ? (
          <p className="booking-card-pro-price">{formatCurrency(Number(price))}</p>
        ) : null}
      </div>
      {dial ? (
        <div className="booking-card-pro-actions">
          <a className="ghost-btn small" href={dial}>
            Call owner
          </a>
        </div>
      ) : null}
    </article>
  );
}
