import "@/lib/sheet-history";

// Safari's engine (27.2) crashes when a page with container queries is left or opened while another transition runs:
// walk quickly through a few courses and back to the list. The flight is only an ornament, so there pages change at once.
if (navigator.vendor.startsWith("Apple")) {
  Reflect.deleteProperty(Document.prototype, "startViewTransition");
}
