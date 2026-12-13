import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Chatbot from "./Chatbot";

// The panel only reaches the network through fetchEventSource. Replacing it
// lets a test decide what the agent replies, so stage 2 can be observed with a
// real conversation in it.
const stream = vi.hoisted(() => ({ events: [] as Array<Record<string, unknown>> }));

vi.mock("@microsoft/fetch-event-source", () => ({
  fetchEventSource: async (
    _url: string,
    options: { onmessage: (event: { data: string }) => void }
  ) => {
    for (const event of stream.events) {
      options.onmessage({ data: JSON.stringify(event) });
    }
  },
}));

const GREETING = /Hi! I'm Pritam's agent/;

const openChat = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Open chat" }));

const expand = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: GREETING }));

// The window's header is the only place these controls live, so their presence
// tells the stages apart without depending on styling.
const inWindow = () =>
  screen.queryByRole("button", { name: "Reset conversation" }) !== null;

beforeEach(() => {
  stream.events = [];
  window.innerWidth = 1280;
  window.innerHeight = 800;
});

describe("the three stages", () => {
  it("opens as a single peeking message and grows into a full window", async () => {
    const user = userEvent.setup();
    render(<Chatbot />);

    // Stage 1: nothing but the circular button.
    expect(screen.queryByRole("button", { name: GREETING })).toBeNull();
    expect(inWindow()).toBe(false);

    // Stage 2: one message, no window furniture.
    await openChat(user);
    expect(screen.getByRole("button", { name: GREETING })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start chatting" })).toBeTruthy();
    expect(inWindow()).toBe(false);

    // Stage 3: a real chat window.
    await expand(user);
    expect(inWindow()).toBe(true);
    expect(screen.getByRole("button", { name: "Close chat" })).toBeTruthy();
  });

  it("shrinks back to the peek, then closes when clicked away", async () => {
    const user = userEvent.setup();
    render(<Chatbot />);

    await openChat(user);
    await expand(user);
    await user.click(screen.getByRole("button", { name: "Shrink chat" }));

    expect(inWindow()).toBe(false);
    expect(screen.getByRole("button", { name: GREETING })).toBeTruthy();

    // The peek has no close button of its own; clicking away is the way out.
    await user.click(document.body);
    expect(screen.queryByRole("button", { name: GREETING })).toBeNull();
    expect(screen.getByRole("button", { name: "Open chat" })).toBeTruthy();
  });

  it("closes the full window from its own button", async () => {
    const user = userEvent.setup();
    render(<Chatbot />);

    await openChat(user);
    await expand(user);
    await user.click(screen.getByRole("button", { name: "Close chat" }));

    expect(screen.queryByRole("button", { name: GREETING })).toBeNull();
    expect(screen.getByRole("button", { name: "Open chat" })).toBeTruthy();
  });
});

describe("what the peek shows", () => {
  const sendAndWait = async (user: ReturnType<typeof userEvent.setup>, reply: string) => {
    stream.events = [{ type: "TextDelta", delta: reply }];
    await user.click(screen.getByRole("textbox", { name: "Message" }));
    await user.type(
      screen.getByRole("textbox", { name: "Message" }),
      `Which projects use PyTorch?{Enter}`
    );
    await waitFor(() =>
      expect(screen.getAllByText(reply).length).toBeGreaterThan(0)
    );
  };

  it("shows the agent's latest reply, never the question that caused it", async () => {
    const user = userEvent.setup();
    const reply = "Bayesian forecasting and PyTorch.";
    render(<Chatbot />);

    await openChat(user);
    await expand(user);
    await sendAndWait(user, reply);
    await user.click(screen.getByRole("button", { name: "Shrink chat" }));

    const peek = screen.getByRole("button", { name: new RegExp(reply) });
    expect(peek.textContent).toContain(reply);
    expect(peek.textContent).not.toContain("Which projects use PyTorch?");
  });

  it("lets a long reply scroll instead of clipping it", async () => {
    const user = userEvent.setup();
    const reply = "Pritam works across statistics and agentic systems.";
    render(<Chatbot />);

    await openChat(user);
    await expand(user);
    await sendAndWait(user, reply);
    await user.click(screen.getByRole("button", { name: "Shrink chat" }));

    const peek = screen.getByRole("button", { name: new RegExp(reply) });
    const preview = peek.querySelector('span[class*="overflow-y-auto"]');

    expect(preview).not.toBeNull();
    expect(preview?.className).toContain("max-h-");
    // A clamped line would hide the rest of the reply with no way to read it.
    expect(preview?.className).not.toContain("line-clamp");
  });
});

describe("dismissing the panel", () => {
  it("closes the peek when clicking away", async () => {
    const user = userEvent.setup();
    render(<Chatbot />);

    await openChat(user);
    await user.click(document.body);

    expect(screen.queryByRole("button", { name: GREETING })).toBeNull();
    expect(screen.getByRole("button", { name: "Open chat" })).toBeTruthy();
  });

  it("leaves the full window open when clicking away", async () => {
    const user = userEvent.setup();
    render(<Chatbot />);

    await openChat(user);
    await expand(user);
    await user.click(document.body);

    expect(inWindow()).toBe(true);
  });
});

describe("where focus goes", () => {
  it("does not raise the keyboard when the window opens on a phone", async () => {
    window.innerWidth = 390;
    window.innerHeight = 844;

    const user = userEvent.setup();
    render(<Chatbot />);

    await openChat(user);
    await expand(user);

    const focused = document.activeElement as HTMLElement | null;
    expect(focused?.getAttribute("aria-label")).not.toBe("Message");
  });

  it("focuses the composer when the window opens on a desktop", async () => {
    const user = userEvent.setup();
    render(<Chatbot />);

    await openChat(user);
    await expand(user);

    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Message" })
    );
  });

  it("focuses the peek's own composer when that is tapped", async () => {
    window.innerWidth = 390;
    window.innerHeight = 844;

    const user = userEvent.setup();
    render(<Chatbot />);

    await openChat(user);
    await user.click(screen.getByRole("button", { name: "Start chatting" }));

    const focused = document.activeElement as HTMLElement;
    expect(focused.getAttribute("aria-label")).toBe("Message");

    // The peek's form is a direct child of the shell; the window's composer is
    // nested inside its own layer. Focus must land on the one being looked at.
    const shell = document.querySelector(".contain-layout");
    expect(focused.closest("form")?.parentElement).toBe(shell);
  });
});

describe("the full window keeps the page visible", () => {
  it("offers shrink on phones and stays inside the viewport", async () => {
    window.innerWidth = 390;
    window.innerHeight = 844;

    const user = userEvent.setup();
    render(<Chatbot />);

    await openChat(user);
    await expand(user);

    const shrink = screen.getByRole("button", { name: "Shrink chat" });
    expect(shrink.className).not.toContain("hidden");

    // The conversation scrolls inside a bounded layer instead of growing the
    // panel past the top of the screen.
    const list = document.querySelector(".space-y-4.overflow-y-auto");
    expect(list).not.toBeNull();
    expect(list?.parentElement?.className).toContain("h-[min(");

    await user.click(shrink);
    expect(inWindow()).toBe(false);
    expect(screen.getByRole("button", { name: GREETING })).toBeTruthy();
  });
});
