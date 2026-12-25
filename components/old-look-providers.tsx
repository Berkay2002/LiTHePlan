"use client";

import type { ReactNode } from "react";
import { ProfileProvider } from "@/components/profile/ProfileContext";
import { CommandPaletteProvider } from "@/components/shared/CommandPaletteContext";
import { GlobalCommandPalette } from "@/components/shared/GlobalCommandPalette";
import { TooltipProvider } from "@/components/ui/tooltip";
import { accountsEnabled } from "@/lib/accounts";

/** What the pages that aren't redesigned yet still need. The new pages load none of it. */
export function OldLookProviders({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <CommandPaletteProvider>
        {accountsEnabled ? (
          <ProfileProvider>
            {children}
            <GlobalCommandPalette />
          </ProfileProvider>
        ) : (
          children
        )}
      </CommandPaletteProvider>
    </TooltipProvider>
  );
}
