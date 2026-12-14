import { api, getAccessToken, refreshAccessToken } from '@/api/client';

export const STREAM_IDLE_TIMEOUT_MS = 25_000;

export interface AiChatTurn {
  role: 'user' | 'model';
  text: string;
}

export interface AiDescribeAssistRequest {
  message: string;
  categoryName?: string;
  address?: string;
  wardLabel?: string;
  currentDescription?: string;
  language?: 'en' | 'ta';
  history?: AiChatTurn[];
}

export interface AiDescribeAssistResponse {
  reply: string;
  suggestedDescription?: string | null;
  blocked: boolean;
}

class AiStreamError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiStreamError';
  }
}

export function extractSuggestedDescription(rawReply: string): string | null {
  if (!rawReply) return null;
  const match = rawReply.match(/\[DESCRIPTION\]\s*([\s\S]*?)\s*\[\/DESCRIPTION\]/i);
  if (!match || !match[1]) return null;
  const cleaned = match[1].trim();
  return cleaned.length > 0 ? cleaned.slice(0, 2000) : null;
}

export function formatAssistantDisplayText(rawReply: string): string {
  return rawReply
    .replace(/\[DESCRIPTION\]\s*/gi, '')
    .replace(/\s*\[\/DESCRIPTION\]/gi, '')
    .trim();
}

export interface StreamCallbacks {
  onChunk?: (partialReply: string) => void;
  signal?: AbortSignal;
  /** Skip SSE streaming and call the non-streaming JSON endpoint directly (used on Retry). */
  forceNonStreaming?: boolean;
  /** Override idle stream timeout (defaults to 25000ms). */
  streamIdleTimeoutMs?: number;
}

/**
 * Sends a description-assist prompt to the server-side Gemini endpoint.
 * Attempts SSE streaming first (`POST /api/ai/describe-assist/stream`) with a 25s idle timeout.
 * Throws cleanly on `event: error`, upstream HTTP failures, network failures, or timeouts so the
 * chat UI never stalls, and supports `forceNonStreaming` fallback for Retry.
 */
export async function requestAiDescribeAssist(
  payload: AiDescribeAssistRequest,
  callbacks: StreamCallbacks = {}
): Promise<AiDescribeAssistResponse> {
  const safePayload: AiDescribeAssistRequest = {
    message: payload.message.slice(0, 2000),
    categoryName: payload.categoryName?.slice(0, 160),
    address: payload.address?.slice(0, 500),
    wardLabel: payload.wardLabel?.slice(0, 160),
    currentDescription: payload.currentDescription?.slice(0, 2000),
    language: payload.language,
    history: (payload.history ?? []).slice(-10),
  };

  if (callbacks.forceNonStreaming) {
    return requestJsonFallback(safePayload, callbacks.signal);
  }

  const apiBase = import.meta.env.VITE_API_BASE_URL || '/api';
  const idleTimeoutMs = callbacks.streamIdleTimeoutMs ?? STREAM_IDLE_TIMEOUT_MS;

  const streamAbort = new AbortController();
  let timedOut = false;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;

  const resetIdleTimer = () => {
    if (idleTimer !== undefined) {
      clearTimeout(idleTimer);
    }
    idleTimer = setTimeout(() => {
      timedOut = true;
      streamAbort.abort();
    }, idleTimeoutMs);
  };

  const onParentAbort = () => streamAbort.abort();
  if (callbacks.signal) {
    if (callbacks.signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    callbacks.signal.addEventListener('abort', onParentAbort, { once: true });
  }

  const performStreamFetch = async (token: string | null) =>
    fetch(`${apiBase}/ai/describe-assist/stream`, {
      method: 'POST',
      credentials: 'include',
      signal: streamAbort.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        'X-Requested-With': 'XMLHttpRequest',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(safePayload),
    });

  try {
    resetIdleTimer();

    let token = getAccessToken();
    let res = await performStreamFetch(token);

    if (res.status === 401) {
      const refreshed = await refreshAccessToken();
      token = refreshed.accessToken;
      res = await performStreamFetch(token);
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    if (res.ok && contentType.includes('text/event-stream')) {
      if (!res.body) {
        return await requestJsonFallback(safePayload, callbacks.signal);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let currentEvent = 'message';
      let finalResult: AiDescribeAssistResponse | null = null;
      let accumulated = '';

      const abortPromise = new Promise<never>((_, reject) => {
        if (streamAbort.signal.aborted) {
          reject(new Error('STREAM_ABORTED'));
          return;
        }
        streamAbort.signal.addEventListener(
          'abort',
          () => reject(new Error('STREAM_ABORTED')),
          { once: true }
        );
      });

      try {
        while (true) {
          const { value, done } = await Promise.race([reader.read(), abortPromise]);
          if (done) break;
          resetIdleTimer();

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line) {
              currentEvent = 'message';
              continue;
            }
            if (line.startsWith('event:')) {
              currentEvent = line.slice(6).trim();
              continue;
            }
            if (line.startsWith('data:')) {
              const jsonStr = line.slice(5).trim();
              if (!jsonStr) continue;

              let parsed: Record<string, unknown> | null = null;
              try {
                parsed = JSON.parse(jsonStr) as Record<string, unknown>;
              } catch {
                if (currentEvent === 'error') {
                  throw new AiStreamError(jsonStr || 'AI assistant is temporarily unavailable.');
                }
                continue;
              }

              if (currentEvent === 'error') {
                throw new AiStreamError(
                  String(parsed.message ?? 'AI assistant is temporarily unavailable.')
                );
              }
              if (currentEvent === 'chunk') {
                const partial = String(parsed.reply ?? '');
                if (partial) {
                  accumulated = partial;
                  callbacks.onChunk?.(partial);
                }
              } else if (currentEvent === 'done') {
                const reply = String(parsed.reply ?? accumulated);
                finalResult = {
                  reply,
                  suggestedDescription:
                    (parsed.suggestedDescription as string | null | undefined) ??
                    extractSuggestedDescription(reply),
                  blocked: Boolean(parsed.blocked),
                };
              }
            }
          }
        }
      } finally {
        void reader.cancel().catch(() => {});
      }

      if (finalResult) {
        return finalResult;
      }
      if (accumulated) {
        return {
          reply: accumulated,
          suggestedDescription: extractSuggestedDescription(accumulated),
          blocked: false,
        };
      }
      throw new AiStreamError('AI assistant stream ended without a response. Please retry.');
    }

    // Streaming route missing or non-SSE proxy response -> fall back to JSON endpoint
    if (res.status === 404 || res.status === 405 || (res.ok && !contentType.includes('text/event-stream'))) {
      return await requestJsonFallback(safePayload, callbacks.signal);
    }

    if (contentType.includes('application/json')) {
      const errBody = (await res.json().catch(() => null)) as { message?: string } | null;
      throw new AiStreamError(errBody?.message || 'AI assistant is temporarily unavailable.');
    }

    throw new AiStreamError('AI assistant is temporarily unavailable. Please try again shortly.');
  } catch (err) {
    if (callbacks.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    if (timedOut) {
      throw new AiStreamError('AI assistant timed out waiting for a response. Please retry.');
    }
    if (err instanceof AiStreamError) {
      throw err;
    }
    // Network or fetch error -> convert to user-friendly error cleanly (never hang)
    throw new AiStreamError(
      err instanceof Error && err.message && !/fetch/i.test(err.message)
        ? err.message
        : 'Unable to reach AI assistant due to a network issue. Please retry.'
    );
  } finally {
    if (idleTimer !== undefined) {
      clearTimeout(idleTimer);
    }
    callbacks.signal?.removeEventListener('abort', onParentAbort);
  }
}

async function requestJsonFallback(
  payload: AiDescribeAssistRequest,
  signal?: AbortSignal
): Promise<AiDescribeAssistResponse> {
  const { data } = await api.post<AiDescribeAssistResponse>('/ai/describe-assist', payload, {
    signal,
  });
  return {
    reply: data.reply,
    suggestedDescription:
      data.suggestedDescription ?? extractSuggestedDescription(data.reply ?? ''),
    blocked: Boolean(data.blocked),
  };
}
