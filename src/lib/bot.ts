import { useCallback, useEffect, useRef, useState } from "react";
import { fetchEventSource } from "@microsoft/fetch-event-source";
import { v4 as uuidv4 } from "uuid";
import { describeTool, type BotTool } from "./agent-tools";

export type { BotTool };

export type BotTextStream = {
  type: "TextDelta";
  delta: string;
};

export type BotToolCallStream = {
  type: "ToolCall";
  tool: BotTool;
};

export type BotStreamEvent = BotTextStream | BotToolCallStream;

export type ActivityStatus = "running" | "done";

/** One agent step, rendered in the chat as a live activity row. */
export interface BotActivity {
  id: string;
  tool: BotTool;
  title: string;
  detail?: string;
  status: ActivityStatus;
  startedAt: number;
}

export interface BotMessage {
  id: string;
  role: "user" | "ai";
  text: string;
  createdAt: number;
  activities?: BotActivity[];
  /** True while the assistant is still producing this message. */
  streaming?: boolean;
  /** True when the stream failed or was stopped before finishing. */
  failed?: boolean;
}

export type BotStatus = "idle" | "thinking" | "streaming" | "error";

const ERROR_TEXT =
  "I could not reach the agent just now. Please try again in a moment.";

const STOPPED_TEXT = "Stopped.";

const streamBotResponse = async (
  message: string,
  sessionId: string,
  signal: AbortSignal,
  onEvent: (event: BotStreamEvent) => void
) => {
  const chatUrl = import.meta.env.VITE_BACKEND_URL + "/chat";

  await fetchEventSource(chatUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({ user_query: message, session_id: sessionId }),
    signal,
    onmessage(ev) {
      if (!ev.data || ev.data === "[DONE]") return;
      let data: BotStreamEvent;
      try {
        data = JSON.parse(ev.data) as BotStreamEvent;
      } catch {
        // A malformed chunk must not kill the whole stream.
        return;
      }
      if (data && typeof data.type === "string") onEvent(data);
    },
    onerror(err) {
      throw err;
    },
  });
};

interface UseBotOptions {
  initialMessages: BotMessage[];
  onToolCall?: (tool: BotTool) => void;
}

interface UseBotResult {
  messages: BotMessage[];
  status: BotStatus;
  /** Kept for callers that only need a boolean "busy" flag. */
  gettingResponse: boolean;
  sendMessage: (text: string) => Promise<void>;
  stop: () => void;
  retry: () => Promise<void>;
  reset: () => void;
}

const now = () => Date.now();

export const useBot = ({
  initialMessages,
  onToolCall,
}: UseBotOptions): UseBotResult => {
  const [messages, setMessages] = useState<BotMessage[]>(initialMessages);
  const [status, setStatus] = useState<BotStatus>("idle");

  const sessionId = useRef<string>(uuidv4());
  const idCounter = useRef<number>(0);
  const inFlight = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<BotMessage[]>(messages);
  const onToolCallRef = useRef(onToolCall);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    onToolCallRef.current = onToolCall;
  }, [onToolCall]);

  const createId = () => {
    if (idCounter.current === 0) idCounter.current = now();
    idCounter.current += 1;
    return idCounter.current.toString();
  };

  const finishMessage = useCallback((id: string, failed?: boolean) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === id
          ? { ...msg, streaming: false, ...(failed ? { failed: true } : null) }
          : msg
      )
    );
  }, []);

  const sendMessage = useCallback(
    async (text: string) => {
      const userText = text.trim();
      if (!userText || inFlight.current) return;

      inFlight.current = true;
      const userId = createId();
      const placeholderId = createId();
      const controller = new AbortController();
      abortRef.current = controller;
      let sawDelta = false;

      setMessages((prev) => [
        ...prev,
        { id: userId, role: "user", text: userText, createdAt: now() },
        {
          id: placeholderId,
          role: "ai",
          text: "",
          createdAt: now(),
          streaming: true,
          activities: [],
        },
      ]);
      setStatus("thinking");

      try {
        await streamBotResponse(
          userText,
          sessionId.current,
          controller.signal,
          (event) => {
            if (event.type === "TextDelta") {
              if (!sawDelta) {
                sawDelta = true;
                setStatus("streaming");
              }
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === placeholderId
                    ? { ...msg, text: msg.text + event.delta }
                    : msg
                )
              );
              return;
            }

            if (event.type === "ToolCall" && event.tool) {
              const target = describeTool(event.tool);
              const activity: BotActivity = {
                id: event.tool.tool_call_id || createId(),
                tool: event.tool,
                title: target.title,
                detail: target.detail,
                status: "running",
                startedAt: now(),
              };

              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === placeholderId
                    ? {
                        ...msg,
                        activities: [...(msg.activities ?? []), activity],
                      }
                    : msg
                )
              );

              onToolCallRef.current?.(event.tool);

              // Give the on-page effect a beat before the row settles.
              window.setTimeout(() => {
                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === placeholderId
                      ? {
                          ...msg,
                          activities: (msg.activities ?? []).map((item) =>
                            item.id === activity.id
                              ? { ...item, status: "done" }
                              : item
                          ),
                        }
                      : msg
                  )
                );
              }, 900);
            }
          }
        );
        finishMessage(placeholderId);
        setStatus("idle");
      } catch (err) {
        const stopped = controller.signal.aborted;
        if (import.meta.env.DEV && !stopped) {
          console.error("Bot stream failed", err);
        }
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === placeholderId
              ? {
                  ...msg,
                  text: msg.text || (stopped ? STOPPED_TEXT : ERROR_TEXT),
                  failed: !stopped,
                  streaming: false,
                }
              : msg
          )
        );
        setStatus(stopped ? "idle" : "error");
      } finally {
        inFlight.current = false;
        abortRef.current = null;
      }
    },
    [finishMessage]
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const retry = useCallback(async () => {
    if (inFlight.current) return;
    const current = messagesRef.current;
    const lastUser = [...current].reverse().find((msg) => msg.role === "user");
    if (!lastUser) return;

    // Drop the failed assistant turn so the retry reads as a fresh answer.
    setMessages((prev) => {
      const lastIndex = prev.length - 1;
      if (lastIndex >= 0 && prev[lastIndex].role === "ai") {
        return prev.slice(0, lastIndex);
      }
      return prev;
    });
    await sendMessage(lastUser.text);
  }, [sendMessage]);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    sessionId.current = uuidv4();
    setMessages(initialMessages);
    setStatus("idle");
  }, [initialMessages]);

  return {
    messages,
    status,
    gettingResponse: status === "thinking" || status === "streaming",
    sendMessage,
    stop,
    retry,
    reset,
  };
};