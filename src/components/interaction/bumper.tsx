"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
export function Bumper({
  options,
  linear = false,
  index,
  onChange,
  label,
  disableNext,
  disabled = false,
}: {
  options: string[];
  linear?: boolean;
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
      <div className="ir-choice">
        <span aria-hidden>{options[index]}</span>
        {/* Navigation follows the active card, even when a parent form resets. */}
        <select
          form=""
          aria-label={label}
          disabled={disabled}
          value={index}
          onChange={(e) => onChange(Number(e.target.value))}
        >
          {options.map((item, i) => (
            <option
              disabled={(linear && i > index + 1) || (disableNext && i > index)}
              key={item}
              value={i}
            >
              {item}
            </option>
          ))}
        </select>
      </div>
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
