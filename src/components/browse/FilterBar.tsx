import { useState } from "react";
import { cn } from "../../utils/format";

const filters = [
  { id: "available" as const, label: "All available" },
  { id: "top" as const, label: "Top rated" },
];

type FilterId = (typeof filters)[number]["id"];

type FilterBarProps = {
  filter: FilterId;
  onFilter: (filter: FilterId) => void;
  resultCount: number;
  loading?: boolean;
};

export function FilterBar({ filter, onFilter, resultCount, loading }: FilterBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="filter-bar">
      <div className="filter-bar-head">
        <p className="filter-bar-summary">
          {loading ? "Finding bikes near you…" : `${resultCount} bike${resultCount === 1 ? "" : "s"} available`}
        </p>
        <button
          type="button"
          className="filter-toggle"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((open) => !open)}
        >
          Filters
        </button>
      </div>
      <div className={cn("filter-row", mobileOpen && "is-open")} role="group" aria-label="Bike filters">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cn("chip", filter === item.id && "active")}
            onClick={() => {
              onFilter(item.id);
              setMobileOpen(false);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
