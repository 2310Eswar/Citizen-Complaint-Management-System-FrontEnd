import React, { useEffect, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  Check,
  FilePlus2,
  Loader2,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  formatAssistantDisplayText,
  requestAiDescribeAssist,
  type AiChatTurn,
} from '@/api/aiApi';
import { parseApiError } from '@/utils/apiError';

interface AssistantMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  suggestedDescription?: string | null;
  blocked?: boolean;
}

export interface AiDescriptionAssistantProps {
  categoryName?: string;
  address?: string;
  wardLabel?: string;
  currentDescription: string;
  onUseDescription: (text: string) => void;
  onAppendDescription: (text: string) => void;
  /** Increment whenever the wizard submits or resets to clear local chat history. */
  resetToken?: string | number;
}

/**
 * Reusable AI Description Assistant connected to the server-side Gemini endpoint.
 * Opens a responsive slide-in side drawer (desktop) / bottom sheet (mobile) with
 * quick-action chips, live streaming/JSON replies, accessible focus trapping, Esc close,
 * retry handling, and one-click Apply / Append actions for the description textarea.
 */
export const AiDescriptionAssistant: React.FC<AiDescriptionAssistantProps> = ({
  categoryName,
  address,
  wardLabel,
  currentDescription,
  onUseDescription,
  onAppendDescription,
  resetToken = 0,
}) => {
  const { t, i18n } = useTranslation();
  const reduceMotion = Boolean(useReducedMotion());

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [draftInput, setDraftInput] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Clear local chat state when parent wizard submits or resets
  useEffect(() => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setDraftInput('');
    setStreamingText('');
    setErrorMsg(null);
    setLastFailedPrompt(null);
    setLoading(false);
    setOpen(false);
  }, [resetToken]);

  // Smoothly auto-scroll to newest bubble or typing indicator
  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView?.({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'end',
    });
  }, [messages, streamingText, loading, errorMsg, open, reduceMotion]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const quickChips = [
    {
      id: 'help',
      label: t('aiAssist.chips.helpDescribe', 'Help me describe this'),
      prompt: t('aiAssist.chips.helpDescribe', 'Help me describe this'),
    },
    {
      id: 'improve',
      label: t('aiAssist.chips.improveText', 'Improve my text'),
      prompt: t('aiAssist.chips.improveText', 'Improve my text'),
    },
    {
      id: 'shorter',
      label: t('aiAssist.chips.makeShorter', 'Make it shorter'),
      prompt: t('aiAssist.chips.makeShorter', 'Make it shorter'),
    },
    {
      id: 'tamil',
      label: t('aiAssist.chips.translateTamil', 'Translate to Tamil'),
      prompt: t('aiAssist.chips.translateTamil', 'Translate to Tamil'),
    },
    {
      id: 'english',
      label: t('aiAssist.chips.translateEnglish', 'Translate to English'),
      prompt: t('aiAssist.chips.translateEnglish', 'Translate to English'),
    },
    {
      id: 'safety',
      label: t('aiAssist.chips.addSafety', 'Add safety details'),
      prompt: t('aiAssist.chips.addSafety', 'Add safety details'),
    },
  ];

  const handleSend = async (overrideText?: string, isRetry = false) => {
    const trimmed = (overrideText ?? draftInput).trim();
    if (!trimmed || loading) return;

    setErrorMsg(null);
    setLastFailedPrompt(null);

    let priorMessages = messages;
    if (!isRetry) {
      const userTurn: AssistantMessage = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        text: trimmed,
      };
      priorMessages = [...messages, userTurn];
      setMessages(priorMessages);
      if (!overrideText) {
        setDraftInput('');
      }
    }

    const historyToSend: AiChatTurn[] = priorMessages
      .slice(0, -1)
      .slice(-10)
      .map((m) => ({
        role: m.role,
        text: m.text.slice(0, 2000),
      }));

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setLoading(true);
    setStreamingText('');

    try {
      const uiLang = i18n.language?.startsWith('ta') ? 'ta' : 'en';
      const result = await requestAiDescribeAssist(
        {
          message: trimmed,
          categoryName: categoryName || undefined,
          address: address || undefined,
          wardLabel: wardLabel || undefined,
          currentDescription: currentDescription.trim() || undefined,
          language: uiLang,
          history: historyToSend,
        },
        {
          signal: controller.signal,
          forceNonStreaming: isRetry,
          onChunk: (partial) => setStreamingText(partial),
        }
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'model',
          text: result.reply,
          suggestedDescription: result.suggestedDescription ?? null,
          blocked: result.blocked,
        },
      ]);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError' && controller.signal.aborted) {
        return;
      }
      const parsed = parseApiError(
        err,
        t(
          'aiAssist.genericError',
          'Unable to reach CivicCare Assistant right now. You can retry or type your description manually.'
        )
      );
      setErrorMsg(parsed.message);
      setLastFailedPrompt(trimmed);
    } finally {
      setStreamingText('');
      setLoading(false);
    }
  };

  const handleUseSuggested = (text: string) => {
    const clamped = text.trim().slice(0, 2000);
    onUseDescription(clamped);
    toast.success(t('aiAssist.appliedToast', 'Description updated'));
  };

  const handleAppendSuggested = (text: string) => {
    onAppendDescription(text.trim());
    toast.success(t('aiAssist.appendedToast', 'Appended to description'));
  };

  const handleClear = () => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setStreamingText('');
    setErrorMsg(null);
    setLastFailedPrompt(null);
    setLoading(false);
    inputRef.current?.focus();
  };

  const contextTags = [categoryName, wardLabel].filter((v): v is string => Boolean(v && v.trim()));

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          data-testid="ai-assistant-trigger"
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-solid)] shadow-xs transition-[transform,background-color,color,box-shadow] duration-150 hover:-translate-y-0.5 hover:bg-[var(--accent-solid)] hover:text-white active:scale-[0.97] motion-reduce:transform-none"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t('aiAssist.buttonLabel', 'AI Assistant')}</span>
        </button>
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="civic-dialog-overlay fixed inset-0 z-40 bg-black/45 backdrop-blur-sm" />
        <DialogPrimitive.Content
          data-testid="ai-assistant-drawer"
          className="civic-ai-drawer fixed z-50 flex flex-col overflow-hidden border border-border bg-[var(--shell)] shadow-floating focus:outline-none dark:border-white/[0.1] max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:max-h-[88vh] max-sm:rounded-t-[20px] sm:inset-y-3 sm:left-auto sm:right-3 sm:w-[440px] sm:rounded-[20px]"
        >
          {/* Drawer Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border bg-[var(--hero-tint)]/55 px-4 py-3.5 dark:border-white/[0.08]">
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="civic-tile-accent flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px]">
                <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <DialogPrimitive.Title className="font-display text-base font-extrabold tracking-tight text-ink">
                  {t('aiAssist.drawerTitle', 'CivicCare Assistant')}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs leading-snug text-ink-muted">
                  {t(
                    'aiAssist.drawerSubtitle',
                    'Draft a clear, factual issue description (10–2000 characters).'
                  )}
                </DialogPrimitive.Description>
                {contextTags.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {contextTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-border bg-[var(--shell)]/85 px-2 py-0.5 text-[11px] font-medium text-ink-muted dark:border-white/[0.1]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label={t('aiAssist.clearChat', 'Clear chat')}
                  title={t('aiAssist.clearChat', 'Clear chat')}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <DialogPrimitive.Close
                aria-label={t('aiAssist.closeLabel', 'Close assistant')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>
          </div>

          {/* Scrollable Message Thread */}
          <div
            aria-live="polite"
            aria-relevant="additions text"
            className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
          >
            {messages.length === 0 && !loading && !errorMsg && (
              <div className="rounded-[18px] border border-dashed border-border-strong/70 bg-[var(--surface-2)] p-4 text-sm">
                <p className="font-semibold text-ink">
                  {t('aiAssist.emptyTitle', 'Need help writing your complaint description?')}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {t(
                    'aiAssist.emptyBody',
                    'Share what happened, nearby landmark, duration, or safety hazard—or pick a quick prompt below. Photos and personal details are never sent.'
                  )}
                </p>
              </div>
            )}

            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const displayBody = isUser ? msg.text : formatAssistantDisplayText(msg.text);

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-[18px] px-3.5 py-2.5 text-[14px] leading-relaxed ${
                      isUser
                        ? 'bg-gradient-to-r from-[#ff5a28] to-[#d93a0b] text-white shadow-xs'
                        : msg.blocked
                          ? 'border border-amber-signal/40 bg-amber-bg text-ink'
                          : 'border border-border bg-[var(--surface-2)] text-ink dark:border-white/[0.08]'
                    }`}
                  >
                    {msg.blocked && (
                      <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-text">
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('aiAssist.drawerTitle', 'CivicCare Assistant')}</span>
                      </div>
                    )}
                    <p className="whitespace-pre-wrap break-words">{displayBody}</p>
                  </div>

                  {!isUser && msg.suggestedDescription && (
                    <div className="w-full max-w-[92%] space-y-2 rounded-[16px] border border-[var(--accent)]/30 bg-[var(--accent-soft)]/55 p-3 dark:border-[var(--accent)]/35 dark:bg-[var(--surface-2)]">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--accent-solid)]">
                        <span>{t('aiAssist.suggestedDraftLabel', 'Suggested description')}</span>
                        <span className="font-ticket tabular-nums text-ink-muted">
                          {msg.suggestedDescription.length}/2000
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-ink">
                        {msg.suggestedDescription}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleUseSuggested(msg.suggestedDescription!)}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[var(--accent-solid)] px-3 py-1 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-hover active:scale-[0.97]"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('aiAssist.useDescription', 'Use this description')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAppendSuggested(msg.suggestedDescription!)}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-border bg-[var(--shell)] px-3 py-1 text-xs font-semibold text-ink transition hover:border-border-strong hover:bg-surface-muted active:scale-[0.97]"
                        >
                          <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('aiAssist.appendDescription', 'Append to description')}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <div className="flex items-start">
                <div className="max-w-[88%] rounded-[18px] border border-border bg-[var(--surface-2)] px-3.5 py-2.5 text-sm text-ink dark:border-white/[0.08]">
                  {streamingText ? (
                    <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed">
                      {formatAssistantDisplayText(streamingText)}
                    </p>
                  ) : (
                    <div
                      className="flex items-center gap-1.5 py-1"
                      aria-label={t('aiAssist.typing', 'CivicCare Assistant is typing...')}
                    >
                      <span className="civic-typing-dot h-2 w-2 rounded-full bg-[var(--accent)]" />
                      <span
                        className="civic-typing-dot h-2 w-2 rounded-full bg-[var(--accent)]"
                        style={{ animationDelay: '0.18s' }}
                      />
                      <span
                        className="civic-typing-dot h-2 w-2 rounded-full bg-[var(--accent)]"
                        style={{ animationDelay: '0.36s' }}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-crimson/40 bg-crimson-bg px-3.5 py-2.5 text-xs text-crimson"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="font-medium leading-relaxed">{errorMsg}</span>
                </div>
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={() => void handleSend(lastFailedPrompt, true)}
                    className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full border border-crimson/45 bg-[var(--shell)] px-3 py-1 font-semibold text-crimson transition hover:bg-crimson hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>{t('aiAssist.retry', 'Retry')}</span>
                  </button>
                )}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick-action chips */}
          <div className="border-t border-border/70 bg-[var(--surface-2)]/65 px-3.5 py-2.5 dark:border-white/[0.06]">
            <div className="flex flex-wrap gap-1.5">
              {quickChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  disabled={loading}
                  onClick={() => void handleSend(chip.prompt)}
                  className="inline-flex min-h-[32px] items-center rounded-full border border-border bg-[var(--shell)] px-3 py-1 text-xs font-medium text-ink transition hover:border-[var(--accent)]/50 hover:text-[var(--accent-solid)] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.1]"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="flex items-end gap-2 border-t border-border bg-[var(--shell)] px-3.5 py-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/[0.08]"
          >
            <textarea
              ref={inputRef}
              rows={2}
              maxLength={2000}
              value={draftInput}
              disabled={loading}
              aria-label={t('aiAssist.inputPlaceholder', 'Ask CivicCare Assistant or describe the issue...')}
              placeholder={t(
                'aiAssist.inputPlaceholder',
                'Ask CivicCare Assistant or describe the issue...'
              )}
              onChange={(e) => setDraftInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              className="max-h-28 min-h-[54px] flex-1 resize-none rounded-[18px] border border-border bg-[var(--surface-2)] px-3.5 py-2.5 text-sm leading-snug text-ink placeholder:text-ink-muted/65 focus:border-[var(--accent)] focus:bg-[var(--shell)] focus:outline-none focus:ring-[3px] focus:ring-[var(--accent-soft)] disabled:opacity-60 sm:min-h-[48px]"
            />
            <button
              type="submit"
              disabled={!draftInput.trim() || loading}
              aria-label={t('aiAssist.sendLabel', 'Send message')}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#ff5a28] to-[#d93a0b] text-white shadow-sm transition hover:shadow-[var(--shadow-accent)] active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {loading ? (
                <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4.5 w-4.5" aria-hidden="true" />
              )}
            </button>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
