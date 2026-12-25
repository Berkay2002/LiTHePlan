"use client";

import { Select as Base } from "@base-ui/react/select";
import { CaretDownIcon, CheckIcon, XIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { useMedia } from "@/components/plan/use-wide";
import { useBack } from "./use-back";

/** Two and a half rows. */
const ENOUGH = 130;

/**
 * One value from a list, or none: `any` is the first row, and takes the choice away. On a phone the list is a sheet from
 * the bottom. On a computer it hangs under its field, but one long enough to have groups is a sheet there too: it would
 * cover half the page.
 */
export function Select<Value extends number | string>({
  any,
  className = "",
  label,
  onChange,
  options,
  placeholder = any,
  value,
}: {
  any: string;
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
  const [isOpen, setIsOpen] = useState(false);
  const field = useRef<HTMLButtonElement>(null);
  /** With some room below it the list hangs there, shorter if it must, so that it doesn't cover the plan above it. */
  const [hangs, setHangs] = useState(true);
  /** Its rows can be wider than the field: then it grows towards the middle of the page, never out in the margin. */
  const [align, setAlign] = useState<"end" | "start">("start");
  const isPhone = useMedia("(max-width: 47.99rem)");
  const isSheet = isPhone || groups.length > 1;
  useBack(isOpen && isSheet, () => setIsOpen(false));
  return (
    <div className={`field ${className}`}>
      <Base.Root
        modal={isSheet}
        onOpenChange={(next) => {
          const place = field.current?.getBoundingClientRect();
          if (place) {
            setHangs(window.innerHeight - place.bottom > ENOUGH);
            setAlign(place.left > window.innerWidth / 2 ? "end" : "start");
          }
          setIsOpen(next);
        }}
        onValueChange={onChange}
        open={isOpen}
        value={value}
      >
        <Base.Label className="field-label">{label}</Base.Label>
        <Base.Trigger className="select" ref={field}>
          <span className="select-value">{chosen?.label ?? placeholder}</span>
          <CaretDownIcon aria-hidden="true" size={18} weight="bold" />
        </Base.Trigger>
        <Base.Portal>
          {isSheet ? (
            <Base.Backdrop className="sheet-backdrop select-backdrop" />
          ) : null}
          <Base.Positioner
            align={align}
            alignItemWithTrigger={false}
            className={`select-positioner ${isSheet ? "sheet-viewport" : ""}`}
            collisionAvoidance={hangs ? { side: "none" } : undefined}
            sideOffset={4}
          >
            <Base.Popup className={isSheet ? "sheet" : "select-popup"}>
              {isSheet ? (
                <div className="sheet-head">
                  <span className="sheet-title">{label}</span>
                  <button
                    aria-label="Close"
                    className="icon-button"
                    onClick={() => setIsOpen(false)}
                    type="button"
                  >
                    <XIcon size={22} weight="bold" />
                  </button>
                </div>
              ) : null}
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
