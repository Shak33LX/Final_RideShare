import type { Bike } from "../../types/models";
import { cn } from "../../utils/format";
import {
  formatClockTime,
  formatSlotRangeLabel,
  getBikeScheduleWindow,
  isRangeBookable,
  parseClockTime,
  type TimeRange,
} from "../../utils/schedule";

type TimeRangePickerProps = {
  bike: Bike;
  range: TimeRange;
  onChange: (range: TimeRange) => void;
};

export function TimeRangePicker({ bike, range, onChange }: TimeRangePickerProps) {
  const window = getBikeScheduleWindow(bike);
  const valid = isRangeBookable(bike, range);
  const minStep = 60;

  function updateStart(value: string) {
    const startMinutes = parseClockTime(value, window.startMinutes);
    const endMinutes = Math.max(range.endMinutes, startMinutes + minStep);
    onChange({
      startMinutes: Math.max(window.startMinutes, Math.min(startMinutes, window.endMinutes - minStep)),
      endMinutes: Math.min(window.endMinutes, endMinutes),
    });
  }

  function updateEnd(value: string) {
    const endMinutes = parseClockTime(value, range.endMinutes);
    onChange({
      startMinutes: range.startMinutes,
      endMinutes: Math.min(window.endMinutes, Math.max(endMinutes, range.startMinutes + minStep)),
    });
  }

  return (
    <div className="time-range-picker">
      <p className="time-range-hint">
        Owner availability: <strong>{formatSlotRangeLabel(window)}</strong>
      </p>
      <div className="time-range-inputs">
        <label>
          From
          <input
            type="time"
            value={formatClockTime(range.startMinutes)}
            min={formatClockTime(window.startMinutes)}
            max={formatClockTime(window.endMinutes - minStep)}
            onChange={(event) => updateStart(event.target.value)}
          />
        </label>
        <label>
          Until
          <input
            type="time"
            value={formatClockTime(range.endMinutes)}
            min={formatClockTime(range.startMinutes + minStep)}
            max={formatClockTime(window.endMinutes)}
            onChange={(event) => updateEnd(event.target.value)}
          />
        </label>
      </div>
      <p className={cn("time-range-status", valid ? "ok" : "error")}>
        {valid
          ? `Selected: ${formatSlotRangeLabel(range)}`
          : "Choose a time within owner hours with no overlap with existing bookings (minimum 1 hour)."}
      </p>
    </div>
  );
}

