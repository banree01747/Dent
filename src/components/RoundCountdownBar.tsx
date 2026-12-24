import { CalendarClock, Target } from 'lucide-react';
import { useMemo } from 'react';
import { DentalKpiComputed, EvaluationRound, FiscalYear } from '../types/dental';

interface RoundCountdownBarProps {
  fiscalYear: FiscalYear;
  round: EvaluationRound;
  scopeLabel: string;
  kpis: DentalKpiComputed[];
  nowDate: Date;
  onSelectKpi?: (kpi: DentalKpiComputed) => void;
}

export function RoundCountdownBar({
  fiscalYear,
  round,
  scopeLabel,
  kpis,
  nowDate,
  onSelectKpi,
}: RoundCountdownBarProps) {
  const { cutoffDateLabel, daysLeft, weeksLeft, isOverdue } = useMemo(() => {
    const ceYear = Number(fiscalYear) - 543;
    const cutoffMonth = round === 'round1' ? 2 : 5; // 2 = March, 5 = June (0-indexed)
    const cutoffDay = round === 'round1' ? 31 : 30;
    const cutoff = new Date(ceYear, cutoffMonth, cutoffDay, 23, 59, 59);

    const today = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate(),
    );
    const diffMs = cutoff.getTime() - today.getTime();
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    const weeks = Math.max(1, Math.ceil(Math.max(days, 1) / 7));

    return {
      cutoffDateLabel:
        round === 'round1'
          ? `31 มี.ค. ${fiscalYear}`
          : `30 มิ.ย. ${fiscalYear}`,
      daysLeft: days,
      weeksLeft: weeks,
      isOverdue: days < 0,
    };
  }, [fiscalYear, round, nowDate]);

  const gapAnalysis = useMemo(() => {
    const items = kpis
      .map((kpi) => {
        const neededTotal = Math.ceil((kpi.targetPct / 100) * kpi.denominator);
        const remaining = Math.max(0, neededTotal - kpi.numerator);
        const perWeek = remaining > 0 ? Math.ceil(remaining / weeksLeft) : 0;
        return { kpi, remaining, perWeek };
      })
      .filter((item) => item.remaining > 0)
      .sort((a, b) => b.perWeek - a.perWeek);

    const totalRemaining = items.reduce((s, item) => s + item.remaining, 0);
    const totalPerWeek = items.reduce((s, item) => s + item.perWeek, 0);
    return {
      items,
      topUrgent: items.slice(0, 3),
      totalRemaining,
      totalPerWeek,
    };
  }, [kpis, weeksLeft]);

  return (
    <section className="no-print rounded-xl border border-slate-200 bg-white px-5 py-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
        {/* Left: Countdown & Pace Numbers */}
        <div className="lg:col-span-5 flex flex-wrap items-center gap-6">
          <div className="flex items-start gap-3">
            <CalendarClock
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                isOverdue
                  ? 'text-rose-600'
                  : daysLeft <= 30
                    ? 'text-amber-600'
                    : 'text-indigo-600'
              }`}
              aria-hidden="true"
            />
            <div>
              <div className="text-xs text-slate-500">
                นับถอยหลังวันตัดรอบ{round === 'round1' ? ' 1' : ' 2'} ({cutoffDateLabel})
              </div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span
                  className={`font-display text-2xl font-bold tabular-nums ${
                    isOverdue
                      ? 'text-rose-700'
                      : daysLeft <= 30
                        ? 'text-amber-700'
                        : 'text-slate-900'
                  }`}
                >
                  {isOverdue
                    ? `เลยกำหนด ${Math.abs(daysLeft)} วัน`
                    : `${daysLeft.toLocaleString()} วัน`}
                </span>
                {!isOverdue && (
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    (≈ {weeksLeft} สัปดาห์)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="h-8 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

          <div className="flex items-start gap-3">
            <Target className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <div>
              <div className="text-xs text-slate-500">
                ต้องเก็บเพิ่มเฉลี่ย/สัปดาห์ ({scopeLabel})
              </div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="font-display text-2xl font-bold text-indigo-700 tabular-nums">
                  {gapAnalysis.totalPerWeek.toLocaleString()}
                </span>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  ราย/สัปดาห์ (ค้าง {gapAnalysis.totalRemaining.toLocaleString()} ราย)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Top 3 Urgent KPIs Weekly Quota */}
        <div className="lg:col-span-7 lg:border-l lg:border-slate-200 lg:pl-5">
          {gapAnalysis.topUrgent.length === 0 ? (
            <div className="text-xs font-medium text-emerald-700">
              ทุกตัวชี้วัดในขอบเขต {scopeLabel} บรรลุเป้าหมาย{round === 'round1' ? 'รอบ 1' : 'รอบ 2'} เรียบร้อยแล้ว
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-500">
                เป้าหมายที่ต้องเร่งทำเพิ่มต่อสัปดาห์ (สูงสุด 3 ตัวชี้วัดแรก)
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {gapAnalysis.topUrgent.map(({ kpi, remaining, perWeek }) => (
                  <button
                    key={kpi.id}
                    type="button"
                    onClick={() => onSelectKpi?.(kpi)}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-left hover:border-indigo-300 hover:bg-indigo-50/40 transition-colors"
                  >
                    <div className="truncate text-xs font-medium text-slate-900">
                      {kpi.shortTitle}
                    </div>
                    <div className="mt-0.5 font-mono text-xs tabular-nums">
                      <span className="font-bold text-indigo-700">
                        +{perWeek.toLocaleString()}
                      </span>{' '}
                      <span className="text-[11px] text-slate-500">
                        /สัปดาห์ · ขาด {remaining.toLocaleString()}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
