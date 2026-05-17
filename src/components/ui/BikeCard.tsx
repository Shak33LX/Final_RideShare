import type { Bike } from "../../types/models";
import { cn, formatCurrency, getBikeAverageRating, getBikeLocationLabel } from "../../utils/format";
import { getAvailabilityLabel } from "../../utils/schedule";

export function BikeThumb({ bike, large }: { bike: Bike; large?: boolean }) {
  if (bike.imageUrl) {
    return <img className={cn("bike-thumb", large && "bike-thumb-lg")} src={bike.imageUrl} alt={bike.name} loading="lazy" />;
  }
  return <span className={cn("bike-thumb placeholder", large && "bike-thumb-lg")} aria-hidden="true">RS</span>;
}

type BikeCardProps = {
  bike: Bike;
  distance: string;
  selected?: boolean;
  staticPreview?: boolean;
  onSelect: () => void;
};

export function BikeCard({ bike, distance, selected, staticPreview, onSelect }: BikeCardProps) {
  const rating = getBikeAverageRating(bike);
  const availability = getAvailabilityLabel(bike);
  const location = getBikeLocationLabel(bike);

  const content = (
    <>
      <div className="bike-card-media">
        <BikeThumb bike={bike} />
        <span className="bike-card-badge">{availability}</span>
      </div>
      <div className="bike-card-body">
        <div className="bike-card-details">
          <h3 className="bike-card-title">{bike.name}</h3>
          <p className="bike-card-owner">
            <span className="bike-card-label">Owner</span>
            <span>{bike.owner || "Verified host"}</span>
          </p>
          <p className="bike-card-meta">
            <span>{distance}</span>
            {location ? (
              <>
                <span className="bike-card-dot" aria-hidden="true" />
                <span>{location}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="bike-card-foot">
          <div className="bike-card-price">
            <strong>{formatCurrency(bike.price || 0)}</strong>
            <span>/ hour</span>
          </div>
          <span className="bike-card-rating">{rating ? `${rating} ★` : "New listing"}</span>
        </div>
        {!staticPreview && <span className="bike-card-cta">View & book</span>}
      </div>
    </>
  );

  if (staticPreview) {
    return <article className="bike-card static">{content}</article>;
  }

  return (
    <button type="button" className={cn("bike-card", selected && "selected")} onClick={onSelect} aria-label={`Book ${bike.name}`}>
      {content}
    </button>
  );
}
