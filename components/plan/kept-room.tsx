"use client";

import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import { usePlan } from "./plan-provider";

const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

const CLOSES = { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" };

/**
 * A change of the plan can take away the words that offered it, and everything under them would jump. Their room stays
 * until the next press is done, and then closes with a slide: sooner, and what the student aims at would move away.
 */
export function KeptRoom({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { plan } = usePlan();
  const box = useRef<HTMLDivElement>(null);
  const height = useRef(0);

  useEffect(() => {
    const element = box.current;
    if (!element) {
      return;
    }
    const watcher = new ResizeObserver(() => {
      height.current = element.getBoundingClientRect().height;
    });
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);

  useBrowserLayoutEffect(() => {
    const element = box.current;
    if (!element) {
      return;
    }
    const before = height.current;
    element.style.minHeight = "";
    const close = () => {
      element.style.minHeight = "";
      const after = element.getBoundingClientRect().height;
      if (
        before - after > 1 &&
        window.matchMedia("(prefers-reduced-motion: no-preference)").matches
      ) {
        element.animate({ minHeight: [`${before}px`, `${after}px`] }, CLOSES);
      }
    };
    if (
      before - element.getBoundingClientRect().height <= 1 ||
      !window.matchMedia("(hover: hover)").matches ||
      !element.matches(":hover")
    ) {
      close();
      return;
    }
    element.style.minHeight = `${before}px`;
    // The press that made the change is still on its way up through the page.
    const timer = setTimeout(() =>
      window.addEventListener("click", close, { once: true })
    );
    return () => {
      clearTimeout(timer);
      window.removeEventListener("click", close);
    };
  }, [plan]);

  return (
    <div className={className} ref={box}>
      {children}
    </div>
  );
}
