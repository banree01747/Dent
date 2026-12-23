import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RotateCcw,
  ShieldCheck,
  Upload,
  Wrench,
} from 'lucide-react';
import { ChangeEvent, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { DONPHUT_FACILITIES, getNumeric43Info } from '../data/donphutData';
import { File43AuditItem, File43PersonErrorRecord } from '../types/dental';
import {
  downloadHosxpQueryAuditTemplateExcel,
  exportAudit43ErrorsExcel,
} from '../utils/exportReport';

interface File43AuditPanelProps {
  items: File43AuditItem[];
  resolvedIds: string[];
  selectedFacility: string;
  onToggleResolved: (id: string) => void;
  hospcodes?: Record<string, string>;
  isUploadedSource?: boolean;
  onUploadAuditItems?: (
    items: File43AuditItem[],
    personErrors?: File43PersonErrorRecord[],
  ) => void;
  onClearUploadedAudit?: () => void;
}

interface ValidationRuleHit {
  errorCode: string;
  errorTitle: string;
  affectedFile: File43AuditItem['affectedFile'];
  procedureName: string;
  faultyField: string;
  currentValue: string;
  expectedValue: string;
  errorCause: string;
  fixInstruction: string;
  jhcisInstruction: string;
  unitLossBaht: number;
  severity: File43AuditItem['severity'];
}

function maskCidForDisplay(rawCid: string): string {
  const digits = rawCid.replace(/\D/g, '');
  if (digits.length === 13) {
    return `${digits.slice(0, 1)}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-xx-${digits.slice(12)}`;
  }
  return rawCid ? `${rawCid.slice(0, 6)}... (${digits.length} หลัก)` : 'ไม่ระบุ CID';
}

function getProcedureLabel(code: string): string {
  switch (code) {
    case '2377030':
      return 'เคลือบหลุมร่องฟัน (Pit & Fissure Sealant)';
    case '2330011':
      return 'ตรวจช่องปาก & ทาฟลูออไรด์วาร์นิช (0-5 ปี)';
    case '2330020':
      return 'บริการทันตกรรมหญิงตั้งครรภ์';
    case '2277310':
      return 'อุดฟันด้วยวัสดุสีเหมือนฟัน / Amalgam';
    case '2330030':
      return 'ใส่ฟันเทียมถอดได้ผู้สูงอายุ';
    default:
      return `หัตถการทันตกรรม (${code || 'ไม่ระบุรหัส'})`;
  }
}

export function File43AuditPanel({
  items,
  resolvedIds,
  selectedFacility,
  onToggleResolved,
  hospcodes = {},
  isUploadedSource = false,
  onUploadAuditItems,
  onClearUploadedAudit,
}: File43AuditPanelProps) {
  const [fileFilter, setFileFilter] = useState<string>('all');
  const [showPendingOnly, setShowPendingOnly] = useState(false);
  const [uploadStats, setUploadStats] = useState<{
    fileName: string;
    totalRows: number;
    passedRows: number;
    errorRows: number;
    errorTypes: number;
  } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const enriched = useMemo(() => {
    return items
      .filter((item) =>
        selectedFacility === 'cup-all'
          ? true
          : item.facilityId === selectedFacility,
      )
      .filter((item) =>
        fileFilter === 'all' ? true : item.affectedFile === fileFilter,
      )
      .map((item) => ({
        ...item,
        resolved: resolvedIds.includes(item.id),
      }))
      .filter((item) => (showPendingOnly ? !item.resolved : true));
  }, [items, resolvedIds, selectedFacility, fileFilter, showPendingOnly]);

  const pendingRecords = enriched
    .filter((i) => !i.resolved)
    .reduce((s, i) => s + i.recordCount, 0);
  const pendingLossBaht = enriched
    .filter((i) => !i.resolved)
    .reduce((s, i) => s + i.estimatedLossBaht, 0);

  const handleUploadQueryFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      if (rows.length === 0) {
        setUploadError('ไม่พบแถวข้อมูลในไฟล์ที่อัปโหลด กรุณาตรวจสอบชีตแรกของไฟล์');
        return;
      }

      const reverseHospMap = new Map<string, string>();
      for (const unit of DONPHUT_FACILITIES) {
        reverseHospMap.set(unit.hospcode, unit.id);
        reverseHospMap.set(unit.id, unit.id);
        if (hospcodes[unit.id]) {
          reverseHospMap.set(hospcodes[unit.id].trim(), unit.id);
        }
      }

      const grouped = new Map<string, File43AuditItem>();
      const personErrors: File43PersonErrorRecord[] = [];
      let errorRowsCount = 0;
      let passedRowsCount = 0;

      for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
        const rawRow = rows[rowIndex];
        const normalizedRow: Record<string, string> = {};
        for (const [k, v] of Object.entries(rawRow)) {
          normalizedRow[k.trim().toLowerCase()] = String(v ?? '').trim();
        }

        const rawHosp =
          normalizedRow.hospcode ||
          normalizedRow['รหัสหน่วยบริการ'] ||
          normalizedRow['รหัสหน่วย'] ||
          '10812';
        const facilityId = reverseHospMap.get(rawHosp) ?? '10812';

        const hn = normalizedRow.hn || normalizedRow['เลขhn'] || `ROW-${rowIndex + 1}`;
        const seq = normalizedRow.seq || normalizedRow['vn'] || `SEQ-${rowIndex + 1}`;
        const visitDate =
          normalizedRow.vstdate || normalizedRow.date_serv || normalizedRow['วันที่บริการ'] || '-';
        const patientName =
          normalizedRow.patient_name ||
          normalizedRow['ชื่อ_นามสกุล'] ||
          normalizedRow['ชื่อ-สกุล'] ||
          `ผู้รับบริการ HN ${hn}`;

        const procedcode =
          normalizedRow.procedcode ||
          normalizedRow.procedure_code ||
          normalizedRow['รหัสหัตถการ'] ||
          '';
        const teeth = normalizedRow.teeth || normalizedRow['ซี่ฟัน'] || '';
        const surface = normalizedRow.surface || normalizedRow['ด้านฟัน'] || '';
        const specialpp =
          normalizedRow.specialpp || normalizedRow.ppcode || '';
        const ancNo = normalizedRow.anc_no || normalizedRow.anc || '';
        const rawCidField = normalizedRow.cid || normalizedRow['เลขบัตร'] || '';
        const cid = rawCidField.replace(/\D/g, '');
        const instype =
          normalizedRow.instype || normalizedRow['สิทธิการรักษา'] || '';

        const hits: ValidationRuleHit[] = [];

        if (procedcode === '2377030' && (!teeth || !surface)) {
          hits.push({
            errorCode: 'C-DNT-04',
            errorTitle: 'ไม่ระบุซี่ฟัน (TEETH) / ด้านฟัน (SURFACE) ในแฟ้ม DENTAL',
            affectedFile: 'DENTAL',
            procedureName: getProcedureLabel(procedcode),
            faultyField: 'TEETH / SURFACE',
            currentValue: `TEETH=${teeth || 'ว่าง'}, SURFACE=${surface || 'ว่าง'}`,
            expectedValue: 'ระบุซี่ฟันถาวร (เช่น 36, 46) และด้านฟัน O',
            errorCause:
              'ส่งหัตถการเคลือบหลุมร่องฟัน (2377030) โดยไม่ระบุรหัสซี่ฟัน (teeth) หรือด้านฟัน (surface)',
            fixInstruction:
              'เปิดหน้าทันตกรรมใน HOSxP แล้วบันทึกรหัสซี่ฟันถาวร (เช่น 36, 46) และด้านฟัน (O) ก่อนส่งออก 43 แฟ้มใหม่',
            jhcisInstruction:
              'เปิด JHCIS > งานทันตกรรม > ระบุซี่ฟันและด้านฟัน (O) ในประวัติหัตถการของ HN นี้แล้วส่งออกซ้ำ',
            unitLossBaht: 250,
            severity: 'high',
          });
        }

        if (procedcode === '2330011' && !specialpp) {
          hits.push({
            errorCode: 'C-SPP-02',
            errorTitle: 'ขาดรหัสส่งเสริมป้องกัน SPECIALPP คู่บริการตรวจฟันเด็ก',
            affectedFile: 'SPECIALPP',
            procedureName: getProcedureLabel(procedcode),
            faultyField: 'PPSPECIAL',
            currentValue: 'PPSPECIAL=ว่าง',
            expectedValue: '1B2610 (ตรวจสุขภาพช่องปากเด็ก 0-5 ปี)',
            errorCause:
              'หัตถการตรวจช่องปากและทาฟลูออไรด์ 0-5 ปี (2330011) ไม่มีรหัส SPECIALPP (1B2610)',
            fixInstruction:
              'ตรวจสอบการจับคู่รหัสหัตถการกับแฟ้ม SPECIALPP (รหัส 1B2610) ในเมนูตั้งค่ารหัสส่งเสริมป้องกัน HOSxP',
            jhcisInstruction:
              'เข้า JHCIS > งานส่งเสริมป้องกัน > เพิ่มรหัสกิจกรรม 1B2610 ใน Visit เดียวกัน',
            unitLossBaht: 100,
            severity: 'high',
          });
        }

        if (procedcode === '2330020' && !ancNo) {
          hits.push({
            errorCode: 'C-ANC-03',
            errorTitle: 'บริการทันตกรรมหญิงตั้งครรภ์ขาดเลขที่ฝากครรภ์ (ANC_NO)',
            affectedFile: 'ANC',
            procedureName: getProcedureLabel(procedcode),
            faultyField: 'ANC_NO / GRAVIDA',
            currentValue: 'ANC_NO=ว่าง',
            expectedValue: 'เลขทะเบียนฝากครรภ์ที่ผูกกับ SEQ เดียวกัน',
            errorCause:
              'บริการทันตกรรมหญิงตั้งครรภ์ (2330020) ขาดเลขทะเบียนฝากครรภ์ (anc_no) ในแฟ้ม ANC',
            fixInstruction:
              'ผูกทะเบียน ANC ของผู้รับบริการใน HOSxP และตรวจสอบการส่งออกแฟ้ม ANC พร้อม SERVICE',
            jhcisInstruction:
              'เข้า JHCIS > ทะเบียนหญิงตั้งครรภ์ > ขึ้นทะเบียนครรภ์ปัจจุบันและเชื่อมบริการทันตกรรม',
            unitLossBaht: 180,
            severity: 'medium',
          });
        }

        if (cid.length !== 13) {
          hits.push({
            errorCode: 'HDC-43-09',
            errorTitle: 'เลขบัตรประชาชน (CID) ไม่ครบ 13 หลักในแฟ้ม PERSON/SERVICE',
            affectedFile: 'SERVICE',
            procedureName: getProcedureLabel(procedcode),
            faultyField: 'CID',
            currentValue: `${cid || 'ว่าง'} (${cid.length} หลัก)`,
            expectedValue: 'เลขบัตรประชาชน 13 หลักถูกต้องตามทะเบียนราษฎร์',
            errorCause:
              'เลขประจำตัวประชาชน (CID) ไม่ครบ 13 หลัก หรือมีรูปแบบไม่ถูกต้อง ทำให้ HDC ตัดออกจากตัวชี้วัด',
            fixInstruction:
              'ตรวจสอบและแก้ไขเลขบัตรประชาชน 13 หลักในทะเบียนราษฎร์ (PERSON) ของ HOSxP ก่อนส่งออกรอบถัดไป',
            jhcisInstruction:
              'เข้า JHCIS > ทะเบียนประชากร > อัปเดตเลข 13 หลักจากบัตรประชาชนแล้ว Re-export แฟ้ม PERSON + SERVICE',
            unitLossBaht: 100,
            severity: 'high',
          });
        }

        if (!instype) {
          hits.push({
            errorCode: 'C-INS-01',
            errorTitle: 'ไม่พบรหัสสิทธิการรักษา (INSTYPE) ในแฟ้ม SERVICE',
            affectedFile: 'SERVICE',
            procedureName: getProcedureLabel(procedcode),
            faultyField: 'INSTYPE',
            currentValue: 'INSTYPE=ว่าง',
            expectedValue: 'UCS / OFC / SSS (ตามสิทธิ สปสช.)',
            errorCause:
              'ไม่พบรหัสสิทธิการรักษา (instype) ในแฟ้ม SERVICE จึงไม่สามารถประมวลผลชดเชย สปสช. ได้',
            fixInstruction:
              'เติมรหัสสิทธิการรักษา (เช่น UCS, OFC, SSS) ในหน้า Visit/SERVICE ของ HOSxP แล้ว Re-export',
            jhcisInstruction:
              'เข้า JHCIS > ระบบบริการ > กดตรวจสอบสิทธิ สปสช. และบันทึกรหัสสิทธิลง Visit เดิม',
            unitLossBaht: 120,
            severity: 'medium',
          });
        }

        if (hits.length === 0) {
          passedRowsCount += 1;
          continue;
        }

        errorRowsCount += 1;

        for (const hit of hits) {
          personErrors.push({
            id: `up-p43-${rowIndex}-${hit.errorCode}`,
            facilityId,
            hn,
            seq,
            cidMasked: maskCidForDisplay(rawCidField),
            patientName,
            visitDate,
            affectedFile: hit.affectedFile,
            numericCode: getNumeric43Info(hit.errorCode).numericCode,
            errorCode: hit.errorCode,
            errorTitle: hit.errorTitle,
            procedureCode: procedcode || '-',
            procedureName: hit.procedureName,
            faultyField: hit.faultyField,
            currentValue: hit.currentValue,
            expectedValue: hit.expectedValue,
            rootCause: hit.errorCause,
            hosxpFixStep: hit.fixInstruction,
            jhcisFixStep: hit.jhcisInstruction,
            estimatedLossBaht: hit.unitLossBaht,
            severity: hit.severity,
            resolved: false,
            source: 'uploaded',
          });

          const groupKey = `${facilityId}__${hit.errorCode}__${procedcode || 'NA'}`;
          const existing = grouped.get(groupKey);
          if (existing) {
            existing.recordCount += 1;
            existing.estimatedLossBaht += hit.unitLossBaht;
          } else {
            grouped.set(groupKey, {
              id: `up43-${groupKey}`,
              facilityId,
              procedureCode: procedcode || '-',
              procedureName: hit.procedureName,
              affectedFile: hit.affectedFile,
              errorCode: hit.errorCode,
              errorCause: hit.errorCause,
              fixInstruction: hit.fixInstruction,
              recordCount: 1,
              estimatedLossBaht: hit.unitLossBaht,
              severity: hit.severity,
              resolved: false,
            });
          }
        }
      }

      const detectedList = Array.from(grouped.values()).sort(
        (a, b) => b.recordCount - a.recordCount,
      );

      setUploadStats({
        fileName: file.name,
        totalRows: rows.length,
        passedRows: passedRowsCount,
        errorRows: errorRowsCount,
        errorTypes: detectedList.length,
      });

      if (onUploadAuditItems) {
        onUploadAuditItems(detectedList, personErrors);
      }
    } catch {
      setUploadError(
        'ไม่สามารถอ่านไฟล์ได้ กรุณาใช้ไฟล์ .xlsx, .xls หรือ .csv ที่ส่งออกจาก Query ของ HOSxP/JHCIS',
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Wrench className="h-4 w-4 text-indigo-600" />
            ตรวจไฟล์ 43 แฟ้มจริงจาก HOSxP/JHCIS และวิเคราะห์สาเหตุติด C
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
            รอแก้ไข {pendingRecords.toLocaleString()} รายการ · มูลค่าชดเชยที่กระทบ{' '}
            {pendingLossBaht.toLocaleString()} บาท
            {isUploadedSource ? ' · ข้อมูลจากไฟล์ Query ในเบราว์เซอร์' : ''}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadHosxpQueryAuditTemplateExcel(hospcodes)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            เทมเพลต Query 43 แฟ้ม
          </button>

          {onUploadAuditItems && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-800 hover:bg-indigo-100">
              <Upload className="h-3.5 w-3.5" />
              ตรวจไฟล์ Query HOSxP (.xlsx/.csv)
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleUploadQueryFile}
                className="sr-only"
              />
            </label>
          )}

          {isUploadedSource && onClearUploadedAudit && (
            <button
              type="button"
              onClick={() => {
                setUploadStats(null);
                setUploadError(null);
                onClearUploadedAudit();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              คืนค่ารายการฐาน
            </button>
          )}

          <select
            value={fileFilter}
            onChange={(e) => setFileFilter(e.target.value)}
            aria-label="กรองตามแฟ้ม 43 แฟ้ม"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">ทุกแฟ้ม (43 แฟ้ม)</option>
            <option value="DENTAL">แฟ้ม DENTAL</option>
            <option value="SPECIALPP">แฟ้ม SPECIALPP</option>
            <option value="PROCEDURE_OPD">แฟ้ม PROCEDURE_OPD</option>
            <option value="ANC">แฟ้ม ANC</option>
            <option value="SERVICE">แฟ้ม SERVICE</option>
          </select>

          <button
            type="button"
            onClick={() => setShowPendingOnly((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              showPendingOnly
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {showPendingOnly ? 'เฉพาะรายการรอแก้ไข' : 'แสดงทั้งหมด'}
          </button>

          <button
            type="button"
            onClick={() => exportAudit43ErrorsExcel(enriched, DONPHUT_FACILITIES)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
          >
            <Download className="h-3.5 w-3.5" />
            ส่งออกรายการแก้ 43 แฟ้ม
          </button>
        </div>
      </div>

      {/* PDPA & Client-Side Validator Notice */}
      <div className="no-print border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
          ตรวจไฟล์ 43 แฟ้มในเบราว์เซอร์ 100% (ไม่อัปโหลดเลขบัตร 13 หลักขึ้นเซิร์ฟเวอร์) · ตรวจรหัสซี่ฟัน (2377030), SPECIALPP (2330011), ANC (2330020), CID และสิทธิ (instype)
        </span>
      </div>

      {uploadError && (
        <div className="border-b border-rose-200 bg-rose-50 px-5 py-2.5 text-xs text-rose-800">
          {uploadError}
        </div>
      )}

      {uploadStats && (
        <div className="border-b border-indigo-200 bg-indigo-50 px-5 py-2.5 text-xs text-indigo-900 flex flex-wrap items-center justify-between gap-2">
          <span>
            ตรวจสอบไฟล์ <strong>{uploadStats.fileName}</strong> เสร็จสิ้น: ทั้งหมด{' '}
            <strong className="font-mono tabular-nums">{uploadStats.totalRows.toLocaleString()}</strong> แถว · ผ่านเกณฑ์{' '}
            <strong className="font-mono tabular-nums text-emerald-700">
              {uploadStats.passedRows.toLocaleString()}
            </strong>{' '}
            แถว · พบข้อผิดพลาด{' '}
            <strong className="font-mono tabular-nums text-rose-700">
              {uploadStats.errorRows.toLocaleString()}
            </strong>{' '}
            แถว ({uploadStats.errorTypes} กลุ่มปัญหา)
          </span>
        </div>
      )}

      <div className="divide-y divide-slate-200">
        {enriched.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            {uploadStats && uploadStats.errorRows === 0
              ? 'ยอดเยี่ยม! ทุกรายการในไฟล์ที่ตรวจผ่านเกณฑ์ 43 แฟ้มทั้งหมด'
              : 'ไม่มีรายการติด C หรือข้อผิดพลาด 43 แฟ้มในเงื่อนไขที่เลือก'}
          </div>
        ) : (
          enriched.map((item) => {
            const unit = DONPHUT_FACILITIES.find((f) => f.id === item.facilityId);
            return (
              <div
                key={item.id}
                className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between ${
                  item.resolved ? 'bg-slate-50/70 opacity-75' : 'bg-white'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span
                      className={`font-mono font-semibold ${
                        item.resolved
                          ? 'text-emerald-700'
                          : item.severity === 'high'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {item.errorCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-indigo-700 font-medium">
                      แฟ้ม {item.affectedFile}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{unit?.shortName ?? item.facilityId}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {item.recordCount} เคส
                      {item.estimatedLossBaht > 0
                        ? ` (${item.estimatedLossBaht.toLocaleString()} ฿)`
                        : ''}
                    </span>
                  </div>

                  <div className="text-sm font-semibold text-slate-900">
                    <span className="font-mono text-slate-500 mr-1.5">
                      [{item.procedureCode}]
                    </span>
                    {item.procedureName}
                  </div>
                  <p className="text-xs text-slate-700">
                    <strong>สาเหตุ:</strong> {item.errorCause}
                  </p>
                  <p className="text-xs text-indigo-700">
                    <strong>วิธีแก้ไข:</strong> {item.fixInstruction}
                  </p>
                </div>

                <div className="no-print shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleResolved(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      item.resolved
                        ? 'border border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {item.resolved ? 'แก้ไขแล้ว' : 'ทำเครื่องหมายแก้ไขแล้ว'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

