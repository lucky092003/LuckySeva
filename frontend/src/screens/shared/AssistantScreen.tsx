import { FormEvent, useEffect, useRef, useState } from "react";
import * as Icons from "lucide-react";
import { useApp } from "@/context/app-context";
import { api, getApiToken } from "@/services/api";
import type { AssistantAction, AssistantReply } from "@/services/api";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  failed?: boolean;
  workflow?: AssistantReply;
};

const CUSTOMER_PROMPTS = [
  "Which service should I book for a leaking tap?",
  "Show my bookings",
  "How do I reschedule a booking?",
];
const PROVIDER_PROMPTS = [
  "Show my assigned jobs",
  "Show my earnings this month",
  "Check my payout status",
];

const ADMIN_PROMPTS = [
  "Summarize platform activity",
  "How many bookings, customers, and providers do we have?",
  "What are our platform fees and refunds?",
];

const createMessage = (
  role: ChatMessage["role"],
  content: string,
  failed = false,
): ChatMessage => ({
  id:
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
  role,
  content,
  failed,
});

export const AssistantScreen = () => {
  const { role, back, navigate } = useApp();
  const conversationId = useRef<string>();
  const sendingRef = useRef(false);
  const isProvider = role === "provider";
  const isAdmin = role === "admin";
  const prompts = isAdmin ? ADMIN_PROMPTS : isProvider ? PROVIDER_PROMPTS : CUSTOMER_PROMPTS;
  const greeting = isAdmin
    ? "Hi! I'm LuckySeva AI. Ask me about platform bookings, customers, providers, or financial totals."
    : isProvider
      ? "Hi! I'm LuckySeva AI, your Partner assistant. Ask me about requests, job steps, location sharing, or using the app."
      : "Hi! I'm LuckySeva AI, your home-services assistant. Ask me about choosing a service, bookings, tracking, or using the app.";
  const [messages, setMessages] = useState<ChatMessage[]>([
    createMessage("assistant", greeting),
  ]);
  const [draft, setDraft] = useState("");
  const draftEditVersion = useRef(0);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<Record<string, "sending" | "saved" | "error">>({});
  const messagesEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  useEffect(
    () => () => {
      window.speechSynthesis?.cancel();
    },
    [],
  );

  const sendMessage = async (text: string, action?: AssistantAction, fromComposer = false) => {
    const content = text.trim();
    if (!content || sendingRef.current) return;
    sendingRef.current = true;
    const requestToken = getApiToken();

    const outgoing = createMessage("user", content);
    const history = [...messages, outgoing];
    setMessages(history);
    const submittedDraftVersion = draftEditVersion.current;
    if (fromComposer) setDraft("");
    setSending(true);
    try {
      if (!isAdmin) {
        const response = await api.assistant.workflow(action ? "" : content, conversationId.current, action);
        if (getApiToken() !== requestToken) return;
        conversationId.current = response.conversation_id;
        setMessages((current) => [...current, { ...createMessage("assistant", response.reply.text), workflow: response.reply }]);
        return;
      }
      const response = await api.assistant.chat(
        history
          .filter((message) => !message.failed)
          .slice(-16)
          .map(({ role: messageRole, content: messageContent }) => ({
            role: messageRole,
            content: messageContent,
          })),
      );
      if (getApiToken() !== requestToken) return;
      setMessages((current) => [
        ...current,
        createMessage("assistant", response.reply),
      ]);
    } catch {
      if (getApiToken() !== requestToken) return;
      if (fromComposer && draftEditVersion.current === submittedDraftVersion) {
        setDraft(text);
      }
      // A failed response does not prove that a confirmation was never processed.
      const message = action?.type === "confirm"
        ? "LuckySeva AI couldn't verify the result. Check your bookings or jobs before trying again."
        : action
          ? "LuckySeva AI couldn't complete this step. Start a new request to see your current options."
          : "LuckySeva AI couldn't reply right now. Please try again.";
      setMessages((current) => [
        ...current.map((item) => item.id === outgoing.id ? { ...item, failed: true } : item),
        createMessage("assistant", message, true),
      ]);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const followAction = (action: AssistantReply["actions"][number]) => {
    if (action.type === "login") {
      navigate({ name: isProvider ? "provider-auth" : "auth" });
    } else if (action.type === "navigate") {
      switch (action.screen) {
        case "booking": if (action.id) navigate({ name: "booking", serviceId: action.id }); break;
        case "service": if (action.id) navigate({ name: "service", id: action.id }); break;
        case "invoice": if (action.id) navigate({ name: "invoice", bookingId: action.id }); break;
        case "bookings": navigate({ name: "bookings" }); break;
        case "help": navigate({ name: "help" }); break;
        case "provider-profile": navigate({ name: "provider-profile" }); break;
      }
    } else if (action.type !== "link") {
      const { type, token, value } = action as AssistantAction;
      void sendMessage(action.label, { type, token, value });
    }
  };

  const rateReply = async (messageId: string, kind: "helpful" | "unhelpful") => {
    setFeedback((current) => ({ ...current, [messageId]: "sending" }));
    try {
      const feedbackId = messageId.length === 36 ? messageId : undefined;
      await api.assistant.feedback(kind, feedbackId);
      setFeedback((current) => ({ ...current, [messageId]: "saved" }));
    } catch {
      setFeedback((current) => ({ ...current, [messageId]: "error" }));
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void sendMessage(draft, undefined, true);
  };

  const speak = (text: string) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = navigator.language || "en-IN";
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="flex h-full flex-col bg-[#f5f6fa] dark:bg-gray-950">

      {/* ── Gradient Header ── */}
      <div
        className="relative shrink-0 px-4 pb-7 pt-4"
        style={{ background: "linear-gradient(135deg,#059669 0%,#047857 100%)" }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={back}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/30 active:scale-95"
          >
            <Icons.X size={16} />
          </button>

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/20">
            <Icons.Sparkles size={18} className="text-white" />
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-[15px] font-bold leading-tight tracking-tight">
              <span className="text-black dark:text-gray-100">Lucky</span><span className="text-orange-500">Seva</span>{' '}
              <span className="text-emerald-200">AI</span>
            </h1>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 rounded-full bg-emerald-300"
                style={{ animation: sending ? "none" : "ls-pulse 2s ease-in-out infinite" }}
              />
              <p className="text-[11px] font-medium text-emerald-100">
                {sending ? "Typing…" : "Online · Here to help"}
              </p>
            </div>
          </div>
        </div>

        {/* Wave cutout */}
        <svg
          viewBox="0 0 400 20"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 right-0 w-full"
          style={{ height: 20, display: "block" }}
        >
          <path className="fill-[#f5f6fa] dark:fill-gray-950" d="M0,0 C100,20 300,20 400,0 L400,20 L0,20 Z" />
        </svg>

        <style>{`@keyframes ls-pulse{0%,100%{opacity:1}50%{opacity:.4}}`}</style>
      </div>

      {/* ── Messages ── */}
      <section className="no-scrollbar flex-1 overflow-y-auto px-4 pb-3 pt-5">

        {/* Welcome bubble */}
        <div className="mb-4 flex items-end gap-2">
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600"
            style={{ boxShadow: "0 2px 8px rgba(5,150,105,.35)" }}
          >
            <Icons.Sparkles size={13} className="text-white" />
          </div>
          <div className="max-w-[80%]">
            <div
              className="rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-sm leading-relaxed text-gray-800 dark:bg-gray-800 dark:text-gray-100"
              style={{ boxShadow: "0 2px 12px rgba(0,0,0,.08)" }}
            >
              {messages[0].content}
            </div>
            <p className="ml-1 mt-1 text-[10px] text-gray-400">
              <span className="text-black dark:text-gray-100">Lucky</span><span className="text-orange-500">Seva</span> · now
            </p>
          </div>
        </div>

        {/* Suggested chips */}
        {messages.length === 1 && (
          <div className="mb-3 space-y-2">
            <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-widest text-gray-400">
              Suggested
            </p>
            {prompts.map((prompt) => (
              <button
                key={prompt}
                onClick={() => void sendMessage(prompt)}
                disabled={sending}
                className="group flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left text-[13px] font-medium text-gray-700 transition hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50 active:scale-[.98] dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
                style={{ boxShadow: "0 2px 8px rgba(0,0,0,.06)" }}
              >
                <Icons.MessageCircle size={14} className="shrink-0 text-emerald-500 group-hover:text-emerald-700" />
                <span className="flex-1 leading-snug">{prompt}</span>
                <Icons.ChevronRight size={13} className="shrink-0 text-gray-300 group-hover:text-emerald-400" />
              </button>
            ))}
          </div>
        )}

        {/* Conversation */}
        {messages.length > 1 && (
          <div className="space-y-3">
            {messages.slice(1).map((message) => (
              <article
                key={message.id}
                className={`flex items-end gap-2 ${message.role === "user" ? "flex-row-reverse" : "flex-row"}`}
              >
                {message.role === "assistant" && (
                  <div
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600"
                    style={{ boxShadow: "0 2px 8px rgba(5,150,105,.35)" }}
                  >
                    <Icons.Sparkles size={12} className="text-white" />
                  </div>
                )}

                <div className={`flex max-w-[76%] flex-col gap-1 ${message.role === "user" ? "items-end" : "items-start"}`}>
                  <div
                    className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      message.role === "user"
                        ? "rounded-br-sm text-white"
                        : message.failed
                          ? "rounded-bl-sm bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
                          : "rounded-bl-sm bg-white text-gray-800 dark:bg-gray-800 dark:text-gray-100"
                    }`}
                    style={
                      message.role === "user"
                        ? { background: "linear-gradient(135deg,#059669 0%,#047857 100%)", boxShadow: "0 4px 14px rgba(5,150,105,.35)" }
                        : { boxShadow: "0 2px 12px rgba(0,0,0,.08)" }
                    }
                  >
                    {message.role === "assistant" && message.failed && (
                      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        <Icons.AlertCircle size={12} />
                        <span>Could not deliver</span>
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{message.content}</p>
                    {message.workflow?.cards.map((card, index) => (
                      <div key={index} className="mt-2 border-t border-gray-200 pt-2 dark:border-gray-700">
                        {card.title && <p className="font-semibold">{card.title}</p>}
                        {card.subtitle && <p>{card.subtitle}</p>}
                        {card.price && <p>{card.price}</p>}
                        {card.note && <p>{card.note}</p>}
                        {card.status && <p>{card.status}</p>}
                        {card.when && <p>{card.when}</p>}
                        {card.rows?.map((row, rowIndex) => <p key={rowIndex}>{row.label} {row.value}</p>)}
                      </div>
                    ))}
                    {message === messages[messages.length - 1] && message.workflow && (
                      <div className="flex flex-wrap gap-2">
                        {message.workflow.quick_replies.map((item, index) => (
                          <button type="button" key={`reply-${index}`} disabled={sending} className="mt-2 rounded-full border px-3 py-1"
                            onClick={() => void sendMessage(item.message || item.label, item.action)}>{item.label}</button>
                        ))}
                        {message.workflow.actions.filter((action) => action.type !== "link").map((action, index) => (
                          <button type="button" key={`action-${index}`} disabled={sending} className="mt-2 rounded-full border px-3 py-1"
                            onClick={() => followAction(action)}>{action.label}</button>
                        ))}
                      </div>
                    )}
                    {message.role === "assistant" && !message.failed && (
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                        <button type="button" onClick={() => speak(message.content)} aria-label="Read aloud" className="inline-flex items-center gap-1">
                          <Icons.Volume2 size={14} /> Listen
                        </button>
                        {feedback[message.id] === "saved" ? (
                          <span role="status">Feedback saved</span>
                        ) : (
                          <>
                            <button type="button" disabled={feedback[message.id] === "sending"} onClick={() => void rateReply(message.id, "helpful")} aria-label="Helpful reply">
                              <Icons.ThumbsUp size={14} />
                            </button>
                            <button type="button" disabled={feedback[message.id] === "sending"} onClick={() => void rateReply(message.id, "unhelpful")} aria-label="Unhelpful reply">
                              <Icons.ThumbsDown size={14} />
                            </button>
                          </>
                        )}
                        {feedback[message.id] === "error" && <span role="status">Could not save. Try again.</span>}
                      </div>
                    )}
                  </div>
                  <p className="px-1 text-[10px] text-gray-400 dark:text-gray-500">
                    {message.role === "user" ? "You" : (
                      <>
                        <span className="text-black dark:text-gray-100">Lucky</span><span className="text-orange-500">Seva</span>
                      </>
                    )} · now
                  </p>
                </div>
              </article>
            ))}

            {/* Typing dots */}
            {sending && (
              <div className="flex items-end gap-2">
                <div
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600"
                  style={{ boxShadow: "0 2px 8px rgba(5,150,105,.35)" }}
                >
                  <Icons.Sparkles size={12} className="text-white" />
                </div>
                <div
                  className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm bg-white px-4 py-3 dark:bg-gray-800"
                  style={{ boxShadow: "0 2px 12px rgba(0,0,0,.08)" }}
                >
                  <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-400 [animation-duration:1s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-400 [animation-delay:150ms] [animation-duration:1s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-400 [animation-delay:300ms] [animation-duration:1s]" />
                </div>
              </div>
            )}
          </div>
        )}

        <div ref={messagesEnd} className="h-3" />
      </section>

      {/* ── Input Footer ── */}
      <div className="shrink-0 bg-white px-4 pb-5 pt-3 shadow-[0_-4px_24px_rgba(0,0,0,0.07)] dark:bg-gray-900 dark:shadow-[0_-4px_24px_rgba(0,0,0,0.3)]">
        <form onSubmit={submit} className="flex items-end gap-2">
          <div className="relative flex-1">
            <textarea
              value={draft}
              onChange={(e) => {
                draftEditVersion.current += 1;
                setDraft(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage(draft, undefined, true);
                }
              }}
              maxLength={2000}
              rows={1}
              placeholder="Type a message..."
              aria-label="Message LuckySeva AI"
              className="max-h-28 min-h-10 w-full resize-none rounded-2xl bg-gray-100 px-4 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:bg-gray-50 focus:ring-2 focus:ring-emerald-400/40 dark:bg-gray-800 dark:text-gray-100 dark:placeholder:text-gray-500"
            />
          </div>

          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            style={{ background: "linear-gradient(135deg,#059669 0%,#047857 100%)", boxShadow: "0 4px 12px rgba(5,150,105,.4)" }}
          >
            {sending ? (
              <Icons.LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Icons.Send size={15} />
            )}
          </button>
        </form>

        <p className="mt-2 text-center text-[10px] text-gray-400 dark:text-gray-500">
          Never share OTPs or passwords · Powered by{' '}
          <span className="text-black dark:text-gray-100">Lucky</span><span className="text-orange-500">Seva</span> AI
        </p>
      </div>
    </div>
  );
};
