import { http, HttpResponse, type HttpHandler } from 'msw';
import { isMockGroupEnabled } from '@/api/mockConfig';
import {
  mockAnalyticsHotspots,
  mockAnalyticsSummary,
  mockComplaintOverrides,
  mockFeedbackState,
  mockNotificationsState,
  mockPublicSlaReport,
  mockPublicTrackMap,
} from './mockStore';

export function buildMockHandlers(): HttpHandler[] {
  const handlers: HttpHandler[] = [];

  if (isMockGroupEnabled('notifications')) {
    handlers.push(
      http.get('/api/notifications', () => {
        const unreadCount = mockNotificationsState.filter((n) => !n.read).length;
        return HttpResponse.json({
          items: mockNotificationsState,
          unreadCount,
        });
      }),
      http.post('/api/notifications/:id/read', ({ params }) => {
        const id = String(params.id);
        const item = mockNotificationsState.find((n) => n.id === id);
        if (item) {
          item.read = true;
        }
        return HttpResponse.json({ id, read: true });
      }),
      http.post('/api/notifications/read-all', () => {
        let updatedCount = 0;
        for (const item of mockNotificationsState) {
          if (!item.read) {
            item.read = true;
            updatedCount += 1;
          }
        }
        return HttpResponse.json({ updatedCount });
      })
    );
  }

  if (isMockGroupEnabled('feedback')) {
    handlers.push(
      http.post('/api/complaints/:id/feedback', async ({ params, request }) => {
        const complaintId = String(params.id);
        const body = (await request.json()) as { rating: number; comment?: string };
        const record = {
          complaintId,
          rating: Number(body.rating ?? 5),
          comment: String(body.comment ?? '').trim(),
          submittedAt: new Date().toISOString(),
        };
        mockFeedbackState.set(complaintId, record);
        return HttpResponse.json(record, { status: 201 });
      }),
      http.post('/api/complaints/:id/close', ({ params }) => {
        const complaintId = String(params.id);
        const updatedAt = new Date().toISOString();
        mockComplaintOverrides.set(complaintId, { status: 'CLOSED', updatedAt });
        return HttpResponse.json({
          complaintId,
          status: 'CLOSED',
          closedAt: updatedAt,
        });
      }),
      http.post('/api/complaints/:id/reopen', async ({ params, request }) => {
        const complaintId = String(params.id);
        const body = (await request.json()) as { reason?: string };
        const updatedAt = new Date().toISOString();
        const reason = String(body?.reason ?? '').trim();
        mockComplaintOverrides.set(complaintId, {
          status: 'REOPENED',
          reason,
          updatedAt,
        });
        return HttpResponse.json({
          complaintId,
          status: 'REOPENED',
          reason,
          reopenedAt: updatedAt,
        });
      })
    );
  }

  if (isMockGroupEnabled('analytics')) {
    handlers.push(
      http.get('/api/admin/analytics/summary', () => {
        return HttpResponse.json(mockAnalyticsSummary);
      }),
      http.get('/api/admin/analytics/hotspots', () => {
        return HttpResponse.json(mockAnalyticsHotspots);
      }),
      http.get('/api/admin/analytics/export.csv', () => {
        const lines = [
          'department,compliance_percent,resolved_count',
          ...mockAnalyticsSummary.departmentRanking.map(
            (r) => `"${r.department}",${r.compliancePercent},${r.resolvedCount}`
          ),
        ];
        return new HttpResponse(lines.join('\n'), {
          status: 200,
          headers: {
            'Content-Type': 'text/csv;charset=utf-8',
            'Content-Disposition': 'attachment; filename="analytics-summary.csv"',
          },
        });
      })
    );
  }

  if (isMockGroupEnabled('public-tracking')) {
    handlers.push(
      http.get('/api/public/track/:token', ({ params }) => {
        const token = String(params.token);
        const record = mockPublicTrackMap[token];
        if (!record) {
          return HttpResponse.json({ message: 'Not found' }, { status: 404 });
        }
        return HttpResponse.json(record);
      }),
      http.get('/api/public/sla-report', () => {
        return HttpResponse.json(mockPublicSlaReport);
      })
    );
  }

  handlers.push(
    http.post('/api/ai/describe-assist', async ({ request }) => {
      const body = (await request.json().catch(() => ({}))) as {
        message?: string;
        categoryName?: string;
        address?: string;
        currentDescription?: string;
        language?: string;
      };
      const isTa = body.language === 'ta' || /[\u0B80-\u0BFF]/.test(body.message ?? '');
      const category = body.categoryName || (isTa ? 'நகராட்சி புகார்' : 'municipal issue');
      const location = body.address || (isTa ? 'பின் செய்யப்பட்ட இடம்' : 'the pinned location');
      const draft = isTa
        ? `${location} அருகே ${category} தொடர்பான பிரச்சனை கடந்த 3 நாட்களாக தொடர்ந்து உள்ளது. இதனால் பொதுமக்கள் மற்றும் வாகன ஓட்டிகளுக்கு பாதுகாப்பு அபாயம் ஏற்பட்டுள்ளது. உடனடி நடவடிக்கை எடுக்கவும்.`
        : `Issue reported under ${category} near ${location}. The problem has persisted for several days and poses a safety hazard to residents and commuters. Please inspect and resolve at the earliest.`;
      return HttpResponse.json({
        reply: `${isTa ? 'கீழே உள்ள வரைவைப் பயன்படுத்தலாம்:' : 'Here is a clear draft based on your wizard details:'}\n[DESCRIPTION]\n${draft}\n[/DESCRIPTION]`,
        suggestedDescription: draft,
        blocked: false,
      });
    })
  );

  return handlers;
}
