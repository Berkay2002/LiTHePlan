import { showToast } from "./toast";

/** Shares through the phone's own sheet, or copies. `onRefused` when the browser allows neither. */
export async function shareLink({
  copied,
  onRefused,
  title,
  url,
}: {
  copied: string;
  onRefused: () => void;
  title: string;
  url: string;
}) {
  try {
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ title, url });
    } else {
      await navigator.clipboard.writeText(url);
      showToast(copied);
    }
  } catch (error) {
    // Closing the phone's own share sheet is not a fault.
    if (!(error instanceof DOMException && error.name === "AbortError")) {
      onRefused();
    }
  }
}
