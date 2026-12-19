"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
export function Bumper({
  options,
  index,
  onChange,
  label,
  disableNext,
  disabled = false,
}: {
  options: string[];
  index: number;
  onChange: (i: number) => void;
  label: string;
  disableNext?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="ir-bumper">
      <button
        type="button"
        disabled={disabled || index === 0}
        onClick={() => onChange(index - 1)}
      >
        <ChevronLeft size={18} />
        Back
      </button>
      <select
        aria-label={label}
        disabled={disabled}
        value={index}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {options.map((item, i) => (
          <option key={item} value={i}>
            {item}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={disabled || disableNext || index === options.length - 1}
        onClick={() => onChange(index + 1)}
      >
        Next
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
