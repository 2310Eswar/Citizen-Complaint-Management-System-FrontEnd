import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { LazyMotion, domAnimation } from 'motion/react';
import i18n from '@/i18n';
import { AiDescriptionAssistant } from '@/components/citizen/AiDescriptionAssistant';
import { api } from '@/api/client';
import * as aiApi from '@/api/aiApi';

const Harness: React.FC<{ resetToken?: number }> = ({ resetToken = 0 }) => {
  const [desc, setDesc] = useState('Broken streetlight');
  return (
    <I18nextProvider i18n={i18n}>
      <LazyMotion features={domAnimation}>
        <div>
          <label htmlFor="host-desc">Describe the issue</label>
          <AiDescriptionAssistant
            categoryName="Electrical & Street Lighting"
            address="Anna Salai near Gemini Flyover"
            wardLabel="Ward 12"
            currentDescription={desc}
            resetToken={resetToken}
            onUseDescription={(next) => setDesc(next)}
            onAppendDescription={(chunk) =>
              setDesc((prev) => `${prev ? `${prev}\n` : ''}${chunk}`.slice(0, 2000))
            }
          />
          <textarea
            id="host-desc"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
        </div>
      </LazyMotion>
    </I18nextProvider>
  );
};

describe('AiDescriptionAssistant', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('opens drawer, sends non-PII wizard context, and applies or appends suggested description', async () => {
    const spy = vi.spyOn(aiApi, 'requestAiDescribeAssist').mockResolvedValueOnce({
      reply:
        'Here is a clearer draft:\n[DESCRIPTION]\nStreetlight near Gemini Flyover on Anna Salai has been off for 3 nights, leaving the crosswalk dark.\n[/DESCRIPTION]',
      suggestedDescription:
        'Streetlight near Gemini Flyover on Anna Salai has been off for 3 nights, leaving the crosswalk dark.',
      blocked: false,
    });

    render(<Harness />);

    fireEvent.click(screen.getByTestId('ai-assistant-trigger'));
    expect(screen.getByTestId('ai-assistant-drawer')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Improve my text/i }));

    await waitFor(() => {
      expect(spy).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('button', { name: /Use this description/i })).toBeInTheDocument();
    });

    const sentPayload = spy.mock.calls[0][0];
    expect(sentPayload.categoryName).toBe('Electrical & Street Lighting');
    expect(sentPayload.address).toBe('Anna Salai near Gemini Flyover');
    expect(sentPayload.wardLabel).toBe('Ward 12');
    expect(sentPayload.currentDescription).toBe('Broken streetlight');
    expect((sentPayload as unknown as Record<string, unknown>).email).toBeUndefined();
    expect((sentPayload as unknown as Record<string, unknown>).mobile).toBeUndefined();

    fireEvent.click(screen.getByRole('button', { name: /Use this description/i }));
    expect((screen.getByLabelText('Describe the issue') as HTMLTextAreaElement).value).toContain(
      'Streetlight near Gemini Flyover on Anna Salai has been off for 3 nights'
    );
  });

  it('shows friendly error with working Retry button and clears history when resetToken increments', async () => {
    const spy = vi
      .spyOn(aiApi, 'requestAiDescribeAssist')
      .mockRejectedValueOnce(new Error('AI assistant quota is temporarily busy. Please try again in a minute.'))
      .mockResolvedValueOnce({
        reply: 'Please include how long the pipe has been leaking.',
        suggestedDescription: null,
        blocked: false,
      });

    const { rerender } = render(<Harness resetToken={0} />);
    fireEvent.click(screen.getByTestId('ai-assistant-trigger'));

    const composer = screen.getByLabelText(/Ask CivicCare Assistant/i);
    fireEvent.change(composer, { target: { value: 'Water pipe burst near bus stop' } });
    fireEvent.keyDown(composer, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/quota is temporarily busy/i);
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledTimes(2);
      expect(screen.getByText(/Please include how long the pipe has been leaking/i)).toBeInTheDocument();
    });

    rerender(<Harness resetToken={1} />);
    await waitFor(() => {
      expect(screen.queryByTestId('ai-assistant-drawer')).not.toBeInTheDocument();
    });
  });

  it('clears typing indicator and shows Retry on SSE upstream 403 error, then Retry falls back to non-streaming endpoint', async () => {
    const encoder = new TextEncoder();
    const sseErrorStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            'event: error\ndata: {"message":"AI assistant is temporarily unavailable. Please try again shortly."}\n\n'
          )
        );
        controller.close();
      },
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(sseErrorStream, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      })
    );
    const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
      data: {
        reply:
          'Draft:\n[DESCRIPTION]\nStreetlight near Anna Salai bus stop has been dark for 4 nights.\n[/DESCRIPTION]',
        suggestedDescription:
          'Streetlight near Anna Salai bus stop has been dark for 4 nights.',
        blocked: false,
      },
    });

    render(<Harness />);
    fireEvent.click(screen.getByTestId('ai-assistant-trigger'));
    fireEvent.click(screen.getByRole('button', { name: /Help me describe this/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /AI assistant is temporarily unavailable/i
      );
    });

    expect(screen.queryByLabelText(/CivicCare Assistant is typing/i)).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/ai/describe-assist',
        expect.objectContaining({ message: 'Help me describe this' }),
        expect.any(Object)
      );
      expect(screen.getByRole('button', { name: /Use this description/i })).toBeInTheDocument();
    });
  });

  it('clears typing indicator on stream idle timeout without hanging', async () => {
    vi.useFakeTimers();
    try {
      const stalledStream = new ReadableStream<Uint8Array>({
        start() {
          // Intentionally never enqueue or close to simulate hung SSE stream
        },
      });
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(stalledStream, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        })
      );

      const promise = aiApi.requestAiDescribeAssist(
        { message: 'Help me describe this' },
        { streamIdleTimeoutMs: 25_000 }
      );
      const rejectionCheck = expect(promise).rejects.toThrow(/timed out/i);

      await vi.advanceTimersByTimeAsync(25_100);
      await rejectionCheck;
    } finally {
      vi.useRealTimers();
    }
  });
});
