import { Download, X } from 'lucide-react';
import { DONPHUT_FACILITIES } from '../data/donphutData';
import { DentalKpiComputed, TargetPersonRecord } from '../types/dental';
import { exportTargetListExcel } from '../utils/exportReport';

interface DrilldownModalProps {
  kpi: DentalKpiComputed | null;
  mode: 'all' | 'pending';
  targets: TargetPersonRecord[];
  onClose: () => void;
  onGoToTargets: () => void;
}

export function DrilldownModal({
  kpi,
  mode,
  targets,
  onClose,
  onGoToTargets,
}: DrilldownModalProps) {
  if (!kpi) return null;

  const matchingPeople = targets.filter((t) => {
    const kpiMatch = t.kpiId === kpi.id || (kpi.group === '0-5' && t.ageGroup === '0-5 ปี') || (kpi.group === '6-12' && t.ageGroup === '6-12 ปี') || (kpi.group === 'elderly' && t.ageGroup === 'ผู้สูงอายุ 60+');
    if (!kpiMatch) return false;
    return mode === 'pending' ? !t.received : true;
  });

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <div className="text-xs text-slate-500">
              {mode === 'pending' ? 'ติดตามกลุ่มเป้าหมายที่ยังไม่ได้รับบริการ' : 'รายละเอียดแยกรายหน่วยบริการ'} · ตาราง HDC{' '}
              <span className="font-mono">{kpi.defaultTableName}</span>
            </div>
            <h3 className="mt-0.5 text-lg font-semibold text-slate-900">
              {kpi.title} ({kpi.percentage.toFixed(1)}%)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* ตารางรายหน่วยบริการ */}
          <div>
            <h4 className="mb-2 text-xs font-semibold text-slate-600">
              ผลงานรายหน่วยบริการ คปสอ.ดอนพุด (เกณฑ์ {kpi.targetPct}%)
            </h4>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="px-3 py-2">รหัส</th>
                    <th className="px-3 py-2">หน่วยบริการ</th>
                    <th className="px-3 py-2 text-right">ผลงาน</th>
                    <th className="px-3 py-2 text-right">เป้าหมาย</th>
                    <th className="px-3 py-2 text-right">ค้างรับ</th>
                    <th className="px-3 py-2 text-right">ร้อยละ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {kpi.facilityBreakdown.map((u) => {
                    const remaining = Math.max(u.denominator - u.numerator, 0);
                    return (
                      <tr key={u.facilityId}>
                        <td className="px-3 py-2 text-slate-500">{u.hospcode}</td>
                        <td className="px-3 py-2 font-sans font-medium text-slate-800">
                          {u.facilityName}
                        </td>
                        <td className="px-3 py-2 text-right">{u.numerator.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right">{u.denominator.toLocaleString()}</td>
                        <td className="px-3 py-2 text-right text-rose-700 font-semibold">
                          {remaining.toLocaleString()}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-semibold ${
                            u.status === 'passed'
                              ? 'text-emerald-700'
                              : u.status === 'warning' || u.status === 'incomplete'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                          }`}
                        >
                          {u.percentage.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* ตัวอย่างรายชื่อกลุ่มเป้าหมาย */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-slate-600">
                รายชื่อกลุ่มเป้าหมายในเครื่อง ({matchingPeople.length} รายการ)
              </h4>
              <button
                type="button"
                onClick={onGoToTargets}
                className="text-xs font-medium text-indigo-700 hover:underline"
              >
                จัดการ / นำเข้า CSV ทั้งหมด →
              </button>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="px-3 py-2">ชื่อ–นามสกุล</th>
                    <th className="px-3 py-2">ที่อยู่</th>
                    <th className="px-3 py-2">หน่วยบริการ</th>
                    <th className="px-3 py-2">สถานะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matchingPeople.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-4 text-center text-slate-500">
                        ไม่มีรายชื่อตกค้างในชุดข้อมูลตัวอย่าง
                      </td>
                    </tr>
                  ) : (
                    matchingPeople.map((p) => {
                      const unit = DONPHUT_FACILITIES.find((f) => f.id === p.facilityId);
                      return (
                        <tr key={p.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {p.fullName}
                          </td>
                          <td className="px-3 py-2 text-slate-600">{p.village}</td>
                          <td className="px-3 py-2 text-slate-700">{unit?.shortName}</td>
                          <td className="px-3 py-2 font-semibold">
                            <span className={p.received ? 'text-emerald-700' : 'text-rose-700'}>
                              {p.received ? 'ได้รับแล้ว' : 'ยังไม่ได้รับบริการ'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={() =>
              exportTargetListExcel(matchingPeople, DONPHUT_FACILITIES, kpi.shortTitle)
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5" />
            ส่งออก Excel
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
