import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  Download,
  Droplets,
  EyeOff,
  FileText,
  FolderKanban,
  Lightbulb,
  Link2,
  Loader2,
  MapPin,
  Search,
  Share2,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { typedApi, type Schemas } from '@/api/typedApi';
import { useGeolocation, type GeolocationErrorCode } from '@/hooks/useGeolocation';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { syncServerClock } from '@/hooks/useServerClock';
import { parseApiError } from '@/utils/apiError';
import {
  buildSubmissionReceiptData,
  downloadComplaintReceipt,
  getReceiptLabels,
} from '@/utils/complaintReceipt';
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_FILES,
  compressImageToWebp,
  type CompressedPhoto,
} from '@/utils/imageCompress';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { AiDescriptionAssistant } from '@/components/citizen/AiDescriptionAssistant';
import { AiSuggestionSlot } from '@/components/citizen/ReservedSlots';
import { ReportWizardStepper } from '@/components/citizen/ReportWizardStepper';
import {
  ADMIN_SECTION_ENTER,
  MOTION_EASE_OUT,
  MOTION_SPRING,
  WIZARD_STEP_DURATION_S,
} from '@/tokens/motion';

const ReportLocationMap = lazy(() => import('@/components/map/ReportLocationMap'));

const DRAFT_STORAGE_KEY = 'civic_report_draft_v1';
const DEFAULT_CENTER = { lat: 13.0827, lng: 80.2707 };
const ADDRESS_MAX_LEN = 250;

type StepIndex = 0 | 1 | 2 | 3;

interface DraftState {
  step: StepIndex;
  categoryId: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  address: string;
  addressSource: 'GEOCODED' | 'MANUAL';
  description: string;
  anonymous: boolean;
}

const INITIAL_DRAFT: DraftState = {
  step: 0,
  categoryId: '',
  latitude: DEFAULT_CENTER.lat,
  longitude: DEFAULT_CENTER.lng,
  accuracyMeters: null,
  address: '',
  addressSource: 'MANUAL',
  description: '',
  anonymous: false,
};

function loadDraft(): DraftState {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return INITIAL_DRAFT;
    const parsed = JSON.parse(raw) as Partial<DraftState>;
    return {
      ...INITIAL_DRAFT,
      ...parsed,
      step:
        typeof parsed.step === 'number' && parsed.step >= 0 && parsed.step <= 3
          ? (parsed.step as StepIndex)
          : 0,
    };
  } catch {
    return INITIAL_DRAFT;
  }
}

function categoryIcon(name = '') {
  const lower = name.toLowerCase();
  if (lower.includes('water') || lower.includes('drain') || lower.includes('pipe')) {
    return Droplets;
  }
  if (lower.includes('light') || lower.includes('power') || lower.includes('electric')) {
    return Lightbulb;
  }
  if (lower.includes('road') || lower.includes('pothole') || lower.includes('street')) {
    return Wrench;
  }
  return FolderKanban;
}

function splitPlaceName(displayName = ''): { primary: string; secondary: string } {
  const idx = displayName.indexOf(',');
  if (idx === -1) return { primary: displayName, secondary: '' };
  return {
    primary: displayName.slice(0, idx).trim(),
    secondary: displayName.slice(idx + 1).trim(),
  };
}

function renderHighlightedMatch(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const lowerText = text.toLowerCase();
  const idx = lowerText.indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <strong className="font-bold text-[var(--accent-solid)]">
        {text.slice(idx, idx + q.length)}
      </strong>
      {text.slice(idx + q.length)}
    </>
  );
}

export const ReportIssuePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const reduce = Boolean(useReducedMotion());

  const [draft, setDraft] = useState<DraftState>(loadDraft);
  const [stepDir, setStepDir] = useState<1 | -1>(1);
  const [draftSavedVisible, setDraftSavedVisible] = useState(false);
  const didMountDraftRef = useRef(false);

  const [photos, setPhotos] = useState<CompressedPhoto[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Schemas['GeoSearchResultItem'][]>([]);
  const [searchingGeo, setSearchingGeo] = useState(false);
  const [geoSearchError, setGeoSearchError] = useState<string | null>(null);
  const [autocompleteOpen, setAutocompleteOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  const [mapZoom, setMapZoom] = useState(15);
  const [reversingAddress, setReversingAddress] = useState(false);
  const [gpsSucceeded, setGpsSucceeded] = useState(false);
  const [step1Attempted, setStep1Attempted] = useState(false);
  const addressInputRef = useRef<HTMLInputElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const [manualAddressFallback, setManualAddressFallback] = useState(false);
  const [nearbyCandidate, setNearbyCandidate] = useState<Schemas['NearbyCandidateDto'] | null>(null);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isServiceAreaError, setIsServiceAreaError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => crypto.randomUUID());
  const [aiSessionResetKey, setAiSessionResetKey] = useState<number>(0);
  const [submittedResult, setSubmittedResult] =
    useState<Schemas['ComplaintSubmissionResponse'] | null>(null);
  const lastReverseAtRef = useRef<number>(0);

  const { data: publicSettings } = usePublicSettings();
  const configuredCenter =
    publicSettings?.defaultMapCenter?.lat !== undefined &&
    publicSettings?.defaultMapCenter?.lng !== undefined
      ? { lat: publicSettings.defaultMapCenter.lat, lng: publicSettings.defaultMapCenter.lng }
      : DEFAULT_CENTER;

  const { data: categories, isLoading: categoriesLoading } = useQuery({
    queryKey: ['categories-active'],
    queryFn: () => typedApi.get('/api/categories'),
    staleTime: 5 * 60_000,
  });

  // Auto-save draft and flash subtle "Draft saved" badge
  useEffect(() => {
    if (submittedResult) return undefined;
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota issues
    }
    if (!didMountDraftRef.current) {
      didMountDraftRef.current = true;
      return undefined;
    }
    setDraftSavedVisible(true);
    const timer = window.setTimeout(() => setDraftSavedVisible(false), 1800);
    return () => window.clearTimeout(timer);
  }, [draft, submittedResult]);

  // Warn gently if leaving tab with unsaved progress
  const hasUnsavedProgress = Boolean(
    !submittedResult && (draft.categoryId || draft.address.trim() || draft.description.trim())
  );
  useEffect(() => {
    if (!hasUnsavedProgress) return undefined;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedProgress]);

  useEffect(() => {
    return () => {
      for (const p of photos) {
        URL.revokeObjectURL(p.previewUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close autocomplete dropdown when clicking outside the search box
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setAutocompleteOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Debounced 300ms autocomplete address lookup
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 3) {
      setSearchResults([]);
      setAutocompleteOpen(false);
      setGeoSearchError(null);
      return undefined;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSearchingGeo(true);
      setGeoSearchError(null);
      setAutocompleteOpen(true);
      void typedApi
        .get('/api/geo/search', { query: { q } })
        .then((res) => {
          if (cancelled) return;
          const results = res.results ?? [];
          setSearchResults(results);
          setHighlightedIdx(results.length > 0 ? 0 : -1);
          if (res.fallback || results.length === 0) {
            setManualAddressFallback(true);
          }
        })
        .catch(() => {
          if (cancelled) return;
          setManualAddressFallback(true);
          setGeoSearchError(
            t('report.searchFallback', 'Address lookup unavailable. Enter address manually.')
          );
        })
        .finally(() => {
          if (!cancelled) setSearchingGeo(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, t]);

  const selectedCategory = (categories ?? []).find((c) => c.id === draft.categoryId);

  const steps = useMemo(
    () => [
      { idx: 0 as StepIndex, label: t('report.steps.category', 'Category') },
      { idx: 1 as StepIndex, label: t('report.steps.location', 'Location') },
      { idx: 2 as StepIndex, label: t('report.steps.details', 'Details') },
      { idx: 3 as StepIndex, label: t('report.steps.review', 'Review') },
    ],
    [t]
  );

  const goToStep = (nextStep: StepIndex) => {
    setStepDir(nextStep >= draft.step ? 1 : -1);
    setDraft((prev) => ({ ...prev, step: nextStep }));
  };

  const handlePinSettle = async (
    lat: number,
    lng: number,
    accuracy?: number | null,
    throttleReverse = false
  ) => {
    setDraft((prev) => ({
      ...prev,
      latitude: lat,
      longitude: lng,
      accuracyMeters: accuracy === undefined ? prev.accuracyMeters : accuracy,
    }));
    setIsServiceAreaError(false);
    setSubmitError(null);

    const now = Date.now();
    if (!throttleReverse || now - lastReverseAtRef.current >= 1200) {
      lastReverseAtRef.current = now;
      setReversingAddress(true);
      try {
        const rev = await typedApi.get('/api/geo/reverse', { query: { lat, lon: lng } });
        if (rev.fallback || !rev.address) {
          setManualAddressFallback(true);
          setDraft((prev) => ({ ...prev, addressSource: 'MANUAL' }));
        } else {
          setManualAddressFallback(false);
          setDraft((prev) => ({
            ...prev,
            address: (rev.address ?? prev.address).slice(0, ADDRESS_MAX_LEN),
            addressSource: 'GEOCODED',
          }));
        }
      } catch {
        setManualAddressFallback(true);
      } finally {
        setReversingAddress(false);
      }
    }

    if (draft.categoryId) {
      try {
        const nearby = await typedApi.get('/api/complaints/nearby', {
          query: { lat, lon: lng, categoryId: draft.categoryId },
        });
        setNearbyCandidate(nearby.length > 0 ? nearby[0] : null);
      } catch {
        setNearbyCandidate(null);
      }
    }
  };

  const geo = useGeolocation({
    onFix: (fix) => {
      setGpsSucceeded(true);
      window.setTimeout(() => setGpsSucceeded(false), 2000);
      setMapZoom(16);
      void handlePinSettle(fix.latitude, fix.longitude, fix.accuracyMeters, true);
    },
  });

  const gpsErrorMessage = (code: GeolocationErrorCode | null): string | null => {
    switch (code) {
      case 'PERMISSION_DENIED':
        return t(
          'report.gpsDenied',
          'Location permission was denied. Allow location access in browser settings, or drag the pin.'
        );
      case 'POSITION_UNAVAILABLE':
        return t(
          'report.gpsUnavailable',
          'Your device could not determine its position. Drag the pin or search an address.'
        );
      case 'TIMEOUT':
        return t(
          'report.gpsTimeout',
          'Location request timed out. Move near a window, or drag the pin to the spot.'
        );
      case 'INSECURE_CONTEXT':
        return t('report.gpsInsecure', 'Location requires a secure (HTTPS or localhost) connection.');
      case 'UNSUPPORTED':
        return t(
          'report.gpsUnsupported',
          'Your browser does not support GPS location. Drag the pin or search an address.'
        );
      default:
        return null;
    }
  };

  useEffect(() => {
    const msg = gpsErrorMessage(geo.errorCode);
    if (msg) {
      toast.error(msg);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.errorCode]);

  const handleUseGps = () => {
    setGpsSucceeded(false);
    geo.requestLocation();
  };

  const handleSelectGeoResult = (item: Schemas['GeoSearchResultItem']) => {
    if (item.latitude === undefined || item.longitude === undefined) return;
    setMapZoom(16);
    setAutocompleteOpen(false);
    setSearchResults([]);
    if (item.displayName) {
      setSearchQuery(item.displayName);
    }
    void handlePinSettle(item.latitude, item.longitude, null);
  };

  const handleGeoSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 3) {
      setGeoSearchError(t('report.searchMinChars', 'Enter at least 3 characters to search.'));
      return;
    }
    setGeoSearchError(null);
    setSearchingGeo(true);
    setAutocompleteOpen(true);
    try {
      const res = await typedApi.get('/api/geo/search', { query: { q } });
      const results = res.results ?? [];
      setSearchResults(results);
      setHighlightedIdx(results.length > 0 ? 0 : -1);
      if (res.fallback || results.length === 0) {
        setManualAddressFallback(true);
      }
    } catch {
      setManualAddressFallback(true);
      setGeoSearchError(t('report.searchFallback', 'Address lookup unavailable. Enter address manually.'));
    } finally {
      setSearchingGeo(false);
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!autocompleteOpen || searchResults.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((idx) => (idx + 1) % searchResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((idx) => (idx <= 0 ? searchResults.length - 1 : idx - 1));
    } else if (e.key === 'Enter' && highlightedIdx >= 0 && searchResults[highlightedIdx]) {
      e.preventDefault();
      handleSelectGeoResult(searchResults[highlightedIdx]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setAutocompleteOpen(false);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setPhotoError(null);
    const remaining = MAX_IMAGE_FILES - photos.length;
    if (remaining <= 0) {
      setPhotoError(t('report.maxPhotosError', 'Maximum 3 photos allowed.'));
      return;
    }

    const incoming = Array.from(fileList).slice(0, remaining);
    const added: CompressedPhoto[] = [];

    for (let i = 0; i < incoming.length; i += 1) {
      const raw = incoming[i];
      if (!raw.type.startsWith('image/')) {
        setPhotoError(t('report.invalidImageType', 'Only JPEG, PNG, or WebP images are supported.'));
        continue;
      }
      if (raw.size > MAX_IMAGE_BYTES * 3) {
        setPhotoError(t('report.fileTooLarge', 'Each photo must be under 5 MB after compression.'));
        continue;
      }
      try {
        setUploadProgress(10);
        const compressed = await compressImageToWebp(raw, (pct) => setUploadProgress(pct));
        if (compressed.size > MAX_IMAGE_BYTES) {
          setPhotoError(t('report.fileTooLarge', 'Each photo must be under 5 MB after compression.'));
          continue;
        }
        added.push({
          id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          file: compressed,
          previewUrl: URL.createObjectURL(compressed),
          originalBytes: raw.size,
          compressedBytes: compressed.size,
        });
      } catch (err) {
        setPhotoError(err instanceof Error ? err.message : t('errors.generic'));
      }
    }

    setUploadProgress(null);
    if (added.length > 0) {
      setPhotos((prev) => [...prev, ...added]);
    }
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const handleSubmit = async () => {
    if (!draft.categoryId) return;
    setSubmitting(true);
    setSubmitSuccess(false);
    setSubmitError(null);
    setIsServiceAreaError(false);

    try {
      const res = await typedApi.submitComplaintMultipart(
        {
          categoryId: draft.categoryId,
          description: draft.description.trim(),
          latitude: draft.latitude,
          longitude: draft.longitude,
          accuracyMeters: draft.accuracyMeters ?? undefined,
          address: draft.address.trim() || undefined,
          addressSource: draft.addressSource,
          anonymous: draft.anonymous,
        },
        photos.map((p) => p.file),
        idempotencyKey
      );
      syncServerClock(res.serverDateHeader ?? res.data.serverTime ?? null);
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setAiSessionResetKey((k) => k + 1);
      setSubmitSuccess(true);
      if (!reduce) {
        await new Promise((resolve) => window.setTimeout(resolve, 360));
      }
      setSubmittedResult(res.data);
      setSubmitSuccess(false);
      setIdempotencyKey(crypto.randomUUID());
    } catch (err) {
      const parsed = parseApiError(err, t('errors.generic'));
      setSubmitError(parsed.message);
      if (parsed.isValidation && parsed.message.toLowerCase().includes('service area')) {
        setIsServiceAreaError(true);
        goToStep(1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyTicket = async () => {
    if (!submittedResult?.ticketNo) return;
    try {
      await navigator.clipboard.writeText(submittedResult.ticketNo);
      toast.success(t('report.ticketCopied', 'Ticket number copied'));
    } catch {
      toast.info(submittedResult.ticketNo);
    }
  };

  const handleShareTicket = async () => {
    if (!submittedResult?.ticketNo) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('app.title'),
          text: t('report.shareText', 'Complaint ticket {{ticket}}', {
            ticket: submittedResult.ticketNo,
          }),
        });
        return;
      } catch {
        // User cancelled or share unsupported
      }
    }
    await handleCopyTicket();
  };

  const handleDownloadSubmissionReceipt = async () => {
    if (!submittedResult?.ticketNo) return;
    setDownloadingReceipt(true);
    try {
      const receiptData = await buildSubmissionReceiptData(
        submittedResult,
        {
          categoryName: selectedCategory?.name,
          latitude: draft.latitude,
          longitude: draft.longitude,
          accuracyMeters: draft.accuracyMeters,
          address: draft.address,
          addressSource: draft.addressSource,
          description: draft.description,
          anonymous: draft.anonymous,
        },
        photos
      );
      downloadComplaintReceipt(receiptData, {
        lang: i18n.language,
        labels: getReceiptLabels(t, i18n.language),
      });
      toast.success(t('report.receiptDownloaded', 'Complaint details downloaded'));
    } catch {
      toast.error(t('errors.generic', 'Unable to download complaint details.'));
    } finally {
      setDownloadingReceipt(false);
    }
  };

  if (submittedResult) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <div className="civic-card p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-bg text-success">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>

          <h1 className="mt-4 text-xl font-bold text-ink">
            {submittedResult.merged
              ? t('report.mergedSuccessTitle', 'Added to existing nearby report')
              : t('report.successTitle', 'Complaint submitted')}
          </h1>

          <m.div
            initial={{ scale: 1.18, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={MOTION_SPRING}
            data-testid="submitted-ticket-stamp"
            className="mx-auto mt-4 inline-block rounded-full border-2 border-brand bg-brand-soft px-6 py-2.5 font-ticket text-xl font-bold tracking-wider text-brand"
          >
            {submittedResult.ticketNo}
          </m.div>

          {submittedResult.merged && submittedResult.parentTicketNo && (
            <div className="mt-4 rounded-2xl border border-brand/40 bg-brand-soft/50 p-3.5 text-sm text-ink">
              <div className="inline-flex items-center gap-1.5 font-semibold text-brand">
                <Link2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t('report.linkedParentLabel', 'Parent ticket: {{ticket}}', {
                    ticket: submittedResult.parentTicketNo,
                  })}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                {t(
                  'report.linkedParentDesc',
                  'Because an open report already existed within 50 m, your report strengthened that ticket (affected count: {{count}}).',
                  { count: submittedResult.affectedCount ?? 2 }
                )}
              </p>
            </div>
          )}

          <div className="mt-5 space-y-1 text-xs text-ink-muted">
            {selectedCategory?.name && <div className="font-medium text-ink">{selectedCategory.name}</div>}
            {submittedResult.wardName && <div>{submittedResult.wardName}</div>}
            {submittedResult.departmentName && <div>{submittedResult.departmentName}</div>}
            {(submittedResult.address || draft.address) && (
              <div>{submittedResult.address || draft.address}</div>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-3">
            <Button type="button" variant="secondary" onClick={() => void handleCopyTicket()} className="w-full sm:w-auto">
              <Copy className="h-4 w-4" aria-hidden="true" />
              {t('report.copyTicket', 'Copy ticket')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              loading={downloadingReceipt}
              data-testid="download-submission-btn"
              onClick={() => void handleDownloadSubmissionReceipt()}
              className="w-full sm:w-auto"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {t('report.downloadReceipt', 'Download complaint details')}
            </Button>
            <Button type="button" variant="secondary" onClick={() => void handleShareTicket()} className="w-full sm:w-auto">
              <Share2 className="h-4 w-4" aria-hidden="true" />
              {t('report.shareTicket', 'Share')}
            </Button>
            <Link to={`/citizen/complaints/${submittedResult.id}`} className="w-full sm:w-auto">
              <Button variant="primary" className="civic-btn-shine w-full sm:w-auto">
                {t('report.viewComplaint', 'View complaint')}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const hasValidPin = Number.isFinite(draft.latitude) && Number.isFinite(draft.longitude);
  const addressTrimmed = draft.address.trim();
  const hasValidAddress = addressTrimmed.length >= 3;
  const canContinueStep0 = Boolean(draft.categoryId);
  const canContinueStep1 = hasValidPin && hasValidAddress;
  const descLen = draft.description.trim().length;
  const canContinueStep2 = descLen >= 10 && descLen <= 2000;

  const missingStep1Tooltip = !hasValidPin
    ? t('report.pinMissingTooltip', 'Place the pin on the map first')
    : !hasValidAddress
      ? t('report.addressMissingTooltip', 'Add a street or landmark before continuing')
      : undefined;

  const handleStep1Continue = () => {
    setStep1Attempted(true);
    if (!canContinueStep1) {
      addressInputRef.current?.focus();
      return;
    }
    goToStep(2);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 py-4 sm:space-y-6 sm:py-6">
      {/* Orchestrated step 1: Page Header + Draft indicator */}
      <m.header
        {...ADMIN_SECTION_ENTER(0, reduce)}
        className="flex flex-wrap items-start justify-between gap-3"
      >
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {t('report.title', 'Report an issue')}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {t('report.subtitle', 'Share the issue category, pin the location, and attach photos.')}
          </p>
        </div>

        <AnimatePresence>
          {draftSavedVisible && (
            <m.span
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/80 px-3 py-1 text-xs font-medium text-ink-muted shadow-xs dark:border-white/[0.08]"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
              <span>{t('report.draftSaved', 'Draft saved')}</span>
            </m.span>
          )}
        </AnimatePresence>
      </m.header>

      {/* Orchestrated step 2: Connected 4-step progress stepper */}
      <m.div {...ADMIN_SECTION_ENTER(1, reduce)}>
        <ReportWizardStepper
          steps={steps}
          activeStep={draft.step}
          onSelectStep={(idx) => goToStep(idx as StepIndex)}
          ariaLabel={t('report.progressAria', 'Report progress')}
        />
      </m.div>

      {/* Orchestrated step 3: Directional sliding step card (16px slide + cross-fade, 280ms ease-out) */}
      <m.div {...ADMIN_SECTION_ENTER(2, reduce)}>
        <AnimatePresence mode="wait" initial={false}>
          {draft.step === 0 && (
            <m.section
              key="step-0"
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: stepDir * 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: stepDir * -16 }}
              transition={{ duration: reduce ? 0.12 : WIZARD_STEP_DURATION_S, ease: MOTION_EASE_OUT }}
              className="civic-card space-y-4 p-4 sm:p-6"
            >
              <h2 className="text-lg font-semibold text-ink">
                {t('report.chooseCategory', 'Choose a category')}
              </h2>

              <AiSuggestionSlot visible={false} />

              {categoriesLoading ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-20 w-full rounded-2xl" />
                  ))}
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {(categories ?? []).map((cat, idx) => {
                    const Icon = categoryIcon(cat.name);
                    const selected = draft.categoryId === cat.id;
                    const pastelTiles = [
                      'civic-tile-coral',
                      'civic-tile-sky',
                      'civic-tile-mint',
                      'civic-tile-lavender',
                      'civic-tile-sun',
                    ];
                    const tileStyle = selected ? 'civic-tile-accent' : pastelTiles[idx % pastelTiles.length];
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({ ...prev, categoryId: cat.id ?? '' }))
                        }
                        className={`flex min-h-[72px] items-start gap-3.5 rounded-[20px] border p-4 text-left transition-[transform,border-color,background-color,box-shadow] duration-150 hover:-translate-y-0.5 ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50 text-ink shadow-card'
                            : 'border-border bg-[var(--shell)] hover:border-border-strong hover:shadow-card dark:border-white/[0.08]'
                        }`}
                      >
                        <span
                          className={`${tileStyle} flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px]`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[15px] font-semibold text-ink">{cat.name}</span>
                          {cat.departmentName && (
                            <span className="mt-0.5 block text-xs text-ink-muted">
                              {cat.departmentName}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  variant="primary"
                  disabled={!canContinueStep0}
                  onClick={() => goToStep(1)}
                  className="civic-btn-shine group/next"
                >
                  <span>{t('common.next', 'Next')}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover/next:translate-x-1 motion-reduce:transform-none"
                    aria-hidden="true"
                  />
                </Button>
              </div>
            </m.section>
          )}

          {draft.step === 1 && (
            <m.section
              key="step-1"
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: stepDir * 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: stepDir * -16 }}
              transition={{ duration: reduce ? 0.12 : WIZARD_STEP_DURATION_S, ease: MOTION_EASE_OUT }}
              className="civic-card space-y-4 p-4 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-ink">
                  {t('report.pinLocation', 'Pin the issue location')}
                </h2>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={geo.locating}
                  leftIcon={
                    gpsSucceeded ? (
                      <Check className="h-4 w-4 text-success" aria-hidden="true" />
                    ) : (
                      <Crosshair
                        className={`h-4 w-4 text-brand ${
                          geo.locating ? 'animate-pulse motion-reduce:animate-none' : ''
                        }`}
                        aria-hidden="true"
                      />
                    )
                  }
                  onClick={handleUseGps}
                >
                  {geo.locating
                    ? t('report.locatingGps', 'Refining location…')
                    : gpsSucceeded
                      ? t('report.gpsLocked', 'Location updated')
                      : t('report.useGps', 'Use my GPS')}
                </Button>
              </div>

              <div aria-live="polite" className="sr-only">
                {geo.locating
                  ? t('report.locatingGps', 'Refining location…')
                  : reversingAddress
                    ? t('report.fetchingAddress', 'Fetching address…')
                    : undefined}
              </div>

              {geo.errorCode && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-crimson/40 bg-crimson-bg p-3.5 text-sm text-crimson"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{gpsErrorMessage(geo.errorCode)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleUseGps}
                    className="text-xs font-semibold underline hover:opacity-80"
                  >
                    {t('common.retry', 'Retry')}
                  </button>
                </div>
              )}

              {draft.accuracyMeters !== null && draft.accuracyMeters > 100 && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-2xl border border-amber-signal/45 bg-amber-bg p-3 text-sm text-amber-text"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {t(
                      'report.gpsApproximate',
                      'Your device gave an approximate location. Drag the pin to the exact spot.'
                    )}
                  </span>
                </div>
              )}

              {isServiceAreaError && submitError && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-crimson/40 bg-crimson-bg p-3.5 text-sm text-crimson"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void handlePinSettle(configuredCenter.lat, configuredCenter.lng, null)}
                  >
                    {t('report.resetPin', 'Centre the map on the service area')}
                  </Button>
                </div>
              )}

              {/* Address Search + 300ms Debounced Autocomplete Popover */}
              <div ref={searchBoxRef} className="relative space-y-1.5">
                <label
                  htmlFor="geo-search"
                  className="block text-xs font-semibold tracking-wide text-ink-muted"
                >
                  {t('report.searchAddressLabel', 'Address search')}
                </label>
                <form onSubmit={handleGeoSearch} className="flex items-center gap-2">
                  <div className="relative flex min-h-[48px] min-w-0 flex-1 items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 transition-[border-color,box-shadow,background-color] duration-200 hover:border-border-strong focus-within:border-[var(--accent)] focus-within:bg-[var(--shell)] focus-within:ring-[3px] focus-within:ring-[var(--accent-soft)]">
                    <Search className="mr-2.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                    <input
                      id="geo-search"
                      type="text"
                      role="combobox"
                      aria-expanded={autocompleteOpen}
                      aria-controls="geo-search-listbox"
                      aria-autocomplete="list"
                      value={searchQuery}
                      onFocus={() => {
                        if (searchResults.length > 0) setAutocompleteOpen(true);
                      }}
                      onKeyDown={handleSearchKeyDown}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t(
                        'report.searchAddressPlaceholder',
                        'Search street or landmark (min 3 chars)'
                      )}
                      className="w-full bg-transparent py-2 text-[15px] text-ink placeholder:text-ink-muted/65 focus:outline-none"
                    />
                    {searchQuery.length > 0 && (
                      <button
                        type="button"
                        aria-label={t('common.clear', 'Clear search')}
                        onClick={() => {
                          setSearchQuery('');
                          setSearchResults([]);
                          setAutocompleteOpen(false);
                          setGeoSearchError(null);
                        }}
                        className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    size="md"
                    loading={searchingGeo}
                    aria-label={t('common.search', 'Search')}
                    className="shrink-0 max-sm:!w-12 max-sm:!px-0"
                  >
                    {!searchingGeo && <Search className="h-4 w-4" aria-hidden="true" />}
                    <span className="hidden sm:inline">{t('common.search', 'Search')}</span>
                  </Button>
                </form>

                {geoSearchError && (
                  <p role="alert" className="text-xs font-medium text-crimson">
                    {geoSearchError}
                  </p>
                )}

                <AnimatePresence>
                  {autocompleteOpen && (searchingGeo || searchResults.length > 0) && (
                    <m.div
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: MOTION_EASE_OUT }}
                      className="absolute left-0 right-0 z-30 mt-1 origin-top overflow-hidden rounded-2xl border border-border bg-surface/95 shadow-floating backdrop-blur-md dark:border-white/[0.1]"
                    >
                      {searchingGeo && searchResults.length === 0 ? (
                        <div className="space-y-2 p-3">
                          <Skeleton className="h-8 w-full rounded-xl" />
                          <Skeleton className="h-8 w-5/6 rounded-xl" />
                        </div>
                      ) : (
                        <ul id="geo-search-listbox" role="listbox" className="max-h-52 divide-y divide-border/60 overflow-y-auto dark:divide-white/[0.06]">
                          {searchResults.map((item, idx) => {
                            const { primary, secondary } = splitPlaceName(item.displayName ?? '');
                            const highlighted = idx === highlightedIdx;
                            return (
                              <li key={idx} role="option" aria-selected={highlighted}>
                                <button
                                  type="button"
                                  onClick={() => handleSelectGeoResult(item)}
                                  className={`flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left text-xs transition-colors ${
                                    highlighted
                                      ? 'bg-brand-soft text-ink'
                                      : 'text-ink hover:bg-surface-muted/75'
                                  }`}
                                >
                                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[13px] font-medium text-ink">
                                      {renderHighlightedMatch(primary, searchQuery)}
                                    </span>
                                    {secondary && (
                                      <span className="block truncate text-[11px] text-ink-muted">
                                        {secondary}
                                      </span>
                                    )}
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      <div className="border-t border-border/60 bg-surface-muted/40 px-3.5 py-1.5 text-[11px] text-ink-muted dark:border-white/[0.06]">
                        {t('report.nominatimAttribution', 'Address lookup © OpenStreetMap contributors')}
                      </div>
                    </m.div>
                  )}
                </AnimatePresence>
              </div>

              <Suspense fallback={<Skeleton className="h-[280px] w-full rounded-[20px] sm:h-80" />}>
                <ReportLocationMap
                  latitude={draft.latitude}
                  longitude={draft.longitude}
                  zoom={mapZoom}
                  accuracyMeters={draft.accuracyMeters}
                  showCoordinateChip
                  onChange={(lat, lng) => void handlePinSettle(lat, lng)}
                  onLocate={handleUseGps}
                  locating={geo.locating}
                  fallbackContext={{
                    manualNote: t(
                      'report.manualAddressNote',
                      'Automatic address lookup unavailable for this spot. Enter a nearby landmark or street.'
                    ),
                    onCentreServiceArea: () =>
                      void handlePinSettle(configuredCenter.lat, configuredCenter.lng, null),
                  }}
                />
              </Suspense>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                {draft.addressSource === 'GEOCODED' ? (
                  <span data-testid="nominatim-attribution">
                    {t('report.nominatimAttribution', 'Address lookup © OpenStreetMap contributors')}
                  </span>
                ) : (
                  <span />
                )}
                {draft.accuracyMeters && (
                  <span>
                    {t('report.gpsAccuracy', 'GPS accuracy ~{{meters}} m', {
                      meters: draft.accuracyMeters,
                    })}
                  </span>
                )}
              </div>

              <AnimatePresence>
                {nearbyCandidate && (
                  <m.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={MOTION_SPRING}
                    data-testid="nearby-duplicate-card"
                    className="rounded-2xl border border-amber-signal/50 bg-amber-bg p-4 shadow-card"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-amber-text">
                        {t('report.nearbyTitle', 'Someone already reported this nearby')}
                      </div>
                    </div>
                    <div className="mt-2 grid gap-2 text-xs text-ink sm:grid-cols-3">
                      <div className="font-ticket font-semibold">{nearbyCandidate.ticketNo}</div>
                      <div>{nearbyCandidate.category}</div>
                      <div>
                        {t('report.nearbyMeta', '{{count}} affected, ~{{distance}} m away', {
                          count: nearbyCandidate.affectedCount ?? 1,
                          distance: nearbyCandidate.distanceMeters ?? 0,
                        })}
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-ink-muted">
                      {t(
                        'report.nearbyExplain',
                        'Continuing will add your report to this existing ticket instead of creating a duplicate.'
                      )}
                    </p>
                  </m.div>
                )}
              </AnimatePresence>

              {/* Street address or landmark field with reverse-geocode indicator + inline validation */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="report-address"
                    className="block text-xs font-semibold tracking-wide text-ink-muted"
                  >
                    {t('report.addressLabel', 'Street address or landmark')}
                  </label>
                  <div className="flex items-center gap-2 text-xs">
                    {reversingAddress ? (
                      <span className="civic-skeleton inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        <span>{t('report.fetchingAddress', 'Fetching address…')}</span>
                      </span>
                    ) : (
                      draft.addressSource === 'GEOCODED' &&
                      addressTrimmed.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('report.matchesPin', 'Matches pin location')}</span>
                        </span>
                      )
                    )}
                    <span className="font-ticket text-[11px] text-ink-muted">
                      {draft.address.length}/{ADDRESS_MAX_LEN}
                    </span>
                  </div>
                </div>

                {manualAddressFallback && (
                  <p className="text-xs font-medium text-amber-text">
                    {t(
                      'report.manualAddressNote',
                      'Automatic address lookup unavailable for this spot. Enter a nearby landmark or street.'
                    )}
                  </p>
                )}

                <input
                  ref={addressInputRef}
                  id="report-address"
                  type="text"
                  maxLength={ADDRESS_MAX_LEN}
                  aria-invalid={step1Attempted && !hasValidAddress ? true : undefined}
                  value={draft.address}
                  onChange={(e) => {
                    if (step1Attempted) setStep1Attempted(false);
                    setDraft((prev) => ({
                      ...prev,
                      address: e.target.value,
                      addressSource: 'MANUAL',
                    }));
                  }}
                  placeholder={t('report.addressPlaceholder', 'e.g. Anna Salai near Gemini Flyover')}
                  className={`min-h-[48px] w-full rounded-full border bg-surface/95 px-4 py-2 text-[15px] text-ink placeholder:text-ink-muted/65 transition-[border-color,box-shadow] duration-200 ${
                    step1Attempted && !hasValidAddress
                      ? 'border-crimson focus-visible:border-crimson focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson/25'
                      : 'border-border-strong/65 hover:border-border-strong focus-visible:border-[var(--accent)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--accent-soft)]'
                  }`}
                />

                <AnimatePresence>
                  {step1Attempted && !hasValidAddress && (
                    <m.p
                      role="alert"
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="flex items-center gap-1.5 text-xs font-medium text-crimson"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {t(
                          'report.addressRequiredInline',
                          'Add a street or landmark so officers can find it'
                        )}
                      </span>
                    </m.p>
                  )}
                </AnimatePresence>
              </div>

              {/* Sticky mobile footer bar with backdrop blur + safe-area padding */}
              <div className="flex items-center justify-between gap-3 pt-2 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:border-t max-sm:border-border/80 max-sm:bg-surface/85 max-sm:px-4 max-sm:py-3 max-sm:backdrop-blur-md max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:max-sm:border-white/[0.08]">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => goToStep(0)}
                  leftIcon={
                    <ArrowLeft
                      className="h-4 w-4 transition-transform duration-150 group-hover/back:-translate-x-1 motion-reduce:transform-none"
                      aria-hidden="true"
                    />
                  }
                  className="group/back"
                >
                  {t('common.back', 'Back')}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  aria-disabled={!canContinueStep1}
                  title={missingStep1Tooltip}
                  onClick={handleStep1Continue}
                  className={`civic-btn-shine group/next active:scale-[0.97] ${
                    !canContinueStep1 ? 'opacity-65' : ''
                  }`}
                >
                  <span>{t('common.next', 'Next')}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover/next:translate-x-1 motion-reduce:transform-none"
                    aria-hidden="true"
                  />
                </Button>
              </div>
            </m.section>
          )}

          {draft.step === 2 && (
            <m.section
              key="step-2"
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: stepDir * 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: stepDir * -16 }}
              transition={{ duration: reduce ? 0.12 : WIZARD_STEP_DURATION_S, ease: MOTION_EASE_OUT }}
              className="civic-card space-y-5 p-4 sm:p-6"
            >
              <h2 className="text-lg font-semibold text-ink">
                {t('report.detailsTitle', 'Photos and description')}
              </h2>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-sm font-medium text-ink">
                    {t('report.photosLabel', 'Photos (up to 3, max 5 MB each)')}
                  </label>
                  <span className="font-ticket text-xs font-semibold text-ink-muted">
                    {photos.length}/{MAX_IMAGE_FILES}
                  </span>
                </div>
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (photos.length < MAX_IMAGE_FILES) setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOver(false);
                    if (photos.length < MAX_IMAGE_FILES) {
                      void handleFilesSelected(e.dataTransfer.files);
                    }
                  }}
                  className={`flex min-h-[104px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[20px] border-2 border-dashed px-4 py-5 text-center backdrop-blur-md transition-[border-color,background-color,transform] duration-150 ${
                    photos.length >= MAX_IMAGE_FILES
                      ? 'cursor-not-allowed border-[var(--glass-border)] bg-[var(--glass-bg-muted)] opacity-60'
                      : isDragOver
                        ? 'scale-[1.01] border-[var(--accent-solid)] bg-[var(--accent-soft)]'
                        : 'border-[var(--glass-border-strong)] bg-[var(--glass-bg-muted)] hover:border-[var(--accent)] hover:bg-[var(--glass-bg-elevated)]'
                  }`}
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#4f8cff]/20 to-[#22d3c5]/20 text-[var(--accent-solid)]">
                    <Camera className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold text-ink">
                    {t('report.addPhotos', 'Add photos')}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {t('report.dragDropHint', 'Drag & drop images here or tap to browse (JPEG, PNG, WebP)')}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={photos.length >= MAX_IMAGE_FILES}
                    onChange={(e) => void handleFilesSelected(e.target.files)}
                    className="sr-only"
                  />
                </label>

                {uploadProgress !== null && (
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--glass-bg-muted)]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#4f8cff] to-[#22d3c5] transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                )}
                {photoError && <p className="text-xs font-medium text-crimson">{photoError}</p>}

                {photos.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
                    {photos.map((p) => (
                      <div
                        key={p.id}
                        className="group/thumb relative aspect-[4/3] overflow-hidden rounded-2xl border border-[var(--glass-border-strong)] bg-[var(--glass-bg-muted)] shadow-sm"
                      >
                        <img
                          src={p.previewUrl}
                          alt={p.file.name}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover/thumb:scale-105"
                        />
                        <button
                          type="button"
                          onClick={() => removePhoto(p.id)}
                          aria-label={t('report.removePhoto', 'Remove photo')}
                          className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/75 text-white backdrop-blur-sm transition-transform hover:scale-105"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="report-description" className="text-sm font-medium text-ink">
                      {t('report.descriptionLabel', 'Describe the issue')}
                    </label>
                    <AiDescriptionAssistant
                      categoryName={selectedCategory?.name}
                      address={draft.address.trim() || undefined}
                      currentDescription={draft.description}
                      resetToken={aiSessionResetKey}
                      onUseDescription={(nextText) =>
                        setDraft((prev) => ({
                          ...prev,
                          description: nextText.slice(0, 2000),
                        }))
                      }
                      onAppendDescription={(chunk) =>
                        setDraft((prev) => {
                          const existing = prev.description.trim();
                          const combined = existing ? `${existing}\n${chunk}` : chunk;
                          return {
                            ...prev,
                            description: combined.slice(0, 2000),
                          };
                        })
                      }
                    />
                  </div>
                  <span
                    className={`ml-auto font-ticket text-xs ${
                      descLen < 10 ? 'text-amber-text' : 'text-ink-muted'
                    }`}
                  >
                    {descLen}/2000
                  </span>
                </div>
                <textarea
                  id="report-description"
                  rows={4}
                  maxLength={2000}
                  value={draft.description}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder={t(
                    'report.descriptionPlaceholder',
                    'Describe what happened, exact landmark, and any safety hazard (10-2000 characters).'
                  )}
                  className="w-full rounded-[20px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-[15px] text-ink placeholder:text-ink-muted/65 focus:border-[var(--accent)] focus:bg-[var(--shell)] focus:outline-none focus:ring-[3px] focus:ring-[var(--accent-soft)]"
                />
              </div>

              <div className="rounded-2xl border border-border bg-surface-muted/50 p-3.5">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={draft.anonymous}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, anonymous: e.target.checked }))
                    }
                    className="mt-1 h-4 w-4 rounded border-border accent-brand"
                  />
                  <span className="text-sm">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                      <EyeOff className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                      <span>{t('report.anonymousLabel', 'Report anonymously')}</span>
                    </span>
                    <span className="mt-1 block text-xs text-ink-muted">
                      {t(
                        'report.anonymousExplain',
                        'Your name and contact details remain hidden from ward officers; your account can still track and reply to updates.'
                      )}
                    </span>
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => goToStep(1)}
                  leftIcon={
                    <ArrowLeft
                      className="h-4 w-4 transition-transform duration-150 group-hover/back:-translate-x-1 motion-reduce:transform-none"
                      aria-hidden="true"
                    />
                  }
                  className="group/back"
                >
                  {t('common.back', 'Back')}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={!canContinueStep2}
                  onClick={() => goToStep(3)}
                  className="civic-btn-shine group/next"
                >
                  <span>{t('common.next', 'Next')}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover/next:translate-x-1 motion-reduce:transform-none"
                    aria-hidden="true"
                  />
                </Button>
              </div>
            </m.section>
          )}

          {draft.step === 3 && (
            <m.section
              key="step-3"
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: stepDir * 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: stepDir * -16 }}
              transition={{ duration: reduce ? 0.12 : WIZARD_STEP_DURATION_S, ease: MOTION_EASE_OUT }}
              className="civic-card space-y-4 p-4 sm:p-6"
            >
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-brand" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-ink">
                  {t('report.reviewTitle', 'Review and submit')}
                </h2>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-crimson/40 bg-crimson-bg p-3 text-sm font-medium text-crimson"
                >
                  {submitError}
                </div>
              )}

              <dl className="divide-y divide-border rounded-2xl border border-border text-sm">
                <div className="grid gap-1 p-3 sm:grid-cols-3">
                  <dt className="text-ink-muted">{t('citizen.category', 'Category')}</dt>
                  <dd className="font-semibold text-ink sm:col-span-2">
                    {selectedCategory?.name ?? draft.categoryId}
                  </dd>
                </div>
                <div className="grid gap-1 p-3 sm:grid-cols-3">
                  <dt className="text-ink-muted">{t('report.steps.location', 'Location')}</dt>
                  <dd className="text-ink sm:col-span-2">
                    <div>{draft.address || t('report.noAddressText', 'Coordinates pinned on map')}</div>
                    <div className="font-ticket text-xs text-ink-muted">
                      {draft.latitude.toFixed(5)}, {draft.longitude.toFixed(5)}
                    </div>
                  </dd>
                </div>
                <div className="grid gap-1 p-3 sm:grid-cols-3">
                  <dt className="text-ink-muted">{t('report.steps.details', 'Details')}</dt>
                  <dd className="whitespace-pre-wrap text-ink sm:col-span-2">
                    {draft.description}
                  </dd>
                </div>
                <div className="grid gap-1 p-3 sm:grid-cols-3">
                  <dt className="text-ink-muted">{t('report.photosCount', 'Photos attached')}</dt>
                  <dd className="font-ticket text-ink sm:col-span-2">{photos.length}</dd>
                </div>
                <div className="grid gap-1 p-3 sm:grid-cols-3">
                  <dt className="text-ink-muted">{t('report.anonymousLabel', 'Anonymous')}</dt>
                  <dd className="text-ink sm:col-span-2">
                    {draft.anonymous ? t('common.yes', 'Yes') : t('common.no', 'No')}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => goToStep(2)}
                  leftIcon={
                    <ArrowLeft
                      className="h-4 w-4 transition-transform duration-150 group-hover/back:-translate-x-1 motion-reduce:transform-none"
                      aria-hidden="true"
                    />
                  }
                  className="group/back"
                >
                  {t('common.back', 'Back')}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  loading={submitting && !submitSuccess}
                  data-testid="submit-complaint-btn"
                  hideArrowCircle={submitSuccess}
                  leftIcon={
                    submitSuccess ? (
                      <CheckCircle2 className="h-4 w-4 text-white" aria-hidden="true" />
                    ) : undefined
                  }
                  onClick={() => void handleSubmit()}
                  className={`civic-btn-shine ${
                    submitSuccess ? '!bg-gradient-to-r !from-emerald-500 !to-teal-500' : ''
                  }`}
                >
                  {submitSuccess
                    ? t('report.submittedTick', 'Submitted!')
                    : submitError
                      ? t('report.retrySubmit', 'Retry submission')
                      : t('report.submitButton', 'Submit complaint')}
                </Button>
              </div>
            </m.section>
          )}
        </AnimatePresence>
      </m.div>
    </div>
  );
};
export default ReportIssuePage;
