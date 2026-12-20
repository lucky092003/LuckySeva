import { useTranslation } from "@/i18n/language";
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

const statusColors = new Map<string, string>(Object.entries({
  confirmed: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  completed: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  pending: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  cancelled: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
}));

const bookingDate = (value: string, language: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{1,2}:\d{2}(?: [AP]M)?)$/.exec(value);
  if (!match) return value;
  const [, year, month, day, time] = match;
  const date = new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))));
  return `${date} · ${time}`;
};

type QuickReply = AssistantReply["quick_replies"][number];

const selectionRef = (item: QuickReply) =>
  item.action?.type === "pick" ? item.action.value : undefined;

const isBookingCard = (card: AssistantReply["cards"][number]) => card.type === "booking";

const AssistantCards = ({ cards, bookingPicks, onPick, sending }: {
  cards: AssistantReply["cards"];
  bookingPicks?: ReadonlyMap<string, QuickReply>;
  onPick: (item: QuickReply, restoreComposerFocus: boolean) => void;
  sending: boolean;
}) => {
  const { t, language } = useTranslation();
  if (!cards.length) return null;

  const visibleCount = cards.every(isBookingCard) ? 3 : cards.length;
  const renderCard = (card: AssistantReply["cards"][number], index: number) => {
    const pick = isBookingCard(card) && card.ref ? bookingPicks?.get(card.ref) : undefined;
    return (
      <div key={card.ref || index} className="rounded-2xl border border-gray-200/90 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
          {card.title && <p className="min-w-0 break-words font-semibold leading-snug">{card.title}</p>}
          {card.status && (
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${statusColors.get(card.status.toLowerCase()) ?? "bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-100"}`}>
              {card.status.replace(/_/g, " ")}
            </span>
          )}
        </div>
        {card.when && (
          <p className="mt-2 flex items-center gap-1.5 text-xs tabular-nums text-gray-600 dark:text-gray-300">
            <Icons.CalendarDays size={14} className="shrink-0" aria-hidden="true" />
            {bookingDate(card.when, language)}
          </p>
        )}
        {card.subtitle && <p>{card.subtitle}</p>}
        {card.price && <p className="font-medium">{card.price}</p>}
        {card.note && <p>{card.note}</p>}
        {card.rows?.map((row, rowIndex) => <p key={rowIndex}>{row.label} {row.value}</p>)}
        {pick && (
          <button
            type="button"
            disabled={sending}
            aria-label={`${t("Select booking")}: ${card.title || pick.label}${card.when ? `, ${bookingDate(card.when, language)}` : ""}`}
            onClick={(event) => onPick(pick, event.detail === 0)}
            className="mt-2 min-h-11 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-900 hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100"
          >
            {t("Select booking")}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="mt-3 space-y-2">
      {cards.slice(0, visibleCount).map(renderCard)}
      {cards.length > visibleCount && (
        <details className="group">
          <summary className="cursor-pointer rounded-lg px-2 py-2 text-sm font-medium text-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 dark:text-emerald-300">
            <span className="group-open:hidden">{t("Show {count} more bookings", { count: cards.length - visibleCount })}</span>
            <span className="hidden group-open:inline">{t("Show fewer bookings")}</span>
          </summary>
          <div className="mt-2 space-y-2">{cards.slice(visibleCount).map(renderCard)}</div>
        </details>
      )}
    </div>
  );
};

export const AssistantScreen = () => {
  const { t } = useTranslation();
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
  const audience = isAdmin ? "Platform assistant" : isProvider ? "Partner assistant" : "Home services assistant";
  const [messages, setMessages] = useState<ChatMessage[]>([
    createMessage("assistant", greeting),
  ]);
  const [draft, setDraft] = useState("");
  const draftEditVersion = useRef(0);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<Record<string, "sending" | "saved" | "error">>({});
  const messageList = useRef<HTMLElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const latestMessage = messages[messages.length - 1];
  const announcement = messages.length > 1 && latestMessage.role === "assistant" ? latestMessage : null;

  useEffect(() => {
    const list = messageList.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, sending]);

  useEffect(
    () => () => {
      window.speechSynthesis?.cancel();
    },
    [],
  );

  const sendMessage = async (
    text: string,
    action?: AssistantAction,
    { fromComposer = false, restoreComposerFocus = false } = {},
  ) => {
    const content = text.trim();
    if (!content || sendingRef.current) return;
    sendingRef.current = true;
    if (restoreComposerFocus) composer.current?.focus({ preventScroll: true });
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
        ? t("LuckySeva AI couldn't verify the result. Check your bookings or jobs before trying again.")
        : action
          ? t("LuckySeva AI couldn't complete this step. Start a new request to see your current options.")
          : t("LuckySeva AI couldn't reply right now. Please try again.");
      setMessages((current) => [
        ...current.map((item) => item.id === outgoing.id ? { ...item, failed: true } : item),
        createMessage("assistant", message, true),
      ]);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const followAction = (action: AssistantReply["actions"][number], restoreComposerFocus: boolean) => {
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
      void sendMessage(action.label, { type, token, value }, { restoreComposerFocus });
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
    void sendMessage(draft, undefined, { fromComposer: true });
  };

  const speak = (text: string) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = navigator.language || "en-IN";
    window.speechSynthesis.speak(utterance);
  };

  const latestWorkflow = latestMessage?.workflow;
  const bookingRefs = new Set(latestWorkflow?.cards.filter(isBookingCard).map((card) => card.ref));
  const bookingPicks = new Map<string, QuickReply>();
  const otherReplies = (latestWorkflow?.quick_replies ?? []).filter((item) => {
    const ref = selectionRef(item);
    if (!ref || !bookingRefs.has(ref)) return true;
    bookingPicks.set(ref, item);
    return false;
  });
  const onPick = (item: QuickReply, restoreComposerFocus: boolean) =>
    void sendMessage(item.message || item.label, item.action, { restoreComposerFocus });

  return (
    <div className={`flex h-full min-h-0 flex-col overflow-hidden dark:bg-gray-950 ${isAdmin ? 'bg-[#f3f7f5]' : 'bg-(--ls-canvas) wrap-anywhere [&_article_button]:min-h-11 [&_article_button]:min-w-11'}`}>

      {/* ── Gradient Header ── */}
      <div
        className="shrink-0 border-b border-emerald-900/80 px-4 pb-4 pt-[max(1rem,var(--safe-area-top))] sm:px-6"
        style={{ background: "radial-gradient(ellipse at top right, #126850 0%, transparent 65%), linear-gradient(135deg, #102e26, #104837)" }}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/10">
            <Icons.Sparkles size={18} className="text-white" />
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-base font-semibold leading-tight tracking-tight">
              <span className="text-white">LuckySeva AI</span>
            </h1>
            <p role="status" className="mt-0.5 text-xs text-emerald-100">
              {sending ? t("Typing…") : t(audience)}
            </p>
          </div>
          <button
            type="button"
            onClick={back}
            aria-label={t("Close assistant")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white active:scale-95"
          >
            <Icons.X size={16} />
          </button>
        </div>
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement && (
          <span key={announcement.id}>
            {announcement.failed ? t("Could not deliver") + ": " : "LuckySeva AI: "}{announcement.content}
          </span>
        )}
      </div>

      {/* ── Messages ── */}
      <section ref={messageList} aria-label={t("Conversation")} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">

        {messages.length === 1 && (
          <div className="mx-auto max-w-md pb-4 pt-3 sm:pt-8">
            <div className="mb-7">
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 ring-1 ring-inset ring-emerald-900/10 dark:bg-emerald-950 dark:text-emerald-200 dark:ring-emerald-500/20">
                <Icons.Sparkles size={22} aria-hidden="true" />
              </div>
              <h2 className="text-3xl font-semibold leading-tight tracking-tight text-gray-950 dark:text-white">
                {t("How can I help?")}
              </h2>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                {isAdmin
                  ? "Ask about platform activity, bookings, or payments."
                  : isProvider
                    ? t("Get help with assigned jobs, earnings, or payouts.")
                    : t("Find the right service or get help with your bookings.")}
              </p>
            </div>
            <div className="space-y-2">
              {prompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={(event) => void sendMessage(prompt, undefined, { restoreComposerFocus: event.detail === 0 })}
                  disabled={sending}
                  className="group flex min-h-14 w-full items-center gap-3 rounded-2xl border border-gray-200 bg-white px-3 py-2 text-left text-sm font-medium text-gray-800 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-100 dark:hover:border-emerald-700 dark:hover:bg-emerald-950"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                    <Icons.MessageCircle size={15} aria-hidden="true" />
                  </span>
                  <span className="flex-1 leading-snug">{t(prompt)}</span>
                  <Icons.ChevronRight size={16} className="shrink-0 text-gray-500 group-hover:text-emerald-700 dark:text-gray-400" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Conversation */}
        {messages.length > 1 && (
          <div className="mx-auto max-w-xl space-y-5">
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

                <div className={`flex min-w-0 flex-col gap-1 ${message.role === "user" ? "max-w-[84%] items-end" : "max-w-[calc(100%_-_2.25rem)] items-start"}`}>
                  <div
                    className={`min-w-0 max-w-full break-words rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      message.role === "user"
                        ? "rounded-br-sm text-white"
                        : message.failed
                          ? "rounded-bl-sm bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
                          : "rounded-bl-sm border border-gray-200 bg-white text-gray-800 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-100"
                    }`}
                    style={
                      message.role === "user"
                        ? { background: "linear-gradient(135deg,#047857 0%,#065f46 100%)", boxShadow: "0 2px 8px rgba(5, 80, 57, .15)" }
                        : undefined
                    }
                  >
                    {message.role === "assistant" && message.failed && (
                      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        <Icons.AlertCircle size={12} />
                        <span>{t("Could not deliver")}</span>
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{message.content}</p>
                    {message.workflow && (
                      <AssistantCards cards={message.workflow.cards} bookingPicks={message === latestMessage ? bookingPicks : undefined} onPick={onPick} sending={sending} />
                    )}
                    {message === latestMessage && message.workflow && (
                      <div className="flex flex-wrap gap-2">
                        {otherReplies.map((item, index) => (
                          <button type="button" key={`reply-${index}`} disabled={sending} className="mt-2 min-h-11 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100"
                            onClick={(event) => onPick(item, event.detail === 0)}>{item.label}</button>
                        ))}
                        {message.workflow.actions.filter((action) => action.type !== "link").map((action, index) => (
                          <button type="button" key={`action-${index}`} disabled={sending} className="mt-2 min-h-11 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100"
                            onClick={(event) => followAction(action, event.detail === 0)}>{action.label}</button>
                        ))}
                      </div>
                    )}
                    {message.role === "assistant" && !message.failed && (
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                        <button type="button" onClick={() => speak(message.content)} aria-label={t("Read aloud")} className="inline-flex items-center gap-1">
                          <Icons.Volume2 size={14} /> {t("Listen")}
                        </button>
                        {feedback[message.id] === "saved" ? (
                          <span role="status">{t("Feedback saved")}</span>
                        ) : (
                          <>
                            <button type="button" disabled={feedback[message.id] === "sending"} onClick={() => void rateReply(message.id, "helpful")} aria-label={t("Helpful reply")}>
                              <Icons.ThumbsUp size={14} />
                            </button>
                            <button type="button" disabled={feedback[message.id] === "sending"} onClick={() => void rateReply(message.id, "unhelpful")} aria-label={t("Unhelpful reply")}>
                              <Icons.ThumbsDown size={14} />
                            </button>
                          </>
                        )}
                        {feedback[message.id] === "error" && <span role="status">{t("Could not save. Try again.")}</span>}
                      </div>
                    )}
                  </div>
                  <p className="px-1 text-[10px] text-gray-400 dark:text-gray-500">
                    {message.role === "user" ? t("You") : (
                      <>
                        <span className="text-black dark:text-gray-100">Lucky</span><span className="text-orange-500">Seva</span>
                      </>
                    )} · {t("now")}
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
      </section>

      {/* ── Input Footer ── */}
      <div className="shrink-0 border-t border-gray-200 bg-white px-4 pb-[max(0.75rem,var(--safe-area-bottom))] pt-3 dark:border-gray-800 dark:bg-gray-900">
        <form onSubmit={submit} className="mx-auto flex max-w-xl items-end gap-2 rounded-2xl border border-gray-200 bg-[#f6f8f7] p-1.5 transition focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15 dark:border-gray-700 dark:bg-gray-950">
          <div className="min-w-0 flex-1">
            <textarea
              ref={composer}
              value={draft}
              onChange={(e) => {
                draftEditVersion.current += 1;
                setDraft(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void sendMessage(draft, undefined, { fromComposer: true });
                }
              }}
              maxLength={2000}
              rows={1}
              placeholder={t("Type a message...")}
              aria-label={t("Message LuckySeva AI")}
              className="block max-h-28 min-h-11 w-full resize-none bg-transparent px-3 py-2.5 text-base leading-6 text-gray-900 outline-none placeholder:text-gray-600 dark:text-gray-100 dark:placeholder:text-gray-400"
            />
          </div>

          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label={t("Send")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ background: "linear-gradient(135deg,#059669 0%,#047857 100%)", boxShadow: "0 4px 12px rgba(5,150,105,.4)" }}
          >
            {sending ? (
              <Icons.LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Icons.Send size={15} />
            )}
          </button>
        </form>

        <p className="mt-2 text-center text-xs text-gray-600 dark:text-gray-400">
          {t("Never share OTPs or passwords.")}
        </p>
      </div>
    </div>
  );
};
