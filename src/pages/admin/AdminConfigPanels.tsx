import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Clock, Edit2, Plus, Power, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { typedApi, type Schemas } from '@/api/typedApi';
import { parseApiError } from '@/utils/apiError';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Dialog } from '@/components/ui/Dialog';
import { Skeleton } from '@/components/ui/Skeleton';

export const CategoriesPanel: React.FC = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Schemas['CategoryDto'] | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<Schemas['CategoryDto'] | null>(null);
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [defaultPriority, setDefaultPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('MEDIUM');

  const { data: catsPage, isLoading } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => typedApi.get('/api/admin/categories', { query: { page: 0, size: 50 } }),
  });
  const { data: deptsPage } = useQuery({
    queryKey: ['admin-depts-all'],
    queryFn: () => typedApi.get('/api/admin/departments', { query: { page: 0, size: 50 } }),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing?.id) {
        return typedApi.put('/api/admin/categories/{id}', {
          pathParams: { id: editing.id },
          body: {
            departmentId,
            name: name.trim(),
            defaultPriority,
            version: editing.version ?? 0,
          },
        });
      }
      return typedApi.post('/api/admin/categories', {
        body: { departmentId, name: name.trim(), defaultPriority },
      });
    },
    onSuccess: () => {
      setCreateOpen(false);
      setEditing(null);
      toast.success('Category saved');
      void qc.invalidateQueries({ queryKey: ['admin-categories'] });
    },
    onError: (err) => toast.error(parseApiError(err, t('errors.generic')).message),
  });

  const deactivateMutation = useMutation({
    mutationFn: async (cat: Schemas['CategoryDto']) => {
      if (!cat.id) throw new Error('Missing ID');
      return typedApi.post('/api/admin/categories/{id}/deactivate', {
        pathParams: { id: cat.id },
        body: { version: cat.version ?? 0 },
      });
    },
    onSuccess: () => {
      setConfirmDeactivate(null);
      toast.success('Category deactivated');
      void qc.invalidateQueries({ queryKey: ['admin-categories'] });
    },
    onError: (err) => toast.error(parseApiError(err, t('errors.generic')).message),
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          variant="primary"
          className="w-full sm:w-auto"
          onClick={() => {
            setEditing(null);
            setName('');
            setDepartmentId('');
            setDefaultPriority('MEDIUM');
            setCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add category
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-2xl" />
      ) : (
        <div className="civic-table-wrap">
          <table className="w-full text-left text-xs max-sm:block">
            <thead className="sticky top-0 z-10 border-b border-[var(--glass-border)] bg-[var(--glass-bg-elevated)] text-[11px] uppercase tracking-wider text-ink-muted backdrop-blur-md max-sm:hidden">
              <tr>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Department</th>
                <th className="px-4 py-3 font-semibold">Default priority</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 max-sm:block max-sm:space-y-3 max-sm:divide-y-0 max-sm:p-3">
              {(catsPage?.content ?? []).map((c) => (
                <tr key={c.id} className="transition-colors hover:bg-surface-muted/35 max-sm:block max-sm:rounded-2xl max-sm:border max-sm:border-[var(--border)] max-sm:bg-[var(--surface-2)]/45 max-sm:p-4">
                  <td data-label="Category" className="px-4 py-3 font-medium text-ink max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:px-0 max-sm:py-1.5 max-sm:text-right max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]">{c.name}</td>
                  <td data-label="Department" className="px-4 py-3 text-ink-muted max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:px-0 max-sm:py-1.5 max-sm:text-right max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]">{c.departmentName}</td>
                  <td data-label="Default priority" className="px-4 py-3 font-ticket max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:px-0 max-sm:py-1.5 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]">{c.defaultPriority}</td>
                  <td data-label="Status" className="px-4 py-3 max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:px-0 max-sm:py-1.5 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]">
                    <span className={c.active ? 'inline-flex items-center rounded-full border border-success/40 bg-success-bg px-2.5 py-0.5 text-[11px] font-semibold text-success' : 'inline-flex items-center rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted'}>
                      {c.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 max-sm:mt-2 max-sm:flex max-sm:justify-end max-sm:border-t max-sm:border-border/50 max-sm:px-0 max-sm:pb-0 max-sm:pt-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Edit ${c.name}`}
                      onClick={() => {
                        setEditing(c);
                        setName(c.name ?? '');
                        setDepartmentId(c.departmentId ?? '');
                        setDefaultPriority(c.defaultPriority ?? 'MEDIUM');
                      }}
                    >
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    {c.active && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Deactivate ${c.name}`}
                        onClick={() => setConfirmDeactivate(c)}
                      >
                        <Power className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={createOpen || Boolean(editing)}
        onOpenChange={(o) => {
          if (!o) {
            setCreateOpen(false);
            setEditing(null);
          }
        }}
        title={editing ? 'Edit category' : 'Add category'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!departmentId) {
              toast.error('Please select a department');
              return;
            }
            saveMutation.mutate();
          }}
          className="space-y-3"
        >
          <Input id="c-name" label="Category name" required value={name} onChange={(e) => setName(e.target.value)} />
          <Select
            id="c-dept"
            label="Department"
            value={departmentId}
            onValueChange={setDepartmentId}
            placeholder="Select department…"
            options={(deptsPage?.content ?? [])
              .filter((d) => Boolean(d.id))
              .map((d) => ({ value: d.id!, label: d.name ?? d.code ?? d.id! }))}
          />
          <Select
            id="c-priority"
            label="Default priority"
            value={defaultPriority}
            onValueChange={(v) => setDefaultPriority(v as 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL')}
            options={(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map((p) => ({
              value: p,
              label: p,
            }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => { setCreateOpen(false); setEditing(null); }}>Cancel</Button>
            <Button type="submit" variant="primary" loading={saveMutation.isPending}>Save</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(confirmDeactivate)}
        onOpenChange={(o) => { if (!o) setConfirmDeactivate(null); }}
        title="Deactivate category?"
        description={confirmDeactivate?.name}
      >
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setConfirmDeactivate(null)}>Cancel</Button>
          <Button
            type="button"
            variant="danger"
            loading={deactivateMutation.isPending}
            onClick={() => confirmDeactivate && deactivateMutation.mutate(confirmDeactivate)}
          >
            Deactivate
          </Button>
        </div>
      </Dialog>
    </div>
  );
};

export const SlaPoliciesPanel: React.FC = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Schemas['SlaPolicyDto'] | null>(null);
  const [resHours, setResHours] = useState('');
  const [escHours, setEscHours] = useState('');
  const [conflictErr, setConflictErr] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-sla-policies'],
    queryFn: () => typedApi.get('/api/admin/sla-policies', { query: { page: 0, size: 100 } }),
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editing?.id) throw new Error('Missing ID');
      return typedApi.put('/api/admin/sla-policies/{id}', {
        pathParams: { id: editing.id },
        body: {
          resolutionHours: Number(resHours),
          escalationHours: Number(escHours),
          version: editing.version ?? 0,
        },
      });
    },
    onSuccess: () => {
      setEditing(null);
      setConflictErr(null);
      toast.success('SLA policy updated');
      void qc.invalidateQueries({ queryKey: ['admin-sla-policies'] });
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) setConflictErr(parsed.message);
      else toast.error(parsed.message);
    },
  });

  const policies = data?.content ?? [];
  const categories = Array.from(new Set(policies.map((p) => p.categoryName ?? ''))).filter(Boolean);
  const priorities: Array<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'> = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

  const invalidHours = Number(escHours) >= Number(resHours);

  return (
    <div className="space-y-4">
      <div className="civic-card px-4 py-3 text-xs text-ink-muted">
        Running complaint deadlines are unaffected by SLA policy edits; changes apply only to newly created SLA windows.
      </div>

      {isLoading ? (
        <Skeleton className="h-56 w-full rounded-2xl" />
      ) : (
        <>
          {/* Mobile (<640px) stacked SLA cards so 4 priorities never wrap/clip horizontally */}
          <div className="space-y-3 sm:hidden">
            {categories.map((cat) => (
              <div
                key={cat}
                className="civic-card space-y-3 p-4"
              >
                <div className="text-sm font-semibold text-ink">{cat}</div>
                <div className="grid grid-cols-2 gap-2.5">
                  {priorities.map((pr) => {
                    const cell = policies.find((p) => p.categoryName === cat && p.priority === pr);
                    return (
                      <div
                        key={pr}
                        className="flex flex-col gap-1.5 rounded-[14px] border border-border bg-[var(--surface-2)]/65 p-2.5 dark:border-white/[0.08]"
                      >
                        <span className="font-ticket text-[10px] font-semibold tracking-wider text-ink-muted">
                          {pr}
                        </span>
                        {cell ? (
                          <button
                            type="button"
                            onClick={() => {
                              setConflictErr(null);
                              setEditing(cell);
                              setResHours(String(cell.resolutionHours ?? 24));
                              setEscHours(String(cell.escalationHours ?? 8));
                            }}
                            className="inline-flex min-h-[36px] w-full items-center justify-center whitespace-nowrap rounded-full border border-border bg-[var(--shell)] px-2.5 py-1 font-ticket text-xs font-semibold text-ink transition-colors hover:border-brand hover:bg-brand-soft/40"
                          >
                            {cell.resolutionHours}h / {cell.escalationHours}h
                          </button>
                        ) : (
                          <span className="font-ticket text-xs text-ink-muted">-</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop & Tablet (>=640px) matrix table */}
          <div className="civic-table-wrap hidden sm:block">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-[var(--glass-border)] bg-[var(--glass-bg-elevated)] text-[11px] uppercase tracking-wider text-ink-muted backdrop-blur-md">
                <tr>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  {priorities.map((pr) => (
                    <th key={pr} className="px-4 py-3 font-semibold font-ticket">{pr}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {categories.map((cat) => (
                  <tr key={cat} className="transition-colors hover:bg-surface-muted/35">
                    <td className="px-4 py-3 font-medium text-ink">{cat}</td>
                    {priorities.map((pr) => {
                      const cell = policies.find((p) => p.categoryName === cat && p.priority === pr);
                      return (
                        <td key={pr} className="px-4 py-3">
                          {cell ? (
                            <button
                              type="button"
                              onClick={() => {
                                setConflictErr(null);
                                setEditing(cell);
                                setResHours(String(cell.resolutionHours ?? 24));
                                setEscHours(String(cell.escalationHours ?? 8));
                              }}
                              className="min-h-[36px] whitespace-nowrap rounded-full border border-border bg-surface px-3 py-1 font-ticket text-[11px] font-medium transition-colors hover:border-brand hover:bg-brand-soft/40"
                            >
                              {cell.resolutionHours}h / {cell.escalationHours}h
                            </button>
                          ) : (
                            '-'
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(o) => { if (!o) setEditing(null); }}
        title={`Edit SLA: ${editing?.categoryName ?? ''} (${editing?.priority ?? ''})`}
      >
        <form onSubmit={(e) => { e.preventDefault(); updateMutation.mutate(); }} className="space-y-3">
          {conflictErr && (
            <div className="rounded border border-crimson/40 bg-crimson-bg p-2.5 text-xs text-crimson space-y-2">
              <div>{conflictErr}</div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  void refetch().then((res) => {
                    const fresh = res.data?.content?.find((x) => x.id === editing?.id);
                    if (fresh) {
                      setEditing(fresh);
                      setConflictErr(null);
                    }
                  });
                }}
              >
                Reload the latest and re-apply
              </Button>
            </div>
          )}
          <Input id="sla-res" label="Resolution hours (1-720)" type="number" min={1} max={720} required value={resHours} onChange={(e) => setResHours(e.target.value)} />
          <Input id="sla-esc" label="Escalation step hours (< resolution)" type="number" min={1} max={360} required value={escHours} onChange={(e) => setEscHours(e.target.value)} />
          {invalidHours && (
            <p className="text-xs font-medium text-crimson">
              Escalation hours must be less than resolution hours.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={invalidHours} loading={updateMutation.isPending}>Save</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

export const SystemAndAuditPanel: React.FC<{ section?: 'settings' | 'audit' | 'both' }> = ({
  section = 'both',
}) => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [scaleInput, setScaleInput] = useState('');
  const [entityType, setEntityType] = useState('');
  const [auditPage, setAuditPage] = useState(0);

  const { data: slaScale, refetch: refetchScale } = useQuery({
    queryKey: ['admin-sla-scale'],
    queryFn: async () => {
      const d = await typedApi.get('/api/admin/settings/sla-scale');
      setScaleInput(String(d.slaTimeScale ?? 1));
      return d;
    },
    enabled: section !== 'audit',
  });

  const { data: scheduler } = useQuery({
    queryKey: ['admin-scheduler-status'],
    queryFn: () => typedApi.get('/api/admin/scheduler-status'),
    refetchInterval: 30_000,
    enabled: section !== 'audit',
  });

  const { data: auditLog, isLoading: auditLoading } = useQuery({
    queryKey: ['admin-audit-log', { entityType, auditPage }],
    queryFn: () =>
      typedApi.get('/api/admin/audit-log', {
        query: { entityType: entityType || undefined, page: auditPage, size: 15 },
      }),
    enabled: section !== 'settings',
  });

  const scaleMutation = useMutation({
    mutationFn: async (nextScale: number) => {
      return typedApi.put('/api/admin/settings/sla-scale', {
        body: { slaTimeScale: nextScale, version: slaScale?.version ?? 0 },
      });
    },
    onSuccess: (updated) => {
      setScaleInput(String(updated.slaTimeScale ?? 1));
      toast.success('SLA time scale updated');
      void qc.invalidateQueries({ queryKey: ['admin-sla-scale'] });
      void qc.invalidateQueries({ queryKey: ['public-settings'] });
    },
    onError: (err) => {
      const parsed = parseApiError(err, t('errors.generic'));
      if (parsed.isConflict) void refetchScale();
      toast.error(parsed.message);
    },
  });

  const showSettings = section === 'settings' || section === 'both';
  const showAudit = section === 'audit' || section === 'both';

  return (
    <div className="space-y-6">
      {showSettings && slaScale?.demoTimingActive && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-amber-signal/60 bg-amber-bg p-4 text-sm text-amber-text shadow-card"
        >
          <span className="font-semibold">
            Demo timing active (sla_time_scale = {slaScale.slaTimeScale}). Remember to restore 1.0 after verification.
          </span>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            loading={scaleMutation.isPending}
            onClick={() => scaleMutation.mutate(1.0)}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset to normal (1.0)
          </Button>
        </div>
      )}

      {showSettings && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="civic-card p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-ink">
              <Clock className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>SLA Time Scale</span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                scaleMutation.mutate(Number(scaleInput));
              }}
              className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-2"
            >
              <div className="min-w-0 flex-1">
                <Input
                  id="sla-scale-input"
                  label="sla_time_scale (0.001 - 10.0)"
                  type="number"
                  step="0.0001"
                  min="0.001"
                  max="10"
                  value={scaleInput}
                  onChange={(e) => setScaleInput(e.target.value)}
                />
              </div>
              <Button type="submit" variant="primary" loading={scaleMutation.isPending} className="w-full sm:w-auto">
                Apply
              </Button>
            </form>
          </section>

          <section className="civic-card p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-ink">
              <Activity className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>Scheduler health</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
              <div>Last run: <span className="font-ticket">{scheduler?.lastRunAt ? new Date(scheduler.lastRunAt).toLocaleTimeString() : 'Never'}</span></div>
              <div>Batch checked: <span className="font-ticket font-semibold">{scheduler?.lastBatchChecked ?? 0}</span></div>
              <div>75% / 90% warns: <span className="font-ticket font-semibold">{scheduler?.lastWarnings75Sent ?? 0} / {scheduler?.lastWarnings90Sent ?? 0}</span></div>
              <div>Escalations: <span className="font-ticket font-semibold">{scheduler?.lastEscalationsProcessed ?? 0}</span></div>
              <div>Final breaches: <span className="font-ticket font-semibold">{scheduler?.lastFinalBreaches ?? 0}</span></div>
              <div>Failures: <span className="font-ticket font-semibold text-crimson">{scheduler?.lastFailureCount ?? 0}</span></div>
            </div>
          </section>
        </div>
      )}

      {showAudit && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-ink">{t('admin.audit.title', 'Immutable admin audit log')}</h3>
            <select
              aria-label="Entity filter"
              value={entityType}
              onChange={(e) => { setAuditPage(0); setEntityType(e.target.value); }}
              className="civic-select w-full min-h-[38px] text-xs sm:w-auto"
            >
              <option value="">{t('admin.audit.allEntities', 'All entities')}</option>
              <option value="USER">USER</option>
              <option value="OFFICER">OFFICER</option>
              <option value="DEPARTMENT">DEPARTMENT</option>
              <option value="CATEGORY">CATEGORY</option>
              <option value="WARD">WARD</option>
              <option value="SLA_POLICY">SLA_POLICY</option>
              <option value="SYSTEM_SETTING">SYSTEM_SETTING</option>
            </select>
          </div>

          {auditLoading ? (
            <Skeleton className="h-48 w-full rounded-2xl" />
          ) : (
            <div className="civic-table-wrap">
              <table className="w-full text-left text-xs max-sm:block">
                <thead className="sticky top-0 z-10 border-b border-[var(--glass-border)] bg-[var(--glass-bg-elevated)] text-[11px] uppercase tracking-wider text-ink-muted backdrop-blur-md max-sm:hidden">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Time</th>
                    <th className="px-4 py-3 font-semibold">Action</th>
                    <th className="px-4 py-3 font-semibold">Entity</th>
                    <th className="px-4 py-3 font-semibold">{t('admin.audit.reason', 'Reason')}</th>
                    <th className="px-4 py-3 font-semibold">Actor</th>
                    <th className="px-4 py-3 font-semibold">{t('admin.audit.ip', 'IP')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70 max-sm:block max-sm:space-y-3 max-sm:divide-y-0 max-sm:p-3">
                  {(auditLog?.content ?? []).length === 0 ? (
                    <tr className="max-sm:block">
                      <td colSpan={6} className="px-4 py-8 text-center text-ink-muted max-sm:block">
                        {t('admin.audit.empty', 'No audit entries match the current filters.')}
                      </td>
                    </tr>
                  ) : (
                    (auditLog?.content ?? []).map((row) => (
                      <tr key={row.id} className="transition-colors hover:bg-surface-muted/35 max-sm:block max-sm:rounded-2xl max-sm:border max-sm:border-[var(--border)] max-sm:bg-[var(--surface-2)]/45 max-sm:p-4">
                        <td data-label="Time" className="px-4 py-3 font-ticket text-ink-muted max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-4 max-sm:px-0 max-sm:py-1.5 max-sm:text-right max-sm:before:shrink-0 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]">
                          {row.createdAt ? new Date(row.createdAt).toLocaleString() : '-'}
                        </td>
                        <td data-label="Action" className="px-4 py-3 font-ticket font-semibold text-ink max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-4 max-sm:px-0 max-sm:py-1.5 max-sm:text-right max-sm:before:shrink-0 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]">{row.action}</td>
                        <td data-label="Entity" className="px-4 py-3 text-ink-muted max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-4 max-sm:px-0 max-sm:py-1.5 max-sm:text-right max-sm:before:shrink-0 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]">{row.entityType}</td>
                        <td data-label={t('admin.audit.reason', 'Reason')} className="max-w-xs truncate px-4 py-3 text-ink max-sm:flex max-sm:max-w-none max-sm:items-start max-sm:justify-between max-sm:gap-4 max-sm:whitespace-normal max-sm:break-words max-sm:px-0 max-sm:py-1.5 max-sm:text-right max-sm:before:shrink-0 max-sm:before:pt-0.5 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]" title={row.reason ?? ''}>
                          {row.reason ?? '-'}
                        </td>
                        <td data-label="Actor" className="px-4 py-3 text-ink-muted max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-4 max-sm:break-all max-sm:px-0 max-sm:py-1.5 max-sm:text-right max-sm:before:shrink-0 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]">{row.actorEmail ?? '-'}</td>
                        <td data-label={t('admin.audit.ip', 'IP')} className="px-4 py-3 font-ticket text-ink-muted max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-4 max-sm:px-0 max-sm:py-1.5 max-sm:text-right max-sm:before:shrink-0 max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:uppercase max-sm:before:tracking-wider max-sm:before:text-ink-muted max-sm:before:content-[attr(data-label)]">{row.ipAddress ?? '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {(auditLog?.totalPages ?? 0) > 1 && (
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" size="sm" variant="secondary" disabled={auditLog?.first} onClick={() => setAuditPage((p) => p - 1)}>Previous</Button>
              <Button type="button" size="sm" variant="secondary" disabled={auditLog?.last} onClick={() => setAuditPage((p) => p + 1)}>Next</Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
