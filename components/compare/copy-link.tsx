"use client";

import { shareLink } from "@/components/ui/share-link";
import { showToast } from "@/components/ui/toast";

const share = () =>
  shareLink({
    copied: "Link copied. It holds the whole comparison.",
    onRefused: () =>
      showToast("Couldn’t copy. This page’s own address is the link."),
    title: document.title,
    url: `${window.location.origin}${window.location.pathname}`,
  });

export function CopyLink() {
  return (
    <button className="text-link needs-script" onClick={share} type="button">
      Share by link
    </button>
  );
}
