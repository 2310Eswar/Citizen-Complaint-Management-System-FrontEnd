import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import { QrCodeSlot } from '@/components/citizen/ReservedSlots';
import { typedApi, type Schemas } from '@/api/typedApi';
import {
  buildComplaintReceiptHtml,
  getReceiptLabels,
  getVerificationUrl,
  mapDetailToReceiptData,
} from '@/utils/complaintReceipt';
import { encodeQrMatrix } from '@/utils/qrCodeSvg';

const sampleComplaint: Schemas['ComplaintDetailDto'] = {
  id: '11111111-2222-3333-4444-555555555555',
  ticketNo: 'CMP-2026-000006',
  status: 'IN_PROGRESS',
  priority: 'HIGH',
  merged: false,
  escalationLevel: 1,
  affectedCount: 3,
  categoryName: 'Water pipe burst',
  departmentName: 'Water Supply & Sewerage',
  wardNumber: 12,
  wardName: 'RS Puram',
  anonymous: false,
  citizenDisplayName: 'Eswar Citizen',
  latitude: 11.0168,
  longitude: 76.9558,
  accuracyMeters: 18,
  address: 'DB Road, RS Puram, Coimbatore',
  addressSource: 'GEOCODED',
  description: 'Main line leaking <script>alert(1)</script> continuously.',
  photoLocationMatches: true,
  slaState: 'ON_TRACK',
  slaWindowSeconds: 86400,
  slaDueAt: '2026-12-02T14:00:00Z',
  createdAt: '2026-12-01T08:00:00Z',
  updatedAt: '2026-12-01T10:30:00Z',
  timeline: [
    {
      fromStatus: undefined,
      toStatus: 'SUBMITTED',
      actorRoleLabel: 'Citizen',
      remarks: 'Initial citizen submission',
      createdAt: '2026-12-01T08:00:00Z',
    },
    {
      fromStatus: 'SUBMITTED',
      toStatus: 'IN_PROGRESS',
      actorRoleLabel: 'Junior Engineer',
      remarks: 'Crew dispatched',
      createdAt: '2026-12-01T10:30:00Z',
    },
  ],
  comments: [
    {
      id: 'c-1',
      authorRoleLabel: 'Junior Engineer',
      message: 'Valve shutting down soon.',
      visibility: 'PUBLIC',
      createdAt: '2026-12-01T10:35:00Z',
    },
    {
      id: 'c-2',
      authorRoleLabel: 'Officer',
      message: 'SECRET INTERNAL NOTE',
      visibility: 'INTERNAL',
      createdAt: '2026-12-01T10:36:00Z',
    },
  ],
  attachments: [
    {
      id: 'att-1',
      attachmentType: 'BEFORE',
      mimeType: 'image/webp',
      fileSize: 24576,
      width: 800,
      height: 600,
      sha256: 'abcdef1234567890abcdef1234567890',
      uploadedAt: '2026-12-01T08:00:00Z',
    },
  ],
};

describe('Complaint full-detail receipt generation and download', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
    vi.restoreAllMocks();
  });

  it('builds complete XSS-safe HTML receipt with overview, location, SLA, photos, timeline, public comments, and verification code', () => {
    const labels = getReceiptLabels(i18n.getFixedT('en'));
    const data = mapDetailToReceiptData(sampleComplaint, {
      photos: [
        {
          attachmentType: 'BEFORE',
          fileSize: 24576,
          width: 800,
          height: 600,
          dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk',
        },
      ],
    });

    const html = buildComplaintReceiptHtml(data, 'en', labels);

    expect(html).toContain('CMP-2026-000006');
    expect(html).toContain('Water pipe burst');
    expect(html).toContain('Water Supply &amp; Sewerage');
    expect(html).toContain('#12 — RS Puram');
    expect(html).toContain('11.016800, 76.955800');
    expect(html).toContain('DB Road, RS Puram, Coimbatore');
    expect(html).toContain('ON_TRACK');
    expect(html).toContain('Crew dispatched');
    expect(html).toContain('Valve shutting down soon.');
    expect(html).not.toContain('SECRET INTERNAL NOTE');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Scannable QR verification code for ticket CMP-2026-000006"');
    expect(html).toContain('https://www.google.com/maps?q=11.016800%2C76.955800');
    expect(html).toContain('<ol class="timeline-list">');
    expect(html).toContain('data:image/png;base64,');
    expect(html).toContain('print-color-adjust: exact');
    expect(html).toContain(getVerificationUrl('CMP-2026-000006'));
  });

  it('shows Not applicable for Photo GPS Matches Location when no photos exist and builds a valid QR finder matrix', () => {
    const labels = getReceiptLabels(i18n.getFixedT('en'));
    const data = mapDetailToReceiptData({
      ...sampleComplaint,
      photoLocationMatches: false,
      attachments: [],
    });

    const html = buildComplaintReceiptHtml(data, 'en', labels);
    expect(html).toContain('Not applicable (no photos attached)');

    const qr = encodeQrMatrix('https://civiccare.gov/track/CMP-2026-000006');
    expect(qr.size).toBeGreaterThanOrEqual(21);
    // Top-left finder pattern corner and center must be dark modules
    expect(qr.modules[0]).toBe(1);
    expect(qr.modules[3 * qr.size + 3]).toBe(1);
  });

  it('shields citizen identity on anonymous complaints and translates labels in Tamil', async () => {
    await i18n.changeLanguage('ta');
    const labels = getReceiptLabels(i18n.getFixedT('ta'), 'ta');
    const data = mapDetailToReceiptData({
      ...sampleComplaint,
      anonymous: true,
      citizenDisplayName: 'Should Not Appear',
    });

    const html = buildComplaintReceiptHtml(data, 'ta', labels);
    expect(html).toContain('lang="ta"');
    expect(html).toContain('பெயர் மறைக்கப்பட்ட புகார்');
    expect(html).not.toContain('Should Not Appear');
  });

  it('downloads full complaint-details HTML instead of bare 7x7 SVG when clicking Download in QrCodeSlot', async () => {
    let capturedBlob: Blob | null = null;
    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;
    const createObjectUrlMock = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return 'blob:receipt-url';
    });
    const revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { writable: true, value: createObjectUrlMock });
    Object.defineProperty(URL, 'revokeObjectURL', { writable: true, value: revokeObjectUrlMock });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    vi.spyOn(typedApi, 'fetchAttachmentBlob').mockResolvedValue(
      new Blob(['img'], { type: 'image/png' })
    );

    try {
      render(
        <I18nextProvider i18n={i18n}>
          <QrCodeSlot ticketNo="CMP-2026-000006" complaint={sampleComplaint} />
        </I18nextProvider>
      );

      fireEvent.click(screen.getByTestId('qr-download-btn'));

      await waitFor(() => expect(createObjectUrlMock).toHaveBeenCalledTimes(1));
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(capturedBlob).not.toBeNull();
      expect(capturedBlob!.type).toContain('text/html');

      const text = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(capturedBlob!);
      });
      expect(text).toContain('CMP-2026-000006');
      expect(text).toContain('Water pipe burst');
      expect(text).toContain('DB Road, RS Puram, Coimbatore');
      expect(text).toContain('Crew dispatched');
    } finally {
      Object.defineProperty(URL, 'createObjectURL', {
        writable: true,
        value: origCreateObjectUrl,
      });
      Object.defineProperty(URL, 'revokeObjectURL', {
        writable: true,
        value: origRevokeObjectUrl,
      });
    }
  });
});
