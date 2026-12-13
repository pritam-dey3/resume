import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// jsdom ships no matchMedia. The chat panel uses it for two questions: is this
// a phone-sized viewport, and is reduced motion requested. Answering from
// innerWidth lets a test choose a device by setting that one number.
const overrides = new Map<string, boolean>();

export function setMediaOverride(query: string, matches: boolean) {
  overrides.set(query, matches);
}

window.matchMedia = ((query: string) => {
  const forced = overrides.get(query);
  if (forced !== undefined) {
    return {
      matches: forced,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    } as unknown as MediaQueryList;
  }

  const max = /max-width:\s*(\d+)px/.exec(query);
  const min = /min-width:\s*(\d+)px/.exec(query);

  let matches = false;
  if (max) matches = window.innerWidth <= Number(max[1]);
  else if (min) matches = window.innerWidth >= Number(min[1]);

  return {
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  } as unknown as MediaQueryList;
}) as typeof window.matchMedia;

afterEach(() => {
  cleanup();
});
