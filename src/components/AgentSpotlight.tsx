import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { HeadCircuitIcon } from "@phosphor-icons/react";
import { onSpotlight, requestSpotlight, type SpotlightRequest } from "../lib/spotlight";

gsap.registerPlugin(ScrollToPlugin);

interface ActiveSpotlight {
  request: SpotlightRequest;
  rect: DOMRect;
}

const DEFAULT_DURATION = 4600;
const SCROLL_SETTLE_MS = 750;

const sameRect = (a: DOMRect, b: DOMRect) =>
  Math.abs(a.top - b.top) < 0.5 &&
  Math.abs(a.left - b.left) < 0.5 &&
  Math.abs(a.width - b.width) < 0.5 &&
  Math.abs(a.height - b.height) < 0.5;

/**
 * Frames whatever the agent points at: the target stays crisp inside a pulsing
 * ring while the rest of the page dims, and a chip names what is being shown.
 */
const AgentSpotlight = () => {
  const [active, setActive] = useState<ActiveSpotlight | null>(null);
  const elementRef = useRef<HTMLElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const settleRef = useRef<number | null>(null);
  const requestIdRef = useRef(0);

  const clear = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (settleRef.current) window.clearTimeout(settleRef.current);
    timerRef.current = null;
    settleRef.current = null;
    elementRef.current = null;
    setActive(null);
  }, []);

  useEffect(() => {
    const handle = (request: SpotlightRequest) => {
      const element =
        document.getElementById(request.elementId) ??
        (request.sectionId ? document.getElementById(request.sectionId) : null);

      if (!element) {
        if (import.meta.env.DEV) {
          console.warn(`[spotlight] no element for "${request.elementId}"`);
        }
        return;
      }

      clear();
      const requestId = ++requestIdRef.current;
      elementRef.current = element;

      // Center the target in the viewport: ScrollToPlugin aligns the element's
      // top with the scroll top, so pull it up by half the remaining space.
      const centerOffset = () =>
        Math.round(window.innerHeight / 2 - element.getBoundingClientRect().height / 2);

      gsap.to(window, {
        scrollTo: { y: element, offsetY: centerOffset() },
        duration: 0.9,
        ease: "power2.out",
      });

      // Nested scrollers (the projects grid) need their own nudge.
      window.setTimeout(() => {
        gsap.to(window, {
          scrollTo: { y: element, offsetY: centerOffset() },
          duration: 0.4,
          ease: "power2.out",
        });
      }, SCROLL_SETTLE_MS - 150);

      settleRef.current = window.setTimeout(() => {
        if (requestId !== requestIdRef.current) return;
        setActive({ request, rect: element.getBoundingClientRect() });
        timerRef.current = window.setTimeout(
          clear,
          request.duration ?? DEFAULT_DURATION
        );
      }, SCROLL_SETTLE_MS);
    };

    return onSpotlight(handle);
  }, [clear]);

  const isActive = active !== null;

  // Follow the target while it is highlighted: smooth scrolling keeps moving it.
  useEffect(() => {
    if (!isActive) return;
    let frame = 0;
    const tick = () => {
      const element = elementRef.current;
      if (element) {
        const rect = element.getBoundingClientRect();
        setActive((prev) =>
          prev && !sameRect(prev.rect, rect) ? { ...prev, rect } : prev
        );
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isActive]);

  useEffect(() => {
    if (!isActive) return;
    const dismiss = (event: Event) => {
      if (
        event.type === "keydown" &&
        (event as KeyboardEvent).key !== "Escape"
      ) {
        return;
      }
      clear();
    };
    window.addEventListener("keydown", dismiss);
    window.addEventListener("pointerdown", dismiss);
    return () => {
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("pointerdown", dismiss);
    };
  }, [clear, isActive]);

  useEffect(() => clear, [clear]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as Record<string, unknown>).__spotlight = requestSpotlight;
    return () => {
      delete (window as unknown as Record<string, unknown>).__spotlight;
    };
  }, []);

  if (!active) return null;

  const { rect, request } = active;
  const chipBelow = rect.top < 56;
  const label = request.label?.trim();

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed z-40"
        style={{
          top: rect.top - 8,
          left: rect.left - 8,
          width: rect.width + 16,
          height: rect.height + 16,
        }}
      >
        <div className="absolute inset-0 rounded-box border-2 border-primary agent-scrim" />
        <div className="absolute -inset-1 rounded-box border-2 border-primary/50 animate-agent-ring" />
        <div className="absolute inset-0 overflow-hidden rounded-box">
          <div className="absolute inset-y-0 left-0 w-1/4 bg-primary/10 animate-agent-sweep" />
        </div>
        <div
          className={`absolute left-0 flex items-center gap-2 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-content shadow-lg animate-agent-chip ${
            chipBelow ? "top-full mt-2" : "bottom-full mb-2"
          }`}
        >
          <HeadCircuitIcon size={14} weight="fill" />
          <span className="whitespace-nowrap">
            {request.action ?? "Showing"}
            {label ? ` · ${label}` : ""}
          </span>
        </div>
      </div>
      <span role="status" className="sr-only">
        {`${request.action ?? "Showing"} ${label ?? ""}`.trim()}
      </span>
    </>
  );
};

export default AgentSpotlight;