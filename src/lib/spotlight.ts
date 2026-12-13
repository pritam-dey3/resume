/**
 * Pub/sub for "put the spotlight on this element" requests. Used by the
 * chatbot's tool calls and by in-page evidence links so both share one
 * visual language.
 */
export interface SpotlightRequest {
  elementId: string;
  /** Optional section to scroll to first, so the target lands in view. */
  sectionId?: string;
  /** Short label shown on the spotlight chip, e.g. "Amgen". */
  label?: string;
  /** Verb shown before the label, e.g. "Showing". */
  action?: string;
  /** Highlight duration in ms. */
  duration?: number;
}

type Listener = (request: SpotlightRequest) => void;

const listeners = new Set<Listener>();

export function onSpotlight(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function requestSpotlight(request: SpotlightRequest): void {
  listeners.forEach((listener) => listener(request));
}
