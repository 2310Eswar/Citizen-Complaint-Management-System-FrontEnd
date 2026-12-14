import { useCallback, useEffect, useState } from 'react';
import { AxiosError } from 'axios';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/authApi';

interface BackendErrorPayload {
  message?: string;
}

export const useApiErrorMapper = () => {
  const { t } = useTranslation();

  return useCallback(
    (err: unknown): string => {
      const axiosErr = err as AxiosError<BackendErrorPayload>;
      const status = axiosErr?.response?.status;
      if (status === 429) {
        return t('errors.rateLimited');
      }
      if (status === 401) {
        return t('auth.invalidCredentials');
      }
      if (axiosErr?.response?.data?.message) {
        return axiosErr.response.data.message;
      }
      return t('errors.generic');
    },
    [t]
  );
};

export const useResendCooldown = (initialSeconds = 0) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(initialSeconds);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const startCooldown = useCallback((seconds = 60) => {
    setSecondsLeft(seconds);
  }, []);

  return { secondsLeft, startCooldown, isCoolingDown: secondsLeft > 0 };
};

export const useOtpVerificationFlow = () => {
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverMessage, setServerMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const mapError = useApiErrorMapper();
  const { t } = useTranslation();
  const { secondsLeft, startCooldown, isCoolingDown } = useResendCooldown(0);

  const resendOtp = useCallback(
    async (identifier: string, purpose: 'SIGNUP' | 'PASSWORD_RESET') => {
      setServerError(null);
      setIsSubmitting(true);
      try {
        await authApi.resendOtp({ identifier, purpose });
        setServerMessage(t('auth.genericOtpSuccess'));
        startCooldown(60);
      } catch (err) {
        setServerError(mapError(err));
      } finally {
        setIsSubmitting(false);
      }
    },
    [mapError, startCooldown, t]
  );

  return {
    serverError,
    setServerError,
    serverMessage,
    setServerMessage,
    isSubmitting,
    setIsSubmitting,
    secondsLeft,
    startCooldown,
    isCoolingDown,
    resendOtp,
  };
};
