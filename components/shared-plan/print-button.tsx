"use client";

export function PrintButton() {
  return (
    <button
      className="text-link print-button"
      onClick={() => window.print()}
      type="button"
    >
      Print this plan
    </button>
  );
}
