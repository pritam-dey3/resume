import { useCallback, useEffect, useRef, useState } from "react";
import type { Icon } from "@phosphor-icons/react";
import {
  ArrowCounterClockwiseIcon,
  ArrowsInSimpleIcon,
  ArrowsOutSimpleIcon,
  BriefcaseIcon,
  CheckIcon,
  CodeIcon,
  CompassIcon,
  CopyIcon,
  GithubLogoIcon,
  HeadCircuitIcon,
  MagnifyingGlassIcon,
  ChatTextIcon,
  PaperPlaneRightIcon,
  RobotIcon,
  SparkleIcon,
  StopCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import Markdown from "react-markdown";
import { cn } from "../lib/utils";
import { useBot, type BotActivity, type BotMessage } from "../lib/bot";
import {
  describeTool,
  type AgentToolKind,
  type BotTool,
} from "../lib/agent-tools";
import { onChatRequest } from "../lib/chat-events";
import { requestSpotlight } from "../lib/spotlight";
import { setProjectSearchQuery } from "../lib/project-search";
import { trackEvent } from "../lib/analytics";
import "./Chatbot.css";

const STARTERS = [
  "What are Pritam's strongest technical skills?",
  "Show me his Bayesian and forecasting work",
  "Which projects use PyTorch?",
  "How does he build agentic workflows?",
];

const INITIAL_MESSAGES: BotMessage[] = [
  {
    id: "greeting",
    role: "ai",
    text: "Hi! I'm Pritam's agent. Ask me about his statistics, Bayesian and deep learning work, or the agentic systems he builds.",
    createdAt: Date.now(),
  },
];

const KIND_ICONS: Record<AgentToolKind, Icon> = {
  experience: BriefcaseIcon,
  project: CodeIcon,
  section: CompassIcon,
  "open-source": GithubLogoIcon,
  search: MagnifyingGlassIcon,
  capability: SparkleIcon,
  unknown: RobotIcon,
};

const formatTime = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

// Stage 2 clamps the reply to a few lines, where markdown syntax is only noise.
const toPreviewText = (text: string) =>
  text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/\s+/g, " ")
    .trim();

const ActivityList = ({
  activities,
  onReplay,
}: {
  activities: BotActivity[];
  onReplay: (tool: BotTool) => void;
}) => {
  if (activities.length === 0) return null;
  const running = activities.some((activity) => activity.status === "running");

  return (
    <div className="mt-2 rounded-box border border-base-content/10 bg-base-100/40 p-2">
      <div className="mb-1 flex items-center gap-2 text-[11px] uppercase tracking-wider text-base-content/60">
        <RobotIcon size={12} />
        <span>Agent steps</span>
        <span className="badge badge-xs badge-ghost">{activities.length}</span>
        {running ? (
          <span className="loading loading-dots loading-xs text-primary" />
        ) : null}
      </div>
      <ul className="space-y-1">
        {activities.map((activity) => {
          const target = describeTool(activity.tool);
          const KindIcon = KIND_ICONS[target.kind];
          return (
            <li key={activity.id}>
              <button
                type="button"
                onClick={() => onReplay(activity.tool)}
                className="group flex w-full items-start gap-2 rounded-field px-2 py-1 text-left text-xs transition-colors hover:bg-base-content/5"
              >
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center text-primary">
                  {activity.status === "running" ? (
                    <span className="loading loading-spinner loading-xs" />
                  ) : (
                    <KindIcon size={14} weight="duotone" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {activity.title}
                  </span>
                  {activity.detail ? (
                    <span className="block truncate text-[11px] text-base-content/60">
                      {activity.detail}
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 shrink-0 text-[10px] uppercase tracking-wider opacity-0 transition-opacity group-hover:opacity-70">
                  Show
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

// Three sizes, matching the panel's three stages: a compact strip that peeks
// the conversation (so the scroll is discoverable on phones and desktop), a
// roomy desktop panel, and full-screen on phones.
type ChatSize = "compact" | "expanded" | "full";

const Chatbot = () => {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState<ChatSize>("compact");
  // The compact strip has no header, so the message button is the only way in:
  // pressing it swaps the last message for a one-line composer.
  const [compactInput, setCompactInput] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [showTeaser, setShowTeaser] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const hasOpened = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLSpanElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const compactInputRef = useRef<HTMLTextAreaElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sendRef = useRef<(text: string) => Promise<void>>(async () => {});

  const handleToolCall = useCallback((tool: BotTool) => {
    const target = describeTool(tool);
    if (typeof target.searchQuery === "string") {
      setProjectSearchQuery(target.searchQuery);
    }
    if (target.elementId) {
      requestSpotlight({
        elementId: target.elementId,
        sectionId: target.sectionId,
        label: target.detail,
        action: target.title,
      });
    }
    trackEvent("chat_tool_call", { tool: tool.name });

    // A full-screen panel would hide the on-page effect on phones.
    if (
      target.elementId &&
      window.matchMedia("(max-width: 767px)").matches
    ) {
      setOpen(false);
    }
  }, []);

  const { messages, status, sendMessage, stop, retry, reset } = useBot({
    initialMessages: INITIAL_MESSAGES,
    onToolCall: handleToolCall,
  });

  useEffect(() => {
    sendRef.current = sendMessage;
  }, [sendMessage]);

  const busy = status === "thinking" || status === "streaming";

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as Record<string, unknown>).__triggerToolCall =
      handleToolCall;
    return () => {
      delete (window as unknown as Record<string, unknown>).__triggerToolCall;
    };
  }, [handleToolCall]);

  const openPanel = useCallback(() => {
    setOpen(true);
    setSize("compact");
    setCompactInput(false);
    setShowTeaser(false);
    if (!hasOpened.current) {
      hasOpened.current = true;
      trackEvent("chat_open", { source: "fab" });
    }
  }, []);

  // Let any component open the assistant, optionally with a prompt.
  useEffect(() => {
    return onChatRequest((request) => {
      openPanel();
      if (request.prompt) {
        const prompt = request.prompt;
        window.setTimeout(() => {
          void sendRef.current(prompt);
        }, 400);
      }
    });
  }, [openPanel]);

  // Show the FAB (and a one-time teaser) shortly after load.
  useEffect(() => {
    const show = window.setTimeout(() => setShowTeaser(true), 2600);
    const hide = window.setTimeout(() => setShowTeaser(false), 11000);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openPanel();
        return;
      }
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openPanel]);

  // Stage 2's composer is an explicit "I want to type" tap, so it always takes
  // focus. Opening the window does not: on phones that raises the keyboard
  // over the conversation the user just expanded, so only a mouse gets it.
  useEffect(() => {
    if (!open) return;
    if (compactInput) {
      compactInputRef.current?.focus();
      return;
    }
    if (size === "compact") return;
    if (window.matchMedia("(max-width: 767px)").matches) return;
    inputRef.current?.focus();
  }, [open, size, compactInput]);

  // Stage 2 carries no close button, so a press anywhere outside the bar
  // dismisses it and hands the screen back to the page.
  useEffect(() => {
    if (!open || size !== "compact") return;
    const onPointerDown = (event: PointerEvent) => {
      const panel = panelRef.current;
      const target = event.target as Node | null;
      if (!panel || !target || panel.contains(target)) return;
      setOpen(false);
      setCompactInput(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, size]);

  useEffect(() => {
    const element = listRef.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
  }, [messages, status, open]);

  // Both composers stay mounted, so grow each one to fit its own text.
  useEffect(() => {
    for (const element of [compactInputRef.current, inputRef.current]) {
      if (!element) continue;
      element.style.height = "auto";
      element.style.height = `${Math.min(element.scrollHeight, 128)}px`;
    }
  }, [inputValue, open, size, compactInput]);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setInputValue("");
      setCompactInput(false);
      trackEvent("chat_message", { chars: trimmed.length });
      await sendMessage(trimmed);
    },
    [sendMessage]
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send(inputValue);
    }
  };

  const expand = useCallback(() => {
    setSize("expanded");
    setCompactInput(false);
    trackEvent("chat_expand", { size: "expanded" });
  }, []);

  const copyMessage = async (message: BotMessage) => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopiedId(message.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard can be unavailable; nothing to recover from.
    }
  };

  const lastMessage = messages[messages.length - 1];
  // Stage 2 peeks one message only: the latest reply from the agent.
  const lastAiMessage =
    [...messages].reverse().find((message) => message.role === "ai") ??
    lastMessage;

  // The peek scrolls once it passes three lines, so follow the tail while the
  // reply streams instead of leaving the newest words below the fold.
  useEffect(() => {
    if (!lastAiMessage?.streaming) return;
    const element = previewRef.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
  }, [lastAiMessage?.text, lastAiMessage?.streaming]);

  // The compact strip only peeks the conversation, so the starter chips would
  // be cut off there.
  const showStarters =
    size !== "compact" &&
    !busy &&
    messages.filter((message) => message.role === "user").length === 0;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center">
      <div className="relative w-full max-w-339">
        {!open && showTeaser && (
          <div className="pointer-events-auto absolute right-18 bottom-4 flex items-center gap-2 rounded-box glass-2 px-3 py-2 text-sm shadow-lg animate-agent-chip">
            <span>Ask about Pritam&apos;s skills</span>
            <button
              type="button"
              aria-label="Dismiss hint"
              className="btn btn-ghost btn-xs btn-circle"
              onClick={() => setShowTeaser(false)}
            >
              <XIcon size={12} />
            </button>
          </div>
        )}

        {/* One shell for all three stages. The head icon is the anchor: it
            travels to its place in each stage while the shape morphs around
            it, so the circle grows into the bar and the bar into the window.
            The shell only animates its box; the content inside is laid out at
            its final size and revealed by the clip, so nothing reflows (and
            the height never wobbles) mid-transition. */}
        <div
          ref={panelRef}
          className={cn(
            "pointer-events-auto absolute flex flex-col glass-3 contain-layout",
            // Each stage carries its own timing: a transition runs on the
            // timing of the stage being entered, so the window can open
            // slowly enough to watch while closing stays brisk.
            "transition-all ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none",
            // Lets the height animate to and from the content-driven bar.
            "[interpolate-size:allow-keywords]",
            !open && "right-4 bottom-4 size-12 rounded-full duration-300",
            // Stages 2 and 3 share an anchor and a width, so moving between
            // them is a pure height morph with no text reflow.
            open &&
              "right-4 bottom-4 w-[min(36rem,calc(100vw-2rem))] overflow-hidden rounded-box",
            // Stage 2 is as tall as the message it peeks; stage 3 needs a
            // fixed height, otherwise the auto-to-auto change starts no
            // transition and the window just snaps open.
            open && size === "compact" && "h-auto duration-350",
            open &&
              size !== "compact" &&
              cn(
                "duration-600",
                "h-[min(38rem,calc(100vh-6rem))] md:h-[min(46rem,calc(100vh-6rem))]",
                size === "full" && "h-dvh"
              )
          )}
        >
          {/* The FAB's blue. It fades in over the second half of the collapse,
              so the glass morphs into a circle first and the colour lands as
              the shape settles. The closed shell has no clip, which lets this
              cover the glass border too. */}
          <span
            aria-hidden
            className={cn(
              "pointer-events-none absolute -inset-px rounded-[inherit] bg-primary",
              "transition-opacity motion-reduce:transition-none",
              !open ? "opacity-100 delay-150 duration-150" : "opacity-0 duration-150"
            )}
          />

          {!open && (
            <button
              type="button"
              aria-label="Open chat"
              onClick={openPanel}
              className="absolute inset-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            />
          )}

          <span
            className={cn(
              "pointer-events-none absolute z-10 flex items-center justify-center rounded-full",
              "transition-all ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none",
              !open && "left-3 top-3 size-6 duration-300",
              open &&
                size === "compact" &&
                "left-2.5 top-1/2 size-8 -translate-y-1/2 border border-primary/40 p-1 glass-1 duration-350",
              open &&
                size !== "compact" &&
                "left-3 top-2 size-8 border border-primary/40 p-1 glass-1 duration-600"
            )}
          >
            <HeadCircuitIcon
              className={cn(
                "h-full w-full",
                open ? "text-primary" : "text-primary-content"
              )}
              weight="fill"
            />
          </span>

            {/* Stage 2 shows one thing only: the latest reply, or the composer
                while typing. Both share one bar, so nothing jumps. It stays
                mounted (hidden) under the window so that changing stage only
                ever changes classes: the shell's height then has a stable
                start value and the morph actually animates. */}
            {open &&
              (compactInput ? (
                <form
                  aria-hidden={size !== "compact"}
                  inert={size !== "compact"}
                  className={cn(
                    "flex min-h-14 w-[min(36rem,calc(100vw-2rem))] items-center gap-1.5 py-2 pr-2.5 pl-13 transition-opacity duration-200 starting:opacity-0",
                    size !== "compact" && "invisible opacity-0"
                  )}
                  onSubmit={(event) => {
                    event.preventDefault();
                    void send(inputValue);
                  }}
                >
                  <textarea
                    ref={compactInputRef}
                    rows={1}
                    value={inputValue}
                    onChange={(event) => setInputValue(event.target.value)}
                    onKeyDown={handleKeyDown}
                    onBlur={() => {
                      if (!inputValue.trim()) setCompactInput(false);
                    }}
                    placeholder="Ask about skills, projects or experience…"
                    aria-label="Message"
                    className="textarea textarea-ghost glass-1 max-h-16 min-h-9 flex-1 resize-none py-1.5 text-sm focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    className="btn btn-circle btn-sm btn-primary"
                    disabled={!inputValue.trim()}
                  >
                    <PaperPlaneRightIcon size={14} weight="fill" />
                  </button>
                  <button
                    type="button"
                    aria-label="Expand chat"
                    className="btn btn-ghost btn-xs btn-circle"
                    onClick={expand}
                  >
                    <ArrowsOutSimpleIcon size={14} />
                  </button>
                </form>
              ) : (
                <div
                  aria-hidden={size !== "compact"}
                  inert={size !== "compact"}
                  className={cn(
                    "flex min-h-14 w-[min(36rem,calc(100vw-2rem))] items-center gap-1.5 py-2 pr-2.5 transition-opacity duration-200 starting:opacity-0",
                    size !== "compact" && "invisible opacity-0"
                  )}
                >
                  <button
                    type="button"
                    title="Expand chat"
                    onClick={expand}
                    className="flex min-w-0 flex-1 items-center pl-13 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      {lastAiMessage?.text ? (
                        <span
                          ref={previewRef}
                          className="block max-h-[3.75rem] overflow-y-auto text-sm leading-snug scrollbar-thin"
                        >
                          {toPreviewText(lastAiMessage.text)}
                          {lastAiMessage.streaming ? (
                            <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-primary align-middle" />
                          ) : null}
                        </span>
                      ) : null}
                      {lastAiMessage?.streaming && !lastAiMessage.text ? (
                        <span className="loading loading-dots loading-sm text-primary" />
                      ) : null}
                      {!lastAiMessage?.text && !lastAiMessage?.streaming ? (
                        <span className="text-sm text-base-content/60">
                          Ask about skills, projects or experience…
                        </span>
                      ) : null}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Start chatting"
                    className="btn btn-ghost btn-xs btn-circle"
                    onClick={() => setCompactInput(true)}
                  >
                    <ChatTextIcon size={14} weight="fill" />
                  </button>
                  <button
                    type="button"
                    aria-label="Expand chat"
                    className="btn btn-ghost btn-xs btn-circle"
                    onClick={expand}
                  >
                    <ArrowsOutSimpleIcon size={14} />
                  </button>
                </div>
              ))}

            {/* Stage 3 keeps the header; stages 1 and 2 have none. The layer
                is out of flow and sized up front, so the shell only has to
                reveal it: nothing reflows and the height stays bounded. */}
            {open && (
              <div
                aria-hidden={size === "compact"}
                inert={size === "compact"}
                className={cn(
                  "absolute top-0 left-0 flex w-full flex-col transition-opacity duration-300",
                  "h-[min(38rem,calc(100vh-6rem))] md:h-[min(46rem,calc(100vh-6rem))]",
                  size === "full" && "h-dvh",
                  size === "compact"
                    ? "pointer-events-none invisible opacity-0"
                    : "opacity-100"
                )}
              >
              <header className="flex h-12 items-center gap-2 border-b border-base-content/10 pr-3 pl-13">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    Pritam&apos;s agent
                  </p>
                </div>
                <div className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Reset conversation"
                  className="btn btn-ghost btn-xs btn-circle"
                  onClick={() => {
                    reset();
                    trackEvent("chat_reset");
                  }}
                >
                  <ArrowCounterClockwiseIcon size={14} />
                </button>
                {/* Always available: on phones the window and the peek bar
                    share a shape, so shrinking back is a normal step. */}
                <button
                  type="button"
                  aria-label="Shrink chat"
                  className="btn btn-ghost btn-xs btn-circle"
                  onClick={() => {
                    setSize("compact");
                    setCompactInput(false);
                    trackEvent("chat_expand", { size: "compact" });
                  }}
                >
                  <ArrowsInSimpleIcon size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Close chat"
                  className="btn btn-ghost btn-xs btn-circle"
                  onClick={() => {
                    setOpen(false);
                    setSize("compact");
                    setCompactInput(false);
                  }}
                >
                  <XIcon size={14} />
                </button>
                </div>
              </header>

              <div
                ref={listRef}
                className="flex-1 space-y-4 overflow-y-auto p-3 scrollbar-thin"
              >
                {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "chat animate-chat-in",
                    message.role === "user" ? "chat-end" : "chat-start"
                  )}
                >
                  {message.role === "ai" && (
                    <div className="chat-image avatar">
                      <div className="size-8 rounded-full border border-primary/40 p-1 glass-1">
                        <HeadCircuitIcon
                          size={18}
                          className="h-full w-full text-primary"
                          weight="fill"
                        />
                      </div>
                    </div>
                  )}

                  <div
                    className={cn(
                      "chat-bubble text-sm shadow-md",
                      message.role === "user"
                        ? "chat-bubble-primary"
                        : "glass-1 text-base-content"
                    )}
                  >
                    {message.text ? (
                      <div className="markdown">
                        <Markdown>{message.text}</Markdown>
                      </div>
                    ) : null}
                    {message.streaming && !message.text ? (
                      <span className="loading loading-dots loading-sm text-primary" />
                    ) : null}
                    {message.streaming && message.text ? (
                      <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-primary align-middle" />
                    ) : null}

                    {message.activities && message.activities.length > 0 ? (
                      <ActivityList
                        activities={message.activities}
                        onReplay={handleToolCall}
                      />
                    ) : null}
                  </div>

                  <div className="chat-footer flex items-center gap-2 text-[11px] opacity-60">
                    <span>{formatTime(message.createdAt)}</span>
                    {message.role === "ai" && message.text && !message.streaming ? (
                      <button
                        type="button"
                        className="link link-hover"
                        onClick={() => void copyMessage(message)}
                      >
                        {copiedId === message.id ? (
                          <span className="flex items-center gap-1">
                            <CheckIcon size={11} />
                            Copied
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <CopyIcon size={11} />
                            Copy
                          </span>
                        )}
                      </button>
                    ) : null}
                    {message.failed ? (
                      <button
                        type="button"
                        className="link link-hover"
                        onClick={() => void retry()}
                      >
                        Retry
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}

              {showStarters && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs uppercase tracking-wider text-base-content/60">
                    Try asking
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {STARTERS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className="btn btn-xs btn-ghost h-auto whitespace-normal rounded-box border border-base-content/15 py-1.5 text-left"
                        onClick={() => {
                          trackEvent("chat_starter", { prompt });
                          void send(prompt);
                        }}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              </div>

              <form
                className="flex items-end gap-2 border-t border-base-content/10 p-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void send(inputValue);
                }}
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={inputValue}
                  onChange={(event) => setInputValue(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about skills, projects or experience…"
                  aria-label="Message"
                  className="textarea textarea-bordered glass-1 max-h-32 min-h-10 flex-1 resize-none text-sm focus:outline-none"
                />
                {busy ? (
                  <button
                    type="button"
                    aria-label="Stop generating"
                    className="btn btn-circle btn-sm btn-outline btn-error"
                    onClick={stop}
                  >
                    <StopCircleIcon size={18} weight="fill" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    aria-label="Send message"
                    className="btn btn-circle btn-sm btn-primary"
                    disabled={!inputValue.trim()}
                  >
                    <PaperPlaneRightIcon size={16} weight="fill" />
                  </button>
                )}
              </form>
              </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default Chatbot;