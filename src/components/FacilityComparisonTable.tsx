import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { DentalKpiComputed } from '../types/dental';

interface FacilityComparisonTableProps {
  kpis: DentalKpiComputed[];
  onSelectUnit: (facilityId: string) => void;
}

export function FacilityComparisonTable({
  kpis,
  onSelectUnit,
}: FacilityComparisonTableProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="border-b border-slate-200 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-900">
          ตารางเปรียบเทียบผลงานรายหน่วยบริการ คปสอ.ดอนพุด
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          แสดงร้อยละผลงานแยกตาม รพ.ดอนพุด และ รพ.สต. ในเครือข่าย (คลิกชื่อหน่วยบริการเพื่อกรองดูเฉพาะแห่ง)
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-600">
              <th className="px-4 py-3 whitespace-nowrap">ตัวชี้วัด</th>
              <th className="px-3 py-3 text-right whitespace-nowrap">เกณฑ์</th>
              {kpis[0]?.facilityBreakdown.map((unit) => (
                <th key={unit.facilityId} className="px-3 py-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSelectUnit(unit.facilityId)}
                    className="text-indigo-700 hover:underline font-semibold"
                  >
                    {unit.shortName}
                  </button>
                  <div className="font-mono text-[11px] font-normal text-slate-400">
                    {unit.hospcode}
                  </div>
                </th>
              ))}
              <th className="px-4 py-3 text-right whitespace-nowrap">ภาพรวม คปสอ.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {kpis.map((kpi) => (
              <tr key={kpi.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap">
                  {kpi.title}
                </td>
                <td className="px-3 py-3 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                  {kpi.targetPct}%
                </td>
                {kpi.facilityBreakdown.map((unit) => {
                  const passed = unit.status === 'passed';
                  const warn = unit.status === 'warning' || unit.status === 'incomplete';
                  return (
                    <td
                      key={unit.facilityId}
                      className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap"
                    >
                      <div
                        className={`text-sm font-semibold ${
                          passed
                            ? 'text-emerald-700'
                            : warn
                              ? 'text-amber-700'
                              : 'text-rose-700'
                        }`}
                      >
                        {unit.percentage.toFixed(1)}%
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {unit.numerator}/{unit.denominator}
                      </div>
                    </td>
                  );
                })}
                <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      kpi.status === 'passed'
                        ? 'text-emerald-700'
                        : kpi.status === 'warning' || kpi.status === 'incomplete'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                    }`}
                  >
                    {kpi.status === 'passed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {kpi.percentage.toFixed(1)}%
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
