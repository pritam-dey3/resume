/**
 * Tiny pub/sub so any component can open the assistant or hand it a prompt
 * without prop-drilling through the lazy-loaded Chatbot boundary.
 */
export interface ChatRequest {
  /** Optional prompt to send immediately once the panel is open. */
  prompt?: string;
}

type Listener = (request: ChatRequest) => void;

const listeners = new Set<Listener>();

export function onChatRequest(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function requestChat(prompt?: string): void {
  const request: ChatRequest = prompt ? { prompt } : {};
  listeners.forEach((listener) => listener(request));
}
