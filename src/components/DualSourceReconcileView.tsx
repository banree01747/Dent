import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { ChangeEvent, useState } from 'react';
import * as XLSX from 'xlsx';
import { DONPHUT_FACILITIES } from '../data/donphutData';
import {
  DentalKpiComputed,
  File43AuditItem,
  File43PersonErrorRecord,
  FiscalYear,
  KpiFacilityMetric,
} from '../types/dental';
import { downloadHosxpImportTemplateExcel } from '../utils/exportReport';
import { File43AuditPanel } from './File43AuditPanel';

interface DualSourceReconcileViewProps {
  kpis: DentalKpiComputed[];
  fiscalYear: FiscalYear;
  hospcodes: Record<string, string>;
  selectedFacility: string;
  auditItems: File43AuditItem[];
  resolvedAuditIds: string[];
  onToggleAuditResolved: (id: string) => void;
  onImportHosxpSummary: (
    parsed: Record<string, KpiFacilityMetric[]>,
  ) => void;
  onClearHosxpOverrides: () => void;
  hasHosxpOverrides: boolean;
  isUploadedAuditSource?: boolean;
  onUploadAuditItems?: (
    items: File43AuditItem[],
    personErrors?: File43PersonErrorRecord[],
  ) => void;
  onClearUploadedAudit?: () => void;
}

export function DualSourceReconcileView({
  kpis,
  fiscalYear,
  hospcodes,
  selectedFacility,
  auditItems,
  resolvedAuditIds,
  onToggleAuditResolved,
  onImportHosxpSummary,
  onClearHosxpOverrides,
  hasHosxpOverrides,
  isUploadedAuditSource,
  onUploadAuditItems,
  onClearUploadedAudit,
}: DualSourceReconcileViewProps) {
  const [onlyDiscrepancies, setOnlyDiscrepancies] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const totalHosxp = kpis.reduce((s, k) => s + k.hosxpNumerator, 0);
  const totalHdc = kpis.reduce((s, k) => s + k.hdcNumerator, 0);
  const totalMissing = kpis.reduce((s, k) => s + Math.max(0, k.missingInHdc), 0);
  const syncRate = totalHosxp > 0 ? (totalHdc / totalHosxp) * 100 : 100;

  // แปลงรายการแยกตามหน่วยบริการ x ตัวชี้วัด เพื่อดูจุดตกหล่น 43 แฟ้ม
  const reconcileRows = kpis.flatMap((kpi) =>
    kpi.facilityBreakdown
      .map((unit) => ({
        kpiId: kpi.id,
        kpiTitle: kpi.title,
        tableName: kpi.defaultTableName,
        ...unit,
      }))
      .filter((row) => (onlyDiscrepancies ? row.missingInHdc > 0 : true)),
  );

  const handleExportMissing43 = () => {
    const wb = XLSX.utils.book_new();
    const rows = reconcileRows
      .filter((r) => r.missingInHdc !== 0)
      .map((r, i) => ({
        ลำดับ: i + 1,
        รหัสหน่วยบริการ: r.hospcode,
        หน่วยบริการ: r.facilityName,
        ตัวชี้วัด: r.kpiTitle,
        ตาราง_HDC: r.tableName,
        'จำนวนใน HOSxP': r.hosxpNumerator,
        'จำนวนใน HDC': r.hdcNumerator,
        'ตกหล่นยังไม่เข้า HDC': r.missingInHdc,
        ข้อแนะนำ:
          r.missingInHdc > 0
            ? 'ตรวจสอบส่งออก 43 แฟ้ม (SERVICE / PROCEDURE_OPD / DENTAL)'
            : 'HDC สูงกว่า HOSxP ตรวจสอบการส่งซ้ำหรือฐานข้อมูล',
      }));
    const ws = XLSX.utils.json_to_sheet(
      rows.length > 0 ? rows : [{ สถานะ: 'ข้อมูล HOSxP และ HDC ตรงกันทุกรายการ' }],
    );
    XLSX.utils.book_append_sheet(wb, ws, 'ตกหล่น_43แฟ้ม');
    XLSX.writeFile(
      wb,
      `เทียบสองฐาน_HOSxP_HDC_คปสอ_ดอนพุด_ปีงบ${fiscalYear}.xlsx`,
    );
  };

  const handleHosxpFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      const reverseHosp = new Map<string, string>();
      for (const unit of DONPHUT_FACILITIES) {
        reverseHosp.set(unit.hospcode, unit.id);
        reverseHosp.set(unit.id, unit.id);
        if (hospcodes[unit.id]) reverseHosp.set(hospcodes[unit.id], unit.id);
      }

      const grouped: Record<string, KpiFacilityMetric[]> = {};
      let matchedCount = 0;

      for (const row of rows) {
        const kpiId = String(row.kpiId ?? row['รหัสตัวชี้วัด'] ?? '').trim();
        const hosp = String(row.hospcode ?? row['รหัสหน่วยบริการ'] ?? '').trim();
        const unitId = reverseHosp.get(hosp);
        const num = Number(row.numerator ?? row['ผลงาน_HOSxP'] ?? row['ผลงาน'] ?? 0);
        const den = Number(row.denominator ?? row['เป้าหมาย'] ?? 0);

        if (!kpiId || !unitId || !Number.isFinite(num)) continue;
        if (!grouped[kpiId]) grouped[kpiId] = [];
        grouped[kpiId].push({
          facilityId: unitId,
          numerator: num,
          denominator: Number.isFinite(den) && den > 0 ? den : 100,
        });
        matchedCount += 1;
      }

      if (matchedCount === 0) {
        setImportNotice(
          'ไม่พบคอลัมน์ kpiId / hospcode / numerator ในไฟล์ กรุณาดาวน์โหลดเทมเพลตตัวอย่างด้านขวา',
        );
        return;
      }

      onImportHosxpSummary(grouped);
      setImportNotice(`นำเข้าข้อมูล HOSxP สำเร็จ (${matchedCount} แถว) — คำนวณส่วนต่างเทียบ HDC แล้ว`);
    } catch {
      setImportNotice('ไม่สามารถอ่านไฟล์ HOSxP ได้ กรุณาใช้ไฟล์ .xlsx หรือ .csv');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {/* สรุปส่วนต่างสองฐาน */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">
            บันทึกใน HOSxP / JHCIS (สะสมทุกตัวชี้วัด)
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {totalHosxp.toLocaleString()} รายการ
          </div>
          <div className="mt-1 text-xs text-slate-500">
            ข้อมูลบริการระดับหน่วยบริการก่อนส่งออก
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">
            ประมวลผลเข้า HDC แล้ว
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-indigo-700 tabular-nums">
            {totalHdc.toLocaleString()} รายการ
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            อัตราเข้าถึงฐาน HDC {syncRate.toFixed(1)}%
          </div>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
          <div className="text-xs font-medium text-rose-700">
            ส่วนต่างตกหล่นยังไม่เข้า HDC (HOSxP − HDC)
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-rose-700 tabular-nums">
            {totalMissing.toLocaleString()} รายการ
          </div>
          <div className="mt-1 text-xs text-rose-700">
            ควรตรวจการส่งออก 43 แฟ้มและเลข 13 หลัก
          </div>
        </div>
      </div>

      {/* ตารางเทียบสองฐานรายตัวชี้วัด (ภาพรวม) */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              เทียบข้อมูลสองฐาน HOSxP กับ HDC รายตัวชี้วัด (ปีงบ {fiscalYear})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              เปรียบเทียบผลงานในโปรแกรมหน่วยบริการ (HOSxP/JHCIS) เทียบกับยอดประมวลผลจริงบน MOPH HDC
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadHosxpImportTemplateExcel(hospcodes)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              เทมเพลต HOSxP
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap">
              <Upload className="h-3.5 w-3.5" />
              นำเข้ายอด HOSxP (.xlsx/.csv)
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleHosxpFileUpload}
                className="sr-only"
              />
            </label>
            {hasHosxpOverrides && (
              <button
                type="button"
                onClick={onClearHosxpOverrides}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                คืนค่ายอด HOSxP เริ่มต้น
              </button>
            )}
            <button
              type="button"
              onClick={handleExportMissing43}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              ส่งออกแฟ้มตกหล่น Excel
            </button>
          </div>
        </div>

        {importNotice && (
          <div className="border-b border-indigo-200 bg-indigo-50 px-5 py-2 text-xs text-indigo-900">
            {importNotice}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">ตัวชี้วัด</th>
                <th className="px-3 py-3 text-right">HOSxP</th>
                <th className="px-3 py-3 text-right">HDC</th>
                <th className="px-3 py-3 text-right">ตกหล่น (HOSxP−HDC)</th>
                <th className="px-3 py-3 text-right">ร้อยละ HOSxP</th>
                <th className="px-3 py-3 text-right">ร้อยละ HDC</th>
                <th className="px-4 py-3">สถานะการส่งออก 43 แฟ้ม</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {kpis.map((k) => {
                const missing = k.missingInHdc;
                return (
                  <tr key={k.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">{k.title}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {k.hosxpNumerator.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-indigo-700 font-semibold">
                      {k.hdcNumerator.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          missing > 0
                            ? 'font-bold text-rose-700'
                            : 'font-semibold text-emerald-700'
                        }
                      >
                        {missing > 0 ? `+${missing.toLocaleString()}` : missing}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-slate-600">
                      {k.hosxpPercentage.toFixed(1)}%
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-slate-900 font-semibold">
                      {k.hdcPercentage.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      {missing > 0 ? (
                        <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          ตกหล่น {missing} ราย ยังไม่เข้า HDC
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          ข้อมูลตรงกัน
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* รายละเอียดจุดตกหล่นแยกตาม รพ.ดอนพุด และ รพ.สต. */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            เจาะลึกรายการตกหล่นแยกตามหน่วยบริการ (รพ.ดอนพุด และ รพ.สต.)
          </h3>
          <button
            type="button"
            onClick={() => setOnlyDiscrepancies((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              onlyDiscrepancies
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {onlyDiscrepancies ? 'แสดงเฉพาะหน่วยที่ตกหล่น' : 'แสดงทุกหน่วยบริการ'}
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">หน่วยบริการ</th>
                <th className="px-3 py-2.5">ตัวชี้วัด</th>
                <th className="px-3 py-2.5 text-right">HOSxP</th>
                <th className="px-3 py-2.5 text-right">HDC</th>
                <th className="px-4 py-2.5 text-right">ส่วนต่างตกหล่น</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reconcileRows.map((r) => (
                <tr key={`${r.kpiId}-${r.facilityId}`} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                    {r.shortName}{' '}
                    <span className="font-mono text-slate-400">({r.hospcode})</span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">{r.kpiTitle}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {r.hosxpNumerator.toLocaleString()}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-indigo-700">
                    {r.hdcNumerator.toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">
                    <span className={r.missingInHdc > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                      {r.missingInHdc > 0 ? `+${r.missingInHdc}` : r.missingInHdc}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <File43AuditPanel
        items={auditItems}
        resolvedIds={resolvedAuditIds}
        selectedFacility={selectedFacility}
        onToggleResolved={onToggleAuditResolved}
        hospcodes={hospcodes}
        isUploadedSource={isUploadedAuditSource}
        onUploadAuditItems={onUploadAuditItems}
        onClearUploadedAudit={onClearUploadedAudit}
      />
    </div>
  );
}
