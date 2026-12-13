import { trackEvent } from "./analytics";

const INTERACTIVE_SELECTOR =
  "a, button, [role='button'], input, textarea, select, summary, label, [role='tab']";

const MAX_TEXT = 80;

const textOf = (element: Element | null): string =>
  (element?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);

/**
 * Sends one `click` event per click anywhere on the page, with enough context
 * to tell what was clicked: the control, its label, its link and the section.
 * Component-level events (social_click, project_search, ...) still fire too.
 */
export function trackClicks(): () => void {
  const handler = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const control = target.closest(INTERACTIVE_SELECTOR) ?? target;
    const link = control.closest("a[href]") as HTMLAnchorElement | null;
    const section = target.closest("section[id]")?.id ?? "";

    trackEvent("click", {
      tag: control.tagName.toLowerCase(),
      id: control.id || "",
      text: textOf(control),
      href: link?.getAttribute("href") ?? "",
      section,
      in_chat: Boolean(target.closest("form")),
    });
  };

  document.addEventListener("click", handler, true);
  return () => document.removeEventListener("click", handler, true);
}
