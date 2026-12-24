import {
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileWarning,
  Search,
  Wrench,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DONPHUT_FACILITIES, getNumeric43Info } from '../data/donphutData';
import { File43PersonErrorRecord } from '../types/dental';
import { exportPersonErrors43Excel } from '../utils/exportReport';
import { ErrorRangeFilter } from './PpfsFacilityErrorChart';

interface PpfsErrorCodePersonPanelProps {
  records: File43PersonErrorRecord[];
  resolvedIds: string[];
  selectedFacility: string;
  onChangeFacility?: (facilityId: string) => void;
  isUploadedSource?: boolean;
  onToggleResolved: (id: string) => void;
  rangeFilter?: ErrorRangeFilter;
  selectedErrorCode?: string;
  onChangeErrorCode?: (code: string) => void;
}

type FileScopeFilter = 'all' | 'DENTAL' | 'SERVICE' | 'OTHER';
type StatusFilter = 'all' | 'pending' | 'resolved';

export function PpfsErrorCodePersonPanel({
  records,
  resolvedIds,
  selectedFacility,
  onChangeFacility,
  isUploadedSource = false,
  onToggleResolved,
  rangeFilter = 'all',
  selectedErrorCode: controlledErrorCode,
  onChangeErrorCode,
}: PpfsErrorCodePersonPanelProps) {
  const [fileScope, setFileScope] = useState<FileScopeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [localFacility, setLocalFacility] = useState<string>(selectedFacility);
  const activeFacility = onChangeFacility ? selectedFacility : localFacility;
  const [localErrorCode, setLocalErrorCode] = useState<string>('all');
  const selectedErrorCode = controlledErrorCode ?? localErrorCode;
  const setSelectedErrorCode = (code: string) => {
    setLocalErrorCode(code);
    onChangeErrorCode?.(code);
  };
  const handleChangeFacility = (facilityId: string) => {
    setLocalFacility(facilityId);
    onChangeFacility?.(facilityId);
    setSelectedErrorCode('all');
    setExpandedId(null);
  };
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(
    records[0]?.id ?? null,
  );

  const rangeScopedRecords = useMemo(() => {
    return records.filter((r) => {
      if (rangeFilter === 'all') return true;
      return getNumeric43Info(r.errorCode, r.numericCode).rangeGroup === rangeFilter;
    });
  }, [records, rangeFilter]);

  const facilityStats = useMemo(() => {
    const counts = new Map<string, { total: number; pending: number }>();
    let allTotal = 0;
    let allPending = 0;
    for (const r of rangeScopedRecords) {
      const isResolved = resolvedIds.includes(r.id);
      allTotal += 1;
      if (!isResolved) allPending += 1;
      const entry = counts.get(r.facilityId) ?? { total: 0, pending: 0 };
      entry.total += 1;
      if (!isResolved) entry.pending += 1;
      counts.set(r.facilityId, entry);
    }
    return { counts, allTotal, allPending };
  }, [rangeScopedRecords, resolvedIds]);

  const activeFacilityObj = DONPHUT_FACILITIES.find(
    (f) => f.id === activeFacility,
  );

  const enrichedRecords = useMemo(() => {
    return rangeScopedRecords
      .filter((r) =>
        activeFacility === 'cup-all' ? true : r.facilityId === activeFacility,
      )
      .map((r) => ({
        ...r,
        numericCode: getNumeric43Info(r.errorCode, r.numericCode).numericCode,
        resolved: resolvedIds.includes(r.id),
      }));
  }, [rangeScopedRecords, resolvedIds, activeFacility]);

  const fileScopedRecords = useMemo(() => {
    return enrichedRecords.filter((r) => {
      if (fileScope === 'DENTAL') return r.affectedFile === 'DENTAL';
      if (fileScope === 'SERVICE') return r.affectedFile === 'SERVICE';
      if (fileScope === 'OTHER') {
        return r.affectedFile !== 'DENTAL' && r.affectedFile !== 'SERVICE';
      }
      return true;
    });
  }, [enrichedRecords, fileScope]);

  const errorCodeSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        errorCode: string;
        affectedFile: File43PersonErrorRecord['affectedFile'];
        errorTitle: string;
        total: number;
        pending: number;
        lossBaht: number;
        sampleFix: string;
      }
    >();

    for (const r of fileScopedRecords) {
      const existing = map.get(r.errorCode) ?? {
        errorCode: r.errorCode,
        affectedFile: r.affectedFile,
        errorTitle: r.errorTitle,
        total: 0,
        pending: 0,
        lossBaht: 0,
        sampleFix: r.hosxpFixStep,
      };
      existing.total += 1;
      if (!r.resolved) {
        existing.pending += 1;
        existing.lossBaht += r.estimatedLossBaht;
      }
      map.set(r.errorCode, existing);
    }

    return Array.from(map.values()).sort(
      (a, b) => b.pending - a.pending || b.lossBaht - a.lossBaht,
    );
  }, [fileScopedRecords]);

  const filteredRecords = useMemo(() => {
    return fileScopedRecords.filter((r) => {
      if (selectedErrorCode !== 'all' && r.errorCode !== selectedErrorCode) {
        return false;
      }
      if (statusFilter === 'pending' && r.resolved) return false;
      if (statusFilter === 'resolved' && !r.resolved) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        return (
          r.patientName.toLowerCase().includes(q) ||
          r.hn.toLowerCase().includes(q) ||
          r.seq.toLowerCase().includes(q) ||
          r.cidMasked.toLowerCase().includes(q) ||
          r.errorCode.toLowerCase().includes(q) ||
          r.faultyField.toLowerCase().includes(q) ||
          r.procedureCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [fileScopedRecords, selectedErrorCode, statusFilter, searchTerm]);

  const pendingPeopleCount = fileScopedRecords.filter((r) => !r.resolved).length;
  const dentalCount = enrichedRecords.filter(
    (r) => r.affectedFile === 'DENTAL' && !r.resolved,
  ).length;
  const serviceCount = enrichedRecords.filter(
    (r) => r.affectedFile === 'SERVICE' && !r.resolved,
  ).length;
  const otherCount = enrichedRecords.filter(
    (r) =>
      r.affectedFile !== 'DENTAL' &&
      r.affectedFile !== 'SERVICE' &&
      !r.resolved,
  ).length;
  const pendingLossBaht = fileScopedRecords
    .filter((r) => !r.resolved)
    .reduce((sum, r) => sum + r.estimatedLossBaht, 0);

  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <FileWarning className="h-4 w-4 text-indigo-600 shrink-0" />
            วิเคราะห์ข้อผิดพลาด Error Code แฟ้ม 43 (Dental & Service) เจาะลึกรายตัวบุคคล
          </h2>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {activeFacilityObj ? `${activeFacilityObj.shortName} · ` : 'ทุกหน่วยบริการ คปสอ.ดอนพุด · '}
            รอแก้ไข {pendingPeopleCount.toLocaleString()} ราย · แฟ้ม DENTAL {dentalCount} ราย · แฟ้ม SERVICE{' '}
            {serviceCount} ราย · ชดเชยกระทบ {pendingLossBaht.toLocaleString()} บาท
            {isUploadedSource
              ? ' · จากไฟล์ Query HOSxP ในเบราว์เซอร์'
              : ' · ข้อมูลตัวอย่างรายบุคคล คปสอ.ดอนพุด'}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportPersonErrors43Excel(filteredRecords, DONPHUT_FACILITIES)
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            {activeFacilityObj
              ? `ส่งออก Excel (${activeFacilityObj.shortName})`
              : 'ส่งออกรายบุคคล Excel'}
          </button>
        </div>
      </div>

      {/* File Scope & Status Controls */}
      <div className="no-print border-b border-slate-200 bg-slate-50/70 px-5 py-3 space-y-3">
        {/* Dedicated Facility (รพ. / รพ.สต.) Filter Row */}
        <div className="flex flex-col gap-2 border-b border-slate-200/80 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="error-table-facility-select"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <Building2 className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
              กรองหน่วยบริการ (รพ. / รพ.สต.)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                id="error-table-facility-select"
                value={activeFacility}
                onChange={(e) => handleChangeFacility(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                <option value="cup-all">
                  ทุกหน่วยบริการ คปสอ.ดอนพุด (ค้าง {facilityStats.allPending} ราย)
                </option>
                {DONPHUT_FACILITIES.map((unit) => {
                  const st = facilityStats.counts.get(unit.id);
                  return (
                    <option key={unit.id} value={unit.id}>
                      {unit.shortName} (รหัส {unit.hospcode}) — ค้าง {st?.pending ?? 0} ราย
                    </option>
                  );
                })}
              </select>
              {activeFacilityObj && (
                <button
                  type="button"
                  onClick={() => handleChangeFacility('cup-all')}
                  className="text-xs font-semibold text-indigo-700 underline hover:text-indigo-900 whitespace-nowrap"
                >
                  ดูทุกหน่วยบริการ
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleChangeFacility('cup-all')}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap font-mono tabular-nums ${
                activeFacility === 'cup-all'
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              ทุกหน่วย ({facilityStats.allPending})
            </button>
            {DONPHUT_FACILITIES.map((unit) => {
              const pending = facilityStats.counts.get(unit.id)?.pending ?? 0;
              const isSelected = activeFacility === unit.id;
              return (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => handleChangeFacility(unit.id)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap font-mono tabular-nums ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {unit.shortName} ({pending})
                </button>
              );
            })}
          </div>

          {activeFacilityObj && (
            <p className="text-[11px] font-medium text-indigo-700">
              แสดงเฉพาะรายชื่อผู้รับบริการของ {activeFacilityObj.name} (รหัสหน่วยบริการ {activeFacilityObj.hospcode}) เพื่อให้เจ้าหน้าที่ตรวจสอบและแก้ไขแฟ้ม 43 ได้สะดวก
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            {(
              [
                ['all', `ทุกแฟ้ม (${enrichedRecords.length})`],
                ['DENTAL', `แฟ้ม DENTAL (ค้าง ${dentalCount})`],
                ['SERVICE', `แฟ้ม SERVICE (ค้าง ${serviceCount})`],
                ['OTHER', `SPECIALPP / ANC (ค้าง ${otherCount})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setFileScope(val);
                  setSelectedErrorCode('all');
                }}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  fileScope === val
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ค้นหา HN, ชื่อ-สกุล, Error Code..."
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
              {(
                [
                  ['all', 'ทั้งหมด'],
                  ['pending', 'รอแก้ไข'],
                  ['resolved', 'แก้ไขแล้ว'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStatusFilter(val)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === val
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive Error Code Matrix Filter */}
        {errorCodeSummaries.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
              <span>คลิกรหัส Error Code เพื่อกรองรายชื่อและดูแนวทางแก้ไขเฉพาะรหัส</span>
              {selectedErrorCode !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedErrorCode('all')}
                  className="font-semibold text-indigo-700 underline hover:text-indigo-900"
                >
                  แสดงทุก Error Code
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {errorCodeSummaries.map((item) => {
                const active = selectedErrorCode === item.errorCode;
                return (
                  <button
                    key={item.errorCode}
                    type="button"
                    onClick={() =>
                      setSelectedErrorCode(active ? 'all' : item.errorCode)
                    }
                    className={`rounded-lg border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-rose-700">
                        รหัส {getNumeric43Info(item.errorCode).numericCode} · {item.errorCode}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        แฟ้ม {item.affectedFile}
                      </span>
                    </div>
                    <div className="mt-1 line-clamp-1 text-xs font-medium text-slate-900">
                      {item.errorTitle}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                      ค้าง {item.pending}/{item.total} ราย
                      {item.lossBaht > 0
                        ? ` · ${item.lossBaht.toLocaleString()} ฿`
                        : ''}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Person-Level Error Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
              <th className="px-4 py-3">HN / SEQ · วันที่</th>
              <th className="px-3 py-3">ผู้รับบริการ · หน่วยบริการ</th>
              <th className="px-3 py-3">แฟ้ม · Error Code</th>
              <th className="px-3 py-3">ฟิลด์ที่มีปัญหา (ค่าเดิม → ค่าที่ต้องแก้)</th>
              <th className="px-3 py-3 text-right">ชดเชยกระทบ</th>
              <th className="px-4 py-3 text-right">สถานะ & แนวทางแก้</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRecords.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-5 py-8 text-center text-xs text-slate-500"
                >
                  {records.length === 0
                    ? 'ไม่พบรายการ Error Code แฟ้ม 43 รายบุคคลในชุดข้อมูลนี้'
                    : activeFacilityObj && enrichedRecords.length === 0
                      ? `ไม่พบรายชื่อผู้รับบริการติด Error Code ใน ${activeFacilityObj.shortName}`
                      : 'ไม่พบรายบุคคลที่ตรงกับเงื่อนไขการค้นหาหรือตัวกรอง Error Code'}
                </td>
              </tr>
            ) : (
              filteredRecords.map((rec) => {
                const unit = DONPHUT_FACILITIES.find(
                  (f) => f.id === rec.facilityId,
                );
                const isExpanded = expandedId === rec.id;

                return (
                  <PersonErrorRowGroup
                    key={rec.id}
                    record={rec}
                    unitShortName={unit?.shortName ?? rec.facilityId}
                    isExpanded={isExpanded}
                    onToggleExpand={() =>
                      setExpandedId(isExpanded ? null : rec.id)
                    }
                    onToggleResolved={() => onToggleResolved(rec.id)}
                  />
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

interface PersonErrorRowGroupProps {
  record: File43PersonErrorRecord;
  unitShortName: string;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onToggleResolved: () => void;
}

function PersonErrorRowGroup({
  record,
  unitShortName,
  isExpanded,
  onToggleExpand,
  onToggleResolved,
}: PersonErrorRowGroupProps) {
  return (
    <>
      <tr
        className={`transition-colors ${
          record.resolved
            ? 'bg-slate-50/60 text-slate-500'
            : 'bg-white hover:bg-slate-50/80'
        }`}
      >
        <td className="px-4 py-3 align-top font-mono tabular-nums whitespace-nowrap">
          <div className="font-semibold text-slate-900">HN {record.hn}</div>
          <div className="text-[11px] text-slate-500">
            SEQ {record.seq} · {record.visitDate}
          </div>
        </td>

        <td className="px-3 py-3 align-top">
          <div className="font-semibold text-slate-900">{record.patientName}</div>
          <div className="font-mono text-[11px] text-slate-500">
            {record.cidMasked} · {unitShortName}
          </div>
        </td>

        <td className="px-3 py-3 align-top">
          <div className="flex flex-wrap items-center gap-1.5 font-mono">
            <span
              className={`font-bold ${
                record.resolved
                  ? 'text-emerald-700'
                  : record.severity === 'high'
                    ? 'text-rose-700'
                    : 'text-amber-700'
              }`}
            >
              [{record.numericCode ?? getNumeric43Info(record.errorCode).numericCode}] {record.errorCode}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-indigo-700">
              {record.affectedFile}
            </span>
          </div>
          <div className="mt-0.5 text-slate-700">
            [{record.procedureCode}] {record.procedureName}
          </div>
        </td>

        <td className="px-3 py-3 align-top">
          <div className="font-mono font-semibold text-slate-800">
            {record.faultyField}
          </div>
          <div className="mt-0.5 text-[11px] text-rose-700">
            พบ: {record.currentValue}
          </div>
          <div className="text-[11px] text-emerald-700">
            ต้องเป็น: {record.expectedValue}
          </div>
        </td>

        <td className="px-3 py-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
          <span
            className={
              record.resolved
                ? 'text-slate-400 line-through'
                : 'font-semibold text-slate-900'
            }
          >
            {record.estimatedLossBaht.toLocaleString()} ฿
          </span>
        </td>

        <td className="no-print px-4 py-3 align-top text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleExpand}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                isExpanded
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Wrench className="h-3 w-3" />
              วิธีแก้
              {isExpanded ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleResolved}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                record.resolved
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              {record.resolved ? 'แก้ไขแล้ว' : 'รอแก้ไข'}
            </button>
          </div>
        </td>
      </tr>

      {isExpanded && (
        <tr className="bg-slate-50/90">
          <td colSpan={6} className="px-5 py-4 border-t border-slate-200">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-slate-500">
                  สาเหตุเชิงลึก ({record.errorCode} · แฟ้ม {record.affectedFile})
                </div>
                <p className="text-xs leading-relaxed text-slate-800">
                  {record.rootCause}
                </p>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-indigo-700">
                  แนวทางแก้ไขใน HOSxP
                </div>
                <p className="text-xs leading-relaxed text-slate-800">
                  {record.hosxpFixStep}
                </p>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-emerald-700">
                  แนวทางแก้ไขใน JHCIS (รพ.สต.)
                </div>
                <p className="text-xs leading-relaxed text-slate-800">
                  {record.jhcisFixStep}
                </p>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
