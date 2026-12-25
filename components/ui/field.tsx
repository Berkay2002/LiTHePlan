"use client";

import { type ComponentProps, type ReactNode, useId } from "react";

/** One line of text with its label above it, and help or a fault below it. */
export function TextField({
  error,
  help,
  label,
  ...input
}: ComponentProps<"input"> & {
  /** What is wrong and how to put it right. Read out when it appears. */
  error?: ReactNode;
  help?: ReactNode;
  label: ReactNode;
}) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        aria-describedby={error || help ? `${id}-note` : undefined}
        aria-invalid={error ? true : undefined}
        className="field-input"
        id={id}
        {...input}
      />
      {error || help ? (
        <p
          className={error ? "field-error" : "field-help"}
          id={`${id}-note`}
          key={error ? "error" : "help"}
          role={error ? "alert" : undefined}
        >
          {error || help}
        </p>
      ) : null}
    </div>
  );
}

/** A few values side by side; pressing the chosen one takes the choice away. For more than five, use Select. */
export function Choice<Value extends number | string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: Value | null) => void;
  options: readonly { label: string; value: Value }[];
  value: Value | null;
}) {
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="choices">
        {options.map((option) => (
          <button
            aria-pressed={value === option.value}
            className="choice"
            key={option.value}
            onClick={() =>
              onChange(value === option.value ? null : option.value)
            }
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
