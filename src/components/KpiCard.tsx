import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  HeartHandshake,
  type LucideIcon,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { DataViewMode, DentalKpiComputed } from '../types/dental';

interface KpiCardProps {
  kpi: DentalKpiComputed;
  viewMode?: DataViewMode;
  onOpenBreakdown: (kpi: DentalKpiComputed, mode: 'all' | 'pending') => void;
  onEditManualTarget?: () => void;
}

const ICON_MAP: Record<string, LucideIcon> = {
  caries_free_0_5: ShieldCheck,
  exam_0_5: Search,
  fluoride_0_5: Sparkles,
  caries_free_12: ShieldCheck,
  exam_12: Search,
  sealant_6_12: ClipboardList,
  service_6_12: UserCheck,
  denture_elderly: HeartHandshake,
  access_all_rights: Activity,
};

export function KpiCard({
  kpi,
  viewMode = 'hdc',
  onOpenBreakdown,
  onEditManualTarget,
}: KpiCardProps) {
  const Icon = ICON_MAP[kpi.id] ?? Activity;

  const surfaceStyles = {
    passed: {
      card: 'bg-emerald-50/70 border-emerald-200',
      bar: 'bg-emerald-600',
      statusText: 'text-emerald-700',
      iconBox: 'bg-emerald-100 text-emerald-700',
    },
    warning: {
      card: 'bg-amber-50/65 border-amber-200',
      bar: 'bg-amber-500',
      statusText: 'text-amber-700',
      iconBox: 'bg-amber-100 text-amber-700',
    },
    incomplete: {
      card: 'bg-teal-50/60 border-teal-200',
      bar: 'bg-teal-600',
      statusText: 'text-amber-700',
      iconBox: 'bg-teal-100 text-teal-700',
    },
    below: {
      card:
        kpi.group === 'access'
          ? 'bg-sky-50/70 border-sky-200'
          : kpi.group === 'elderly'
            ? 'bg-rose-50/60 border-rose-200'
            : kpi.group === '0-5'
              ? 'bg-amber-50/55 border-amber-200'
              : 'bg-emerald-50/45 border-emerald-200',
      bar: 'bg-rose-600',
      statusText: 'text-rose-700',
      iconBox:
        kpi.group === 'access'
          ? 'bg-sky-100 text-sky-700'
          : kpi.group === 'elderly'
            ? 'bg-rose-100 text-rose-700'
            : 'bg-slate-100 text-slate-700',
    },
  }[kpi.status];

  const clampedBarWidth = Math.min(Math.max(kpi.percentage, 0), 100);
  const clampedTargetLeft = Math.min(Math.max(kpi.targetPct, 5), 95);

  return (
    <div
      className={`print-break-inside-avoid flex flex-col justify-between rounded-xl border p-4 transition-colors ${surfaceStyles.card}`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-800 leading-snug">
            {kpi.title}
          </h3>
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${surfaceStyles.iconBox}`}
            aria-hidden="true"
          >
            <Icon className="h-4 w-4" />
          </span>
        </div>

        <div className="mt-2.5">
          <div className="font-display text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {kpi.percentage.toFixed(1)}%
          </div>
          <div className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
            {kpi.numerator.toLocaleString()} / {kpi.denominator.toLocaleString()}{' '}
            {kpi.unitLabel}
          </div>
          {(viewMode === 'hosxp' || kpi.missingInHdc > 0) && (
            <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
              {viewMode === 'hosxp'
                ? `จาก HOSxP · ใน HDC ${kpi.hdcNumerator.toLocaleString()}`
                : `HOSxP ${kpi.hosxpNumerator.toLocaleString()} · ตกหล่น ${kpi.missingInHdc}`}
            </div>
          )}
        </div>

        {/* แถบเกณฑ์เป้าหมาย */}
        <div className="mt-3.5">
          <div className="relative h-2 w-full rounded-full bg-slate-200/90">
            <div
              className={`h-full rounded-full transition-all duration-300 ${surfaceStyles.bar}`}
              style={{ width: `${clampedBarWidth}%` }}
            />
            <div
              className="absolute top-1/2 h-3.5 w-0.5 -translate-y-1/2 bg-slate-800"
              style={{ left: `${clampedTargetLeft}%` }}
              title={`เกณฑ์เป้าหมาย ${kpi.targetPct}%`}
            />
          </div>
        </div>

        {/* สถานะและเกณฑ์ */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
          <span
            className={`inline-flex items-center gap-1 font-semibold ${surfaceStyles.statusText}`}
          >
            {kpi.status === 'passed' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            )}
            {kpi.statusLabel}
          </span>
          <span className="font-mono text-slate-600 tabular-nums">
            เป้า {kpi.targetPct}%
            {kpi.scoreLabel ? ` · ${kpi.scoreLabel}` : ''}
          </span>
        </div>

        {kpi.status === 'incomplete' &&
          typeof kpi.coveragePct === 'number' &&
          typeof kpi.minCoveragePct === 'number' && (
            <p className="mt-2 text-xs leading-relaxed text-slate-700">
              ตรวจได้ {kpi.coveragePct.toFixed(1)}% ต้องถึง {kpi.minCoveragePct}%
              จึงเข้าเกณฑ์ให้คะแนน
            </p>
          )}

        {typeof kpi.subValueA === 'number' &&
          typeof kpi.subValueB === 'number' && (
            <div className="mt-2.5 flex items-center gap-3 text-xs text-slate-600 border-t border-slate-200/70 pt-2">
              <span className="font-mono tabular-nums">
                {kpi.subLabelA}: <strong className="text-slate-900">{kpi.subValueA}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {kpi.subLabelB}: <strong className="text-slate-900">{kpi.subValueB}</strong>
              </span>
            </div>
          )}
      </div>

      {/* ปุ่มดำเนินการ */}
      <div className="no-print mt-4 flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onOpenBreakdown(kpi, 'all')}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
        >
          รายหน่วย / รายชื่อ
        </button>
        {kpi.id !== 'caries_free_0_5' && kpi.id !== 'caries_free_12' && (
          <button
            type="button"
            onClick={() => onOpenBreakdown(kpi, 'pending')}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              kpi.status === 'below'
                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            ยังไม่ได้รับ
          </button>
        )}
        {kpi.hasManualTarget && onEditManualTarget && (
          <button
            type="button"
            onClick={onEditManualTarget}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 transition-colors whitespace-nowrap shrink-0"
          >
            ตั้งเป้าจัดสรร
          </button>
        )}
      </div>
    </div>
  );
}
