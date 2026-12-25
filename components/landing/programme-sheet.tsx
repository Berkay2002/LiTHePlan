"use client";

import type { ComponentProps } from "react";
import { StartChoice } from "@/components/courses/start-choice";
import { Sheet } from "@/components/ui/sheet";

export function ProgrammeSheet({
  onClose,
  open,
  ...choice
}: ComponentProps<typeof StartChoice> & {
  onClose: () => void;
  open: boolean;
}) {
  return (
    <Sheet onClose={onClose} open={open} title="Your programme" wide>
      <StartChoice {...choice} />
    </Sheet>
  );
}
