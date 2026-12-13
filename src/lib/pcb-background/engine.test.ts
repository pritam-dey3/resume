import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPcbEngine, type PcbEngine } from "./engine";
import { DEFAULT_PARAMS } from "./params";
import type { PcbColors } from "./theme-colors";

const COLORS: PcbColors = {
  trace: { r: 80, g: 200, b: 255 },
  pulse: { r: 255, g: 190, b: 90 },
  grid: { r: 140, g: 150, b: 160 },
};

type PathOp = [string, number[]];
type DrawOp = { target: "main" | "copper"; op: string; args: unknown[] };

let log: DrawOp[] = [];

// Stands in for Path2D and remembers the geometry it was asked to draw, which
// is what lets a test read the board through the canvas it painted.
class RecordingPath2D {
  readonly ops: PathOp[] = [];
  moveTo(...args: number[]) {
    this.ops.push(["moveTo", args]);
  }
  lineTo(...args: number[]) {
    this.ops.push(["lineTo", args]);
  }
  rect(...args: number[]) {
    this.ops.push(["rect", args]);
  }
  arc(...args: number[]) {
    this.ops.push(["arc", args]);
  }
  closePath() {
    this.ops.push(["closePath", []]);
  }
}

function recordingContext(target: DrawOp["target"]) {
  const record =
    (op: string) =>
    (...args: unknown[]) => {
      log.push({
        target,
        op,
        args: args.map((arg) =>
          arg instanceof RecordingPath2D ? arg.ops : arg
        ),
      });
    };

  return {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    globalCompositeOperation: "source-over",
    setTransform: record("setTransform"),
    clearRect: record("clearRect"),
    beginPath: record("beginPath"),
    moveTo: record("moveTo"),
    lineTo: record("lineTo"),
    arc: record("arc"),
    stroke: record("stroke"),
    fill: record("fill"),
    drawImage: record("drawImage"),
  } as unknown as CanvasRenderingContext2D;
}

// A trace is the only kind of path the board strokes with straight segments;
// the dot grid is filled rects and the joint pads are arcs.
const isTracePath = (ops: PathOp[]) => ops.some(([name]) => name === "lineTo");

function traceSignatures(): string[] {
  return log
    .filter((entry) => entry.target === "copper" && entry.op === "stroke")
    .map((entry) => entry.args[0])
    .filter((arg): arg is PathOp[] => Array.isArray(arg) && isTracePath(arg))
    .map((ops) => JSON.stringify(ops));
}

function bounds(ops: PathOp[]) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [name, args] of ops) {
    if (name !== "moveTo" && name !== "lineTo") continue;
    const [x, y] = args;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

function startOf(ops: PathOp[]) {
  const first = ops.find(([name]) => name === "moveTo");
  const [x, y] = first ? first[1] : [NaN, NaN];
  return { x, y };
}

// Pulse heads are the only arcs drawn on the visible canvas.
function pulseHeads(): string[] {
  const heads = new Set<string>();
  for (const entry of log) {
    if (entry.target !== "main" || entry.op !== "arc") continue;
    heads.add(`${Math.round(entry.args[0] as number)},${Math.round(entry.args[1] as number)}`);
  }
  return [...heads].sort();
}

function makeEngine(width: number, height: number): PcbEngine {
  return createPcbEngine({
    ctx: recordingContext("main"),
    params: DEFAULT_PARAMS,
    colors: COLORS,
    width,
    height,
    dpr: 1,
  });
}

// Let the board route itself: pulses claim lanes over the first few seconds.
function settle(engine: PcbEngine, seconds = 12): void {
  const step = 1 / 60;
  for (let elapsed = 0; elapsed < seconds; elapsed += step) engine.update(step);
}

let seed = 0;
let engine: PcbEngine | null = null;

beforeEach(() => {
  log = [];
  // The board routes at random. A fixed sequence keeps every assertion stable.
  seed = 20241212;
  vi.spyOn(Math, "random").mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  });

  globalThis.Path2D = RecordingPath2D as unknown as typeof Path2D;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => recordingContext("copper") as never
  );
});

afterEach(() => {
  engine?.dispose();
  engine = null;
  vi.restoreAllMocks();
});

describe("PCB board across viewport changes", () => {
  it("keeps every pulse exactly where it was", () => {
    engine = makeEngine(1200, 800);
    settle(engine);

    log = [];
    engine.render();
    const before = pulseHeads();
    expect(before.length).toBeGreaterThan(0);

    log = [];
    engine.resize(1200, 900, 1);
    engine.render();

    // A rebuild would empty the board and leave nothing to draw. Any re-pose
    // would restart the pulses at the beginning of their paths.
    expect(pulseHeads()).toEqual(before);
  });

  it("leaves the routed paths anchored where they were drawn", () => {
    engine = makeEngine(1200, 800);
    settle(engine);

    log = [];
    engine.render();
    const before = traceSignatures();
    expect(before.length).toBeGreaterThan(0);

    log = [];
    engine.resize(1200, 760, 1);
    engine.render();
    const after = new Set(traceSignatures());

    // Everything that still fits inside the new viewport keeps its geometry.
    for (const signature of before) {
      if (bounds(JSON.parse(signature) as PathOp[]).maxY <= 760) {
        expect(after.has(signature)).toBe(true);
      }
    }
  });

  it("prunes only the paths that left the viewport", () => {
    engine = makeEngine(1200, 800);
    settle(engine);

    log = [];
    engine.render();
    const wide = traceSignatures().length;
    expect(wide).toBeGreaterThan(0);

    engine.resize(600, 500, 1);
    log = [];
    engine.render();

    const remaining = traceSignatures();
    expect(remaining.length).toBeGreaterThan(0);
    expect(remaining.length).toBeLessThan(wide);

    for (const signature of remaining) {
      const box = bounds(JSON.parse(signature) as PathOp[]);
      const fullyOutside =
        box.maxX < 0 || box.minX > 600 || box.maxY < 0 || box.minY > 500;
      expect(fullyOutside).toBe(false);
    }
  });

  it("adds paths along the edge the viewport gained", () => {
    engine = makeEngine(1200, 800);
    settle(engine);

    log = [];
    engine.render();
    const before = new Set(traceSignatures());
    expect(before.size).toBeGreaterThan(0);

    // A round trip a phone makes constantly, exaggerated: the shrunken viewport
    // leaves paths off screen, which frees room under the lane cap that the
    // growing step then fills.
    engine.resize(1200, 200, 1);
    engine.resize(1200, 1200, 1);
    // A newly routed path is not painted until its fade begins.
    engine.update(0.1);

    log = [];
    engine.render();
    const added = traceSignatures().filter(
      (signature) => !before.has(signature)
    );
    expect(added.length).toBeGreaterThan(0);

    // At 200px tall the old board's rows were 0..5, so anything routed for the
    // space that opened starts at or below y = 200, not inside the old board.
    for (const signature of added) {
      expect(
        startOf(JSON.parse(signature) as PathOp[]).y
      ).toBeGreaterThanOrEqual(200);
    }

    expect(new Set(traceSignatures()).size).toBeLessThanOrEqual(
      DEFAULT_PARAMS.active
    );
  });

  it("never carries more lanes than the cap, however large the viewport", () => {
    engine = makeEngine(600, 400);
    settle(engine);

    engine.resize(3000, 2400, 1);
    log = [];
    engine.render();

    expect(new Set(traceSignatures()).size).toBeLessThanOrEqual(
      DEFAULT_PARAMS.active
    );
  });

  it("does not disturb the board when the size does not actually change", () => {
    engine = makeEngine(1200, 800);
    settle(engine);

    log = [];
    engine.render();
    const before = pulseHeads();

    log = [];
    engine.resize(1200, 800, 1);
    engine.render();

    expect(pulseHeads()).toEqual(before);
  });
});
