import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { setMediaOverride } from "../test/setup";

// The engine is replaced by a spy so this test can assert what the component
// asks of it. The board's own behaviour is covered in engine.test.ts.
const engine = vi.hoisted(() => ({
  update: vi.fn(),
  render: vi.fn(),
  pose: vi.fn(),
  resize: vi.fn(),
  setParams: vi.fn(),
  setColors: vi.fn(),
  dispose: vi.fn(),
}));

vi.mock("../lib/pcb-background/engine", () => ({
  createPcbEngine: () => engine,
}));

vi.mock("../lib/pcb-background/theme-colors", () => ({
  resolvePcbColors: () => ({
    trace: { r: 1, g: 2, b: 3 },
    pulse: { r: 4, g: 5, b: 6 },
    grid: { r: 7, g: 8, b: 9 },
  }),
}));

import PcbBackground from "./PcbBackground";

let resizeCallback: ResizeObserverCallback = () => {};

beforeEach(() => {
  vi.clearAllMocks();
  setMediaOverride("(prefers-reduced-motion: reduce)", true);

  globalThis.ResizeObserver = class {
    constructor(callback: ResizeObserverCallback) {
      resizeCallback = callback;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;

  // jsdom implements no canvas. The engine is mocked, so any object with the
  // one method the component calls directly will do.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    setTransform: () => {},
  } as never);
});

const resizeTo = (width: number, height: number) => {
  act(() => {
    resizeCallback(
      [{ contentRect: { width, height } }] as unknown as ResizeObserverEntry[],
      {} as ResizeObserver
    );
  });
};

describe("a still board across viewport changes", () => {
  it("repaints on resize instead of laying out a new board", () => {
    render(<PcbBackground />);

    // Reduced motion poses the board once, at mount.
    expect(engine.pose).toHaveBeenCalled();
    engine.pose.mockClear();
    engine.render.mockClear();

    resizeTo(900, 600);

    expect(engine.resize).toHaveBeenCalledWith(900, 600, expect.any(Number));
    // Re-posing would route a brand new board, which is the restart the resize
    // is not allowed to cause.
    expect(engine.render).toHaveBeenCalled();
    expect(engine.pose).not.toHaveBeenCalled();
  });
});
