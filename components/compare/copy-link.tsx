"use client";

import { showToast } from "@/components/ui/toast";

async function share() {
  const url = `${window.location.origin}${window.location.pathname}`;
  try {
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ title: document.title, url });
    } else {
      await navigator.clipboard.writeText(url);
      showToast("Link copied. It holds the whole comparison.");
    }
  } catch (error) {
    // Closing the phone's own share sheet is not a fault.
    if (!(error instanceof DOMException && error.name === "AbortError")) {
      showToast(url);
    }
  }
}

export function CopyLink() {
  return (
    <button className="text-link needs-script" onClick={share} type="button">
      Share by link
    </button>
  );
}
