"use client";

import { Select as Base } from "@base-ui/react/select";
import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react";

/** One value from a list, or none: `any` is the first row, and takes the choice away. */
export function Select<Value extends number | string>({
  any,
  below = false,
  className = "",
  label,
  onChange,
  options,
  placeholder = any,
  value,
}: {
  any: string;
  /** Always opens downwards, shorter if it must, so that it never covers the plan above it. */
  below?: boolean;
  className?: string;
  label: string;
  onChange: (value: Value | null) => void;
  options: readonly { label: string; value: Value }[];
  /** Shown in the closed field while nothing is chosen. */
  placeholder?: string;
  value: Value | null;
}) {
  const chosen = options.find((option) => option.value === value);
  return (
    <div className={`field ${className}`}>
      <Base.Root modal={false} onValueChange={onChange} value={value}>
        <Base.Label className="field-label">{label}</Base.Label>
        <Base.Trigger className="select">
          <span className="select-value">{chosen?.label ?? placeholder}</span>
          <CaretDownIcon aria-hidden="true" size={18} weight="bold" />
        </Base.Trigger>
        <Base.Portal>
          <Base.Positioner
            align="start"
            alignItemWithTrigger={false}
            className="select-positioner"
            collisionAvoidance={below ? { side: "none" } : undefined}
            sideOffset={4}
          >
            <Base.Popup className="select-popup">
              <Base.List className="select-list">
                {[{ label: any, value: null }, ...options].map((option) => (
                  <Base.Item
                    className="select-item"
                    key={option.value}
                    label={option.label}
                    value={option.value}
                  >
                    <Base.ItemText>{option.label}</Base.ItemText>
                    <Base.ItemIndicator>
                      <CheckIcon aria-hidden="true" size={18} weight="bold" />
                    </Base.ItemIndicator>
                  </Base.Item>
                ))}
              </Base.List>
            </Base.Popup>
          </Base.Positioner>
        </Base.Portal>
      </Base.Root>
    </div>
  );
}
