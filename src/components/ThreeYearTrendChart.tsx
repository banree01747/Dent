import { useMemo, useState } from 'react';
import { DENTAL_KPI_DEFINITIONS } from '../data/donphutData';
import {
  DashboardSettings,
  DataViewMode,
  EvaluationRound,
  FiscalYear,
  KpiFacilityMetric,
} from '../types/dental';
import { computeKpis } from '../utils/computeDashboard';
import { HdcCachedYearData } from '../utils/hdcStorage';

interface ThreeYearTrendChartProps {
  selectedFacility: string;
  scopeLabel: string;
  round: EvaluationRound;
  viewMode: DataViewMode;
  settings: DashboardSettings;
  hdcCache: Partial<Record<FiscalYear, HdcCachedYearData>>;
  hosxpOverrides?: Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>>;
}

const YEARS: FiscalYear[] = ['2568', '2569', '2570'];

export function ThreeYearTrendChart({
  selectedFacility,
  scopeLabel,
  round,
  viewMode,
  settings,
  hdcCache,
  hosxpOverrides,
}: ThreeYearTrendChartProps) {
  const [selectedKpiId, setSelectedKpiId] = useState<string>(
    DENTAL_KPI_DEFINITIONS[0].id,
  );

  const series = useMemo(() => {
    return YEARS.map((yr) => {
      const kpis = computeKpis({
        fiscalYear: yr,
        selectedFacility,
        round,
        viewMode,
        settings,
        hdcCache,
        hosxpOverrides,
      });
      const match = kpis.find((k) => k.id === selectedKpiId) ?? kpis[0];
      return {
        year: yr,
        percentage: match ? match.percentage : 0,
        numerator: match ? match.numerator : 0,
        denominator: match ? match.denominator : 0,
        targetPct: match ? match.targetPct : 50,
        title: match ? match.title : '',
        unitLabel: match ? match.unitLabel : '',
      };
    });
  }, [
    selectedFacility,
    round,
    viewMode,
    settings,
    hdcCache,
    hosxpOverrides,
    selectedKpiId,
  ]);

  const targetPct = series[0]?.targetPct ?? 50;
  const maxVal = 100;

  // SVG coordinate system: width 600, height 190
  const svgW = 600;
  const svgH = 190;
  const padL = 44;
  const padR = 36;
  const padT = 18;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const points = series.map((s, idx) => {
    const x = padL + (idx / (series.length - 1)) * plotW;
    const y = padT + ((maxVal - Math.min(s.percentage, 100)) / maxVal) * plotH;
    return { ...s, x, y };
  });

  const targetY = padT + ((maxVal - Math.min(targetPct, 100)) / maxVal) * plotH;
  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  const deltaPrevYear = points[2].percentage - points[1].percentage;

  return (
    <section className="print-break-inside-avoid rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            แนวโน้มผลงานตัวชี้วัดย้อนหลัง 3 ปีงบประมาณ ({scopeLabel})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
            ปีงบ 2568 → 2569 → 2570 · เทียบเกณฑ์มาตรฐานกระทรวง {targetPct}% · เทียบปี 2569:{' '}
            <span className={deltaPrevYear >= 0 ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
              {deltaPrevYear >= 0 ? '+' : ''}
              {deltaPrevYear.toFixed(1)}%
            </span>
          </p>
        </div>

        <select
          value={selectedKpiId}
          onChange={(e) => setSelectedKpiId(e.target.value)}
          aria-label="เลือกตัวชี้วัดสำหรับดูแนวโน้ม 3 ปี"
          className="no-print rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
        >
          {DENTAL_KPI_DEFINITIONS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.title}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-center">
        <div className="lg:col-span-8">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-48 overflow-visible"
            role="img"
            aria-label={`กราฟแนวโน้ม 3 ปีของ ${series[0]?.title}`}
          >
            {/* Horizontal grid lines */}
            {[0, 25, 50, 75, 100].map((tick) => {
              const y = padT + ((100 - tick) / 100) * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={y}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {/* Benchmark Target Dashed Line */}
            <line
              x1={padL}
              x2={svgW - padR}
              y1={targetY}
              y2={targetY}
              stroke="#d97706"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
            <text
              x={svgW - padR + 4}
              y={targetY + 3}
              className="fill-amber-700 text-[10px] font-mono font-semibold"
            >
              เป้า {targetPct}%
            </text>

            {/* Line Path */}
            <polyline
              fill="none"
              stroke="#4f46e5"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />

            {/* Data Nodes & Labels */}
            {points.map((p) => (
              <g key={p.year}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="5.5"
                  fill="#ffffff"
                  stroke="#4f46e5"
                  strokeWidth="3"
                />
                <text
                  x={p.x}
                  y={p.y - 11}
                  textAnchor="middle"
                  className="fill-slate-900 text-[11px] font-mono font-bold"
                >
                  {p.percentage.toFixed(1)}%
                </text>
                <text
                  x={p.x}
                  y={svgH - 6}
                  textAnchor="middle"
                  className="fill-slate-600 text-[11px] font-medium"
                >
                  ปีงบ {p.year}
                </text>
              </g>
            ))}
          </svg>
        </div>

        {/* 3-Year Tabular Summary */}
        <div className="lg:col-span-4 space-y-2">
          {points.map((p) => {
            const passed = p.percentage >= p.targetPct;
            return (
              <div
                key={p.year}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900">ปีงบ {p.year}</div>
                  <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {p.numerator.toLocaleString()} / {p.denominator.toLocaleString()}{' '}
                    {p.unitLabel}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div
                    className={`text-sm font-bold ${
                      passed ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {p.percentage.toFixed(1)}%
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {passed ? 'ผ่านเกณฑ์' : `ขาด ${(p.targetPct - p.percentage).toFixed(1)}%`}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
