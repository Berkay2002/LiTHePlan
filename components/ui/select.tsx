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
  /** Options with the same `group` stand together under that heading. */
  options: readonly { group?: string; label: string; value: Value }[];
  /** Shown in the closed field while nothing is chosen. */
  placeholder?: string;
  value: Value | null;
}) {
  const groups = [...new Set(options.map(({ group }) => group))];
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
                <Item label={any} value={null} />
                {groups.map((group) => (
                  <Base.Group key={group ?? ""}>
                    {group ? (
                      <Base.GroupLabel className="select-group">
                        {group}
                      </Base.GroupLabel>
                    ) : null}
                    {options
                      .filter((option) => option.group === group)
                      .map((option) => (
                        <Item key={option.value} {...option} />
                      ))}
                  </Base.Group>
                ))}
              </Base.List>
            </Base.Popup>
          </Base.Positioner>
        </Base.Portal>
      </Base.Root>
    </div>
  );
}

function Item({
  label,
  value,
}: {
  label: string;
  value: number | string | null;
}) {
  return (
    <Base.Item className="select-item" label={label} value={value}>
      <Base.ItemText>{label}</Base.ItemText>
      <Base.ItemIndicator>
        <CheckIcon aria-hidden="true" size={18} weight="bold" />
      </Base.ItemIndicator>
    </Base.Item>
  );
}
