import { useState } from 'react';
import { FiscalYear, MonthlyServicePoint } from '../types/dental';

interface MonthlyChartProps {
  data: MonthlyServicePoint[];
  fiscalYear: FiscalYear;
  scopeLabel: string;
}

type ChartViewMode = 'yoy' | 'pp_tx';

export function MonthlyChart({ data, fiscalYear, scopeLabel }: MonthlyChartProps) {
  const [chartView, setChartView] = useState<ChartViewMode>('yoy');

  const prevYear = String(Number(fiscalYear) - 1);
  const maxVal = Math.max(
    ...data.flatMap((d) =>
      chartView === 'yoy'
        ? [d.currentYearCount, d.prevYearCount]
        : [d.preventionCount + d.treatmentCount],
    ),
    100,
  );
  // ปัดขึ้นเป็นหลัก 100 หรือ 500 ที่สวยงาม
  const step = maxVal > 1500 ? 500 : 200;
  const chartCeiling = Math.ceil(maxVal / step) * step;
  const ticks = [0, 1, 2, 3, 4].map((i) => Math.round((chartCeiling / 4) * i));

  const totalCurrent = data.reduce((s, d) => s + d.currentYearCount, 0);
  const totalPrev = data.reduce((s, d) => s + d.prevYearCount, 0);
  const totalPrevention = data.reduce((s, d) => s + d.preventionCount, 0);
  const totalTreatment = data.reduce((s, d) => s + d.treatmentCount, 0);
  const totalSplit = totalPrevention + totalTreatment;
  const ppPct = totalSplit > 0 ? ((totalPrevention / totalSplit) * 100).toFixed(1) : '0.0';
  const txPct = totalSplit > 0 ? ((totalTreatment / totalSplit) * 100).toFixed(1) : '0.0';

  return (
    <section className="print-break-inside-avoid rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            จำนวนครั้งบริการทันตกรรมรายเดือน · HDC ({scopeLabel})
          </h2>
          {chartView === 'yoy' ? (
            <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              รวมปีงบ {fiscalYear}: {totalCurrent.toLocaleString()} ครั้ง · ปีงบ {prevYear}:{' '}
              {totalPrev.toLocaleString()} ครั้ง
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              ส่งเสริมป้องกัน {totalPrevention.toLocaleString()} ครั้ง ({ppPct}%) · รักษา{' '}
              {totalTreatment.toLocaleString()} ครั้ง ({txPct}%)
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="no-print flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setChartView('yoy')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                chartView === 'yoy'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              เทียบปีงบประมาณ
            </button>
            <button
              type="button"
              onClick={() => setChartView('pp_tx')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                chartView === 'pp_tx'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ส่งเสริมป้องกัน vs รักษา
            </button>
          </div>

          {chartView === 'yoy' ? (
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-indigo-600" aria-hidden="true" />
                ปีงบ {fiscalYear}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-indigo-200" aria-hidden="true" />
                ปีงบ {prevYear}
              </span>
              {fiscalYear === '2570' && (
                <span className="text-slate-400">· ธ.ค. ยังไม่ครบเดือน</span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-teal-600" aria-hidden="true" />
                ส่งเสริมป้องกัน ({ppPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500" aria-hidden="true" />
                รักษา ({txPct}%)
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 flex gap-3">
        {/* Y-Axis */}
        <div className="flex h-52 flex-col-reverse justify-between text-right font-mono text-xs text-slate-400 tabular-nums pr-1">
          {ticks.map((t) => (
            <span key={t}>{t.toLocaleString()}</span>
          ))}
        </div>

        {/* Bars */}
        <div className="relative flex-1">
          {/* Gridlines */}
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
            {ticks.map((t) => (
              <div key={t} className="w-full border-b border-slate-100" />
            ))}
          </div>

          <div className="relative z-10 grid h-52 grid-cols-12 items-end gap-1.5 sm:gap-2.5 px-1">
            {data.map((point) => {
              if (chartView === 'pp_tx') {
                const ppHeight = (point.preventionCount / chartCeiling) * 100;
                const txHeight = (point.treatmentCount / chartCeiling) * 100;
                const sum = point.preventionCount + point.treatmentCount;
                return (
                  <div
                    key={point.month}
                    className="group relative flex h-full flex-col justify-end items-center"
                  >
                    <div
                      className="flex h-full w-full flex-col justify-end items-center"
                      title={`${point.month} ปีงบ ${fiscalYear}: รวม ${sum.toLocaleString()} ครั้ง (ส่งเสริมป้องกัน ${point.preventionCount.toLocaleString()} · รักษา ${point.treatmentCount.toLocaleString()})`}
                    >
                      {sum > 0 && (
                        <div className="flex h-full w-4 sm:w-6 flex-col-reverse">
                          <div
                            className={`w-full bg-teal-600 transition-opacity group-hover:opacity-85 ${
                              point.treatmentCount === 0 ? 'rounded-t-sm' : ''
                            }`}
                            style={{
                              height: `${Math.max(ppHeight, point.preventionCount > 0 ? 1 : 0)}%`,
                            }}
                          />
                          <div
                            className="w-full rounded-t-sm bg-indigo-500 transition-opacity group-hover:opacity-85"
                            style={{
                              height: `${Math.max(txHeight, point.treatmentCount > 0 ? 1 : 0)}%`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              const curPct = (point.currentYearCount / chartCeiling) * 100;
              const prevPct = (point.prevYearCount / chartCeiling) * 100;
              return (
                <div
                  key={point.month}
                  className="group relative flex h-full flex-col justify-end items-center"
                >
                  <div className="flex h-full w-full items-end justify-center gap-1">
                    <div
                      className="w-2.5 sm:w-3.5 rounded-t-sm bg-indigo-600 transition-opacity group-hover:opacity-85"
                      style={{
                        height: `${Math.max(curPct, point.currentYearCount > 0 ? 2 : 0)}%`,
                      }}
                      title={`${point.month} ปีงบ ${fiscalYear}: ${point.currentYearCount.toLocaleString()} ครั้ง`}
                    />
                    <div
                      className="w-2.5 sm:w-3.5 rounded-t-sm bg-indigo-200 transition-opacity group-hover:opacity-85"
                      style={{
                        height: `${Math.max(prevPct, point.prevYearCount > 0 ? 2 : 0)}%`,
                      }}
                      title={`${point.month} ปีงบ ${prevYear}: ${point.prevYearCount.toLocaleString()} ครั้ง`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* X-Axis Labels */}
          <div className="mt-2 grid grid-cols-12 gap-1.5 sm:gap-2.5 px-1 text-center text-xs text-slate-500">
            {data.map((point) => (
              <span key={point.month} className="truncate">
                {point.month}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

