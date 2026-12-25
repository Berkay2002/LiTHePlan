"use client";

import { Drawer } from "@base-ui/react/drawer";
import { XIcon } from "@phosphor-icons/react";
import { cloneElement, type ReactElement, type ReactNode, useRef } from "react";
import { useBack } from "./use-back";

interface SheetProps {
  children: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  open: boolean;
  /** Where the focus goes afterwards, for a sheet that is open from its first moment and never saw what opened it. */
  returnTo?: Element | null;
  title: ReactNode;
  /** For something that needs two columns on a computer. */
  wide?: boolean;
}

/** Keeps the last sheet on the page while it closes, when its own content is already gone. */
export function useLeavingSheet(sheet: ReactElement<SheetProps> | null) {
  const last = useRef(sheet);
  if (sheet) {
    last.current = sheet;
  }
  return sheet ?? (last.current && cloneElement(last.current, { open: false }));
}

/** From the bottom on a phone, in the middle on a computer. */
export function Sheet({
  children,
  description,
  footer,
  onClose,
  open,
  returnTo,
  title,
  wide,
}: SheetProps) {
  useBack(open, onClose);
  return (
    <Drawer.Root onOpenChange={(next) => !next && onClose()} open={open}>
      <Drawer.Portal>
        <Drawer.Backdrop className="sheet-backdrop" />
        <Drawer.Viewport className="sheet-viewport">
          <Drawer.Popup
            className={wide ? "sheet sheet-wide" : "sheet"}
            finalFocus={
              returnTo instanceof HTMLElement ? () => returnTo : undefined
            }
          >
            <div className="sheet-head">
              <div>
                <Drawer.Title className="sheet-title">{title}</Drawer.Title>
                {description ? (
                  <Drawer.Description className="sheet-description">
                    {description}
                  </Drawer.Description>
                ) : null}
              </div>
              <Drawer.Close aria-label="Close" className="icon-button">
                <XIcon size={22} weight="bold" />
              </Drawer.Close>
            </div>
            <Drawer.Content
              className="sheet-body"
              // A long one has to be scrolled by keyboard too, also when nothing in it can be pressed
              tabIndex={wide ? 0 : undefined}
            >
              {children}
            </Drawer.Content>
            {footer ? <div className="sheet-foot">{footer}</div> : null}
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
