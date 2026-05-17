import type { Bike } from "../../types/models";
import { cn, formatCurrency } from "../../utils/format";
import { StatusBadge } from "./StatusBadge";
import { BikeThumb } from "./BikeCard";

type ListingRowProps = {
  bike: Bike;
  selected: boolean;
  onSelect: () => void;
  onToggle: () => void;
  onRemove: () => void;
};

export function ListingRow({ bike, selected, onSelect, onToggle, onRemove }: ListingRowProps) {
  const status = bike.active === false ? "paused" : "live";

  return (
    <article className={cn("listing-row", selected && "selected")} onClick={onSelect} onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelect();
      }
    }} role="button" tabIndex={0}>
      <BikeThumb bike={bike} />
      <div className="listing-row-body">
        <div className="listing-row-head">
          <h3>{bike.name}</h3>
          <StatusBadge status={status} />
        </div>
        <p className="listing-row-meta">
          {bike.bikeType} · {formatCurrency(bike.price || 0)}/hr
        </p>
        <p className="listing-row-sub">
          {bike.schedule?.from || "09:00"} – {bike.schedule?.to || "17:00"} · {bike.locationLabel || "Pickup location"}
        </p>
      </div>
      <div className="listing-row-actions">
        <button
          type="button"
          className="ghost-btn small"
          onClick={(event) => {
            event.stopPropagation();
            onToggle();
          }}
        >
          {bike.active === false ? "Activate" : "Pause"}
        </button>
        <button
          type="button"
          className="ghost-btn small danger"
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
        >
          Remove
        </button>
      </div>
    </article>
  );
}
