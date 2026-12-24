import { MessageSquareText, Printer } from 'lucide-react';
import { DONPHUT_FACILITIES, getNumeric43Info } from '../data/donphutData';
import {
  DentalKpiComputed,
  EvaluationRound,
  FacilityGapRanking,
  File43PersonErrorRecord,
  FiscalYear,
  PpfsActivityItem,
} from '../types/dental';

interface ExecutiveSummaryViewProps {
  fiscalYear: FiscalYear;
  round: EvaluationRound;
  scopeLabel: string;
  dateStr: string;
  kpis: DentalKpiComputed[];
  rankings: FacilityGapRanking[];
  ppfs: PpfsActivityItem[];
  selectedFacility?: string;
  personErrorRecords?: File43PersonErrorRecord[];
  resolvedPersonErrorIds?: string[];
  onOpenLineSummary?: () => void;
}

export function ExecutiveSummaryView({
  fiscalYear,
  round,
  scopeLabel,
  dateStr,
  kpis,
  rankings,
  ppfs,
  selectedFacility = 'cup-all',
  personErrorRecords = [],
  resolvedPersonErrorIds = [],
  onOpenLineSummary,
}: ExecutiveSummaryViewProps) {
  const passedCount = kpis.filter((k) => k.status === 'passed').length;
  const avgDistrictPct =
    kpis.length > 0
      ? kpis.reduce((s, k) => s + k.percentage, 0) / kpis.length
      : 0;
  const totalMissing43 = kpis.reduce(
    (s, k) => s + Math.max(0, k.missingInHdc),
    0,
  );
  const ppfsEstimateBaht = ppfs.reduce((sum, act) => {
    const claimed = Object.values(act.facilityCounts).reduce(
      (s, c) => s + c.claimed,
      0,
    );
    return sum + claimed * act.unitPriceBaht;
  }, 0);

  const worstUnits = rankings.slice(0, 2);
  const criticalKpis = [...kpis]
    .filter((k) => k.status !== 'passed')
    .sort((a, b) => (b.targetPct - b.percentage) - (a.targetPct - a.percentage))
    .slice(0, 3);

  const facilityNameMap = new Map(DONPHUT_FACILITIES.map((f) => [f.id, f.shortName]));
  const scopedErrors =
    selectedFacility === 'cup-all'
      ? personErrorRecords
      : personErrorRecords.filter((e) => e.facilityId === selectedFacility);
  const pendingErrors = scopedErrors.filter(
    (e) => !resolvedPersonErrorIds.includes(e.id),
  );
  const resolvedErrorCount = scopedErrors.length - pendingErrors.length;
  const totalErrorLossBaht = pendingErrors.reduce(
    (sum, e) => sum + e.estimatedLossBaht,
    0,
  );

  const errorCodeGroups = (() => {
    const map = new Map<
      string,
      {
        errorCode: string;
        numericCode: string;
        rangeGroup: string;
        shortLabel: string;
        files: Set<string>;
        count: number;
        estimatedLossBaht: number;
        unitCounts: Map<string, number>;
      }
    >();

    for (const err of pendingErrors) {
      const info = getNumeric43Info(err.errorCode, err.numericCode);
      const existing = map.get(err.errorCode);
      const unitLabel = facilityNameMap.get(err.facilityId) ?? err.facilityId;
      if (existing) {
        existing.count += 1;
        existing.estimatedLossBaht += err.estimatedLossBaht;
        existing.files.add(err.affectedFile);
        existing.unitCounts.set(
          unitLabel,
          (existing.unitCounts.get(unitLabel) ?? 0) + 1,
        );
      } else {
        const unitCounts = new Map<string, number>();
        unitCounts.set(unitLabel, 1);
        map.set(err.errorCode, {
          errorCode: err.errorCode,
          numericCode: info.numericCode,
          rangeGroup: info.rangeGroup,
          shortLabel: info.shortLabel,
          files: new Set([err.affectedFile]),
          count: 1,
          estimatedLossBaht: err.estimatedLossBaht,
          unitCounts,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.numericCode.localeCompare(b.numericCode);
    });
  })();

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            ตัวอย่างหน้าสรุปผู้บริหารขนาดกระดาษ A4 (สำหรับเข้าประชุม คปสอ.ดอนพุด)
          </h2>
          <p className="text-xs text-slate-500">
            กดปุ่มพิมพ์หรือบันทึกเป็น PDF เพื่อส่งออกเอกสารสรุป 1–2 หน้ากระดาษ A4 พร้อมกราฟและตารางเทียบ รพ.สต.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenLineSummary && (
            <button
              type="button"
              onClick={onOpenLineSummary}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              คัดลอกสรุปส่ง LINE
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
          >
            <Printer className="h-3.5 w-3.5" />
            พิมพ์ / บันทึก PDF (A4)
          </button>
        </div>
      </div>

      {/* A4 Executive Sheet */}
      <article className="mx-auto max-w-[210mm] rounded-xl border border-slate-200 bg-white p-6 sm:p-8 print:max-w-none print:rounded-none print:border-none print:p-0 space-y-6">
        {/* Header */}
        <header className="border-b-2 border-indigo-900 pb-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-indigo-700">
              เครือข่ายบริการสุขภาพอำเภอดอนพุด (คปสอ.ดอนพุด) · จังหวัดสระบุรี
            </div>
            <h1 className="mt-1 text-xl font-bold text-slate-900">
              รายงานสรุปสถานการณ์ตัวชี้วัดงานทันตสาธารณสุข (Executive Brief)
            </h1>
            <div className="mt-1 text-xs text-slate-600">
              ปีงบประมาณ {fiscalYear} · เกณฑ์{round === 'round1' ? 'เป้ารอบ 1 (มีนาคม)' : 'เป้ารอบ 2 (มิถุนายน)'} · ขอบเขต: {scopeLabel}
            </div>
          </div>
          <div className="text-right text-xs text-slate-500">
            <div>วันที่ออกรายงาน</div>
            <div className="font-semibold text-slate-800">{dateStr}</div>
          </div>
        </header>

        {/* 4 Executive Summary Metrics */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-medium text-slate-500">ตัวชี้วัดผ่านเกณฑ์</div>
            <div className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums">
              {passedCount} / {kpis.length}
            </div>
            <div className="text-[11px] text-slate-500">ตัวชี้วัดหลักกระทรวง</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-medium text-slate-500">ค่าเฉลี่ยผลงานอำเภอ</div>
            <div className="mt-1 font-display text-xl font-bold text-indigo-700 tabular-nums">
              {avgDistrictPct.toFixed(1)}%
            </div>
            <div className="text-[11px] text-slate-500">เฉลี่ยทุกตัวชี้วัด</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-medium text-slate-500">ตกหล่น HOSxP − HDC</div>
            <div className="mt-1 font-display text-xl font-bold text-rose-700 tabular-nums">
              {totalMissing43.toLocaleString()} ราย
            </div>
            <div className="text-[11px] text-slate-500">รอส่งออก 43 แฟ้ม</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-[11px] font-medium text-slate-500">ประมาณการเบิก PPFS</div>
            <div className="mt-1 font-display text-xl font-bold text-emerald-700 tabular-nums">
              {ppfsEstimateBaht.toLocaleString()} ฿
            </div>
            <div className="text-[11px] text-slate-500">กองทุนส่งเสริมป้องกัน</div>
          </div>
        </section>

        {/* กราฟเปรียบเทียบผลงานเฉลี่ยราย รพ./รพ.สต. เทียบค่าเฉลี่ยอำเภอ */}
        <section className="print-break-inside-avoid rounded-lg border border-slate-200 p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              กราฟเปรียบเทียบผลงานเฉลี่ยรายหน่วยบริการ เทียบค่าเฉลี่ย คปสอ.ดอนพุด ({avgDistrictPct.toFixed(1)}%)
            </h2>
          </div>
          <div className="space-y-2.5">
            {rankings.map((unit) => {
              const barPct = Math.min(Math.max(unit.avgAchievementPct, 0), 100);
              const isBelow = unit.diffFromDistrictPct < 0;
              return (
                <div key={unit.facilityId} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <div className="col-span-4 sm:col-span-3 font-medium text-slate-800 truncate">
                    #{unit.rank} {unit.shortName}
                  </div>
                  <div className="col-span-6 sm:col-span-7 relative h-4 rounded bg-slate-100">
                    <div
                      className={`h-full rounded ${
                        isBelow ? 'bg-amber-500' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-slate-900"
                      style={{ left: `${Math.min(Math.max(avgDistrictPct, 5), 95)}%` }}
                      title={`ค่าเฉลี่ยอำเภอ ${avgDistrictPct.toFixed(1)}%`}
                    />
                  </div>
                  <div className="col-span-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {unit.avgAchievementPct.toFixed(1)}%
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ตารางเทียบ รพ.ดอนพุด และ รพ.สต. */}
        <section className="print-break-inside-avoid">
          <h2 className="mb-2 text-sm font-semibold text-slate-900">
            ตารางสรุปตัวชี้วัดแยกตามหน่วยบริการ (ร้อยละผลงาน HDC)
          </h2>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100 font-semibold text-slate-700">
                  <th className="px-2.5 py-2">ตัวชี้วัด</th>
                  <th className="px-2 py-2 text-right">เป้า</th>
                  {kpis[0]?.facilityBreakdown.map((u) => (
                    <th key={u.facilityId} className="px-2 py-2 text-right">
                      {u.shortName}
                    </th>
                  ))}
                  <th className="px-2.5 py-2 text-right">คปสอ.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kpis.map((k) => (
                  <tr key={k.id}>
                    <td className="px-2.5 py-1.5 font-medium text-slate-900">{k.shortTitle}</td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums text-slate-500">
                      {k.targetPct}%
                    </td>
                    {k.facilityBreakdown.map((u) => (
                      <td
                        key={u.facilityId}
                        className={`px-2 py-1.5 text-right font-mono tabular-nums font-semibold ${
                          u.status === 'passed'
                            ? 'text-emerald-700'
                            : u.status === 'warning' || u.status === 'incomplete'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                        }`}
                      >
                        {u.percentage.toFixed(1)}%
                      </td>
                    ))}
                    <td className="px-2.5 py-1.5 text-right font-mono tabular-nums font-bold text-slate-900">
                      {k.percentage.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* สรุป Error Code 01-50 แฟ้ม 43 ทันตกรรม */}
        <section className="print-break-inside-avoid space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              สรุปข้อผิดพลาด Error Code 01–50 แฟ้ม 43 ทันตกรรม (DENTAL &amp; SERVICE)
            </h2>
            <div className="text-[11px] font-mono text-slate-600 tabular-nums">
              ค้างแก้ไข{' '}
              <strong className="text-rose-700">
                {pendingErrors.length.toLocaleString()}
              </strong>{' '}
              รายการ · แก้แล้ว {resolvedErrorCount.toLocaleString()} รายการ · กระทบเบิก PPFS ราว{' '}
              <strong className="text-slate-900">
                {totalErrorLossBaht.toLocaleString()} ฿
              </strong>
            </div>
          </div>

          {errorCodeGroups.length === 0 ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-800">
              ไม่พบรายการข้อผิดพลาด Error Code 01–50 ค้างแก้ไขในขอบเขต {scopeLabel}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100 font-semibold text-slate-700">
                    <th className="px-2.5 py-2">รหัส (01–50)</th>
                    <th className="px-2 py-2">กลุ่มรหัส / แฟ้ม</th>
                    <th className="px-2 py-2">หน่วยบริการที่พบ</th>
                    <th className="px-2 py-2 text-right">ค้างแก้ (ราย)</th>
                    <th className="px-2.5 py-2 text-right">ประมาณการกระทบ (฿)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {errorCodeGroups.map((group) => {
                    const unitSummary = Array.from(group.unitCounts.entries())
                      .sort((a, b) => b[1] - a[1])
                      .map(([name, cnt]) => `${name} (${cnt})`)
                      .join(', ');
                    return (
                      <tr key={group.errorCode}>
                        <td className="px-2.5 py-1.5 font-medium text-slate-900">
                          <span className="font-mono font-bold text-slate-800 tabular-nums">
                            {group.numericCode}
                          </span>{' '}
                          <span className="text-slate-600">
                            · {group.shortLabel.replace(/^\d+\s*·\s*/, '')}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-slate-600 whitespace-nowrap">
                          กลุ่ม {group.rangeGroup} ({Array.from(group.files).join(', ')})
                        </td>
                        <td className="px-2 py-1.5 text-slate-700">{unitSummary}</td>
                        <td className="px-2 py-1.5 text-right font-mono font-semibold text-rose-700 tabular-nums">
                          {group.count.toLocaleString()}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {group.estimatedLossBaht.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ข้อเสนอแนะเชิงบริหารสำหรับที่ประชุม คปสอ. */}
        <section className="print-break-inside-avoid rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
          <h2 className="text-sm font-semibold text-slate-900">
            ประเด็นเร่งรัดและข้อเสนอแนะสำหรับที่ประชุม คปสอ.ดอนพุด
          </h2>
          <ul className="list-disc pl-5 text-xs leading-relaxed text-slate-700 space-y-1">
            {criticalKpis.length > 0 ? (
              <li>
                <strong>ตัวชี้วัดที่ต้องเร่งรัดสูงสุด:</strong>{' '}
                {criticalKpis
                  .map((k) => `${k.title} (${k.percentage.toFixed(1)}% / เป้า ${k.targetPct}%)`)
                  .join(', ')}
              </li>
            ) : (
              <li>ตัวชี้วัดหลักทุกตัวผ่านเกณฑ์เป้าหมายรอบนี้แล้ว</li>
            )}
            {worstUnits.length > 0 && (
              <li>
                <strong>หน่วยบริการที่ต้องสนับสนุนเชิงรุก:</strong>{' '}
                {worstUnits
                  .map(
                    (u) =>
                      `${u.shortName} (เฉลี่ย ${u.avgAchievementPct.toFixed(1)}%, ขาดเป้าสะสม ${u.totalMissingHeadcount.toLocaleString()} ราย)`,
                  )
                  .join(' และ ')}
              </li>
            )}
            {totalMissing43 > 0 && (
              <li>
                <strong>การติดตามข้อมูล 43 แฟ้ม:</strong> พบผลงานใน HOSxP สูงกว่า HDC จำนวน{' '}
                {totalMissing43.toLocaleString()} รายการ ควรประสานงาน IT/เวชระเบียนส่งออกซ้ำก่อนวันตัดรอบประเมิน
              </li>
            )}
            {pendingErrors.length > 0 && (
              <li>
                <strong>การแก้ไข Error Code 01–50:</strong> มีรายการค้างแก้ไข{' '}
                {pendingErrors.length.toLocaleString()} รายการ (ประมาณการผลกระทบเบิกจ่าย PPFS{' '}
                {totalErrorLossBaht.toLocaleString()} บาท) ควรมอบหมายผู้รับผิดชอบตรวจแก้ใน HOSxP/JHCIS ตามแนวทางรายบุคคล
              </li>
            )}
          </ul>
        </section>

        {/* ช่องลงนามผู้บริหารสำหรับการประชุม คปสอ. */}
        <section className="print-break-inside-avoid pt-4">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 print:grid-cols-3 text-center text-[11px] text-slate-700">
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-900">ผู้จัดทำรายงาน</div>
              <div className="pt-8">ลงชื่อ..................................................</div>
              <div>(.......................................................)</div>
              <div className="text-slate-600">ทันตแพทย์ / ผู้รับผิดชอบงานทันตสาธารณสุข</div>
              <div className="text-slate-500">วันที่ ........../........../..........</div>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-slate-900">ผู้ตรวจสอบ</div>
              <div className="pt-8">ลงชื่อ..................................................</div>
              <div>(.......................................................)</div>
              <div className="text-slate-600">หัวหน้ากลุ่มงานทันตสาธารณสุข รพ.ดอนพุด</div>
              <div className="text-slate-500">วันที่ ........../........../..........</div>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-slate-900">ผู้รับรอง / ประธานที่ประชุม</div>
              <div className="pt-8">ลงชื่อ..................................................</div>
              <div>(.......................................................)</div>
              <div className="text-slate-600">ประธาน คปสอ.ดอนพุด / สาธารณสุขอำเภอดอนพุด</div>
              <div className="text-slate-500">วันที่ ........../........../..........</div>
            </div>
          </div>
        </section>

        <footer className="border-t border-slate-200 pt-3 flex items-center justify-between text-[11px] text-slate-500">
          <span>จัดทำโดย กลุ่มงานทันตสาธารณสุข คปสอ.ดอนพุด จ.สระบุรี</span>
          <span>แหล่งข้อมูล: MOPH HDC Open Data & HOSxP</span>
        </footer>
      </article>
    </div>
  );
}
