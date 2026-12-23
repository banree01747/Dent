import { BarChart3, RotateCcw } from 'lucide-react';
import { useMemo } from 'react';
import { DONPHUT_FACILITIES, getNumeric43Info } from '../data/donphutData';
import { File43PersonErrorRecord } from '../types/dental';

export type ErrorRangeFilter = 'all' | '01-10' | '11-20' | '21-35' | '36-50';

interface PpfsFacilityErrorChartProps {
  records: File43PersonErrorRecord[];
  resolvedIds: string[];
  facilityFilter: string;
  onChangeFacilityFilter: (facilityId: string) => void;
  rangeFilter: ErrorRangeFilter;
  onChangeRangeFilter: (range: ErrorRangeFilter) => void;
  selectedErrorCode: string;
  onChangeErrorCode: (errorCode: string) => void;
  onlyPending: boolean;
  onToggleOnlyPending: () => void;
}

export function PpfsFacilityErrorChart({
  records,
  resolvedIds,
  facilityFilter,
  onChangeFacilityFilter,
  rangeFilter,
  onChangeRangeFilter,
  selectedErrorCode,
  onChangeErrorCode,
  onlyPending,
  onToggleOnlyPending,
}: PpfsFacilityErrorChartProps) {
  const normalizedRecords = useMemo(() => {
    return records
      .map((r) => {
        const info = getNumeric43Info(r.errorCode, r.numericCode);
        return {
          ...r,
          resolved: resolvedIds.includes(r.id),
          numericCode: info.numericCode,
          rangeGroup: info.rangeGroup,
          shortLabel: info.shortLabel,
          colorClass: info.colorClass,
        };
      })
      .filter((r) => (onlyPending ? !r.resolved : true));
  }, [records, resolvedIds, onlyPending]);

  const rangeScopedRecords = useMemo(() => {
    return normalizedRecords.filter((r) =>
      rangeFilter === 'all' ? true : r.rangeGroup === rangeFilter,
    );
  }, [normalizedRecords, rangeFilter]);

  const availableErrorCodes = useMemo(() => {
    const map = new Map<
      string,
      {
        errorCode: string;
        numericCode: string;
        shortLabel: string;
        colorClass: string;
        count: number;
        lossBaht: number;
        unitSummary: string;
      }
    >();

    // For right-side error code breakdown, respect facilityFilter if narrowed
    const scopedForSummary = rangeScopedRecords.filter((r) =>
      facilityFilter === 'cup-all' ? true : r.facilityId === facilityFilter,
    );

    const unitCountsByCode = new Map<string, Map<string, number>>();
    for (const r of rangeScopedRecords) {
      if (!unitCountsByCode.has(r.errorCode)) {
        unitCountsByCode.set(r.errorCode, new Map());
      }
      const uMap = unitCountsByCode.get(r.errorCode)!;
      uMap.set(r.facilityId, (uMap.get(r.facilityId) ?? 0) + 1);
    }

    for (const r of scopedForSummary) {
      const existing = map.get(r.errorCode);
      if (existing) {
        existing.count += 1;
        existing.lossBaht += r.estimatedLossBaht;
      } else {
        const uMap = unitCountsByCode.get(r.errorCode);
        const unitSummary = uMap
          ? Array.from(uMap.entries())
              .map(([fid, cnt]) => {
                const unit = DONPHUT_FACILITIES.find((f) => f.id === fid);
                return `${unit?.shortName ?? fid} ${cnt}`;
              })
              .join(', ')
          : '';
        map.set(r.errorCode, {
          errorCode: r.errorCode,
          numericCode: r.numericCode,
          shortLabel: r.shortLabel,
          colorClass: r.colorClass,
          count: 1,
          lossBaht: r.estimatedLossBaht,
          unitSummary,
        });
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.count - a.count || a.numericCode.localeCompare(b.numericCode),
    );
  }, [rangeScopedRecords, facilityFilter]);

  const chartRecords = useMemo(() => {
    return rangeScopedRecords.filter((r) =>
      selectedErrorCode === 'all' ? true : r.errorCode === selectedErrorCode,
    );
  }, [rangeScopedRecords, selectedErrorCode]);

  const facilityChartRows = useMemo(() => {
    return DONPHUT_FACILITIES.map((unit) => {
      const unitRecs = chartRecords.filter((r) => r.facilityId === unit.id);
      const segMap = new Map<
        string,
        {
          errorCode: string;
          numericCode: string;
          shortLabel: string;
          colorClass: string;
          count: number;
          lossBaht: number;
        }
      >();
      for (const r of unitRecs) {
        const ex = segMap.get(r.errorCode);
        if (ex) {
          ex.count += 1;
          ex.lossBaht += r.estimatedLossBaht;
        } else {
          segMap.set(r.errorCode, {
            errorCode: r.errorCode,
            numericCode: r.numericCode,
            shortLabel: r.shortLabel,
            colorClass: r.colorClass,
            count: 1,
            lossBaht: r.estimatedLossBaht,
          });
        }
      }
      const segments = Array.from(segMap.values()).sort((a, b) =>
        a.numericCode.localeCompare(b.numericCode),
      );
      const total = unitRecs.length;
      const lossBaht = unitRecs.reduce((s, r) => s + r.estimatedLossBaht, 0);
      return {
        unit,
        total,
        lossBaht,
        segments,
      };
    });
  }, [chartRecords]);

  const maxUnitCount = Math.max(...facilityChartRows.map((f) => f.total), 4);
  const ceiling = Math.ceil(maxUnitCount / 2) * 2;
  const ticks = [0, 1, 2].map((i) => Math.round((ceiling / 2) * i));

  const totalDisplayedCases = chartRecords.filter((r) =>
    facilityFilter === 'cup-all' ? true : r.facilityId === facilityFilter,
  ).length;
  const totalDisplayedLoss = chartRecords
    .filter((r) =>
      facilityFilter === 'cup-all' ? true : r.facilityId === facilityFilter,
    )
    .reduce((s, r) => s + r.estimatedLossBaht, 0);

  const totalCodeSum = availableErrorCodes.reduce((s, c) => s + c.count, 0);
  const hasAnyFilter =
    facilityFilter !== 'cup-all' ||
    rangeFilter !== 'all' ||
    selectedErrorCode !== 'all';

  return (
    <section className="print-break-inside-avoid rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <BarChart3 className="h-4 w-4 text-indigo-600 shrink-0" />
            สรุปประเภท Error Code แฟ้ม 43 ทันตกรรม (รหัส 01–50) แยกตามหน่วยบริการ
          </h2>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            พบ {totalDisplayedCases.toLocaleString()} รายการในเงื่อนไข · ชดเชยกระทบ{' '}
            {totalDisplayedLoss.toLocaleString()} บาท · คลิกแท่งหน่วยบริการหรือรหัส Error Code เพื่อกรองรายชื่อด้านล่าง
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <select
            value={facilityFilter}
            onChange={(e) => onChangeFacilityFilter(e.target.value)}
            aria-label="กรองตามหน่วยบริการ"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="cup-all">ทุกหน่วย (รพ.ดอนพุด + รพ.สต.)</option>
            {DONPHUT_FACILITIES.map((u) => (
              <option key={u.id} value={u.id}>
                {u.shortName} ({u.hospcode})
              </option>
            ))}
          </select>

          <select
            value={selectedErrorCode}
            onChange={(e) => onChangeErrorCode(e.target.value)}
            aria-label="กรองตามรหัส Error Code"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">ทุกรหัสข้อผิดพลาด (01–50)</option>
            {availableErrorCodes.map((c) => (
              <option key={c.errorCode} value={c.errorCode}>
                รหัส {c.shortLabel} ({c.count})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onToggleOnlyPending}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              onlyPending
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {onlyPending ? 'เฉพาะรอแก้ไข' : 'รวมรายการแก้ไขแล้ว'}
          </button>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={() => {
                onChangeFacilityFilter('cup-all');
                onChangeRangeFilter('all');
                onChangeErrorCode('all');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" />
              ล้างตัวกรอง
            </button>
          )}
        </div>
      </div>

      {/* Range Filter Tabs (01-50) */}
      <div className="no-print border-b border-slate-200 bg-slate-50/70 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          {(
            [
              ['all', 'ทั้งหมด (01–50)'],
              ['01-10', 'รหัส 01–10 · CID & DENTAL'],
              ['11-20', 'รหัส 11–20 · สิทธิ & SERVICE'],
              ['21-35', 'รหัส 21–35 · PPFS & ซ้ำรอบสิทธิ'],
              ['36-50', 'รหัส 36–50 · ANC & เชื่อมโยงแฟ้ม'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                onChangeRangeFilter(val);
                onChangeErrorCode('all');
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                rangeFilter === val
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Split Chart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:divide-x lg:divide-slate-200">
        {/* Left: Stacked Bar Chart by Facility */}
        <div className="lg:col-span-7 p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-xs font-semibold text-slate-700">
              จำนวนเคสผิดพลาด 43 แฟ้ม แยกรายหน่วยบริการ (รพ.ดอนพุด และ รพ.สต.)
            </h3>
            <span className="font-mono text-[11px] text-slate-400">
              คลิกแท่งเพื่อเลือกหน่วยบริการ
            </span>
          </div>

          <div className="flex gap-3">
            {/* Y Axis */}
            <div className="flex h-48 flex-col-reverse justify-between pr-1 text-right font-mono text-[11px] text-slate-400 tabular-nums">
              {ticks.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>

            {/* Columns */}
            <div className="relative flex-1">
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                {ticks.map((t) => (
                  <div key={t} className="w-full border-b border-slate-100" />
                ))}
              </div>

              <div className="relative z-10 grid h-48 grid-cols-5 items-end gap-2 sm:gap-4 px-1">
                {facilityChartRows.map(({ unit, total, lossBaht, segments }) => {
                  const isSelected = facilityFilter === unit.id;
                  const isDimmed =
                    facilityFilter !== 'cup-all' && facilityFilter !== unit.id;
                  return (
                    <button
                      key={unit.id}
                      type="button"
                      onClick={() =>
                        onChangeFacilityFilter(isSelected ? 'cup-all' : unit.id)
                      }
                      className={`group flex h-full flex-col justify-end items-center transition-opacity ${
                        isDimmed ? 'opacity-40 hover:opacity-80' : 'opacity-100'
                      }`}
                      title={`${unit.name} (${unit.hospcode}): ${total} เคส · ${lossBaht.toLocaleString()} บาท`}
                    >
                      <span className="mb-1 font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                        {total}
                      </span>
                      <div
                        className={`flex w-8 sm:w-11 flex-col-reverse overflow-hidden rounded-t-sm ${
                          isSelected ? 'ring-2 ring-indigo-600 ring-offset-1' : ''
                        }`}
                        style={{
                          height: `${total > 0 ? Math.max((total / ceiling) * 85, 6) : 0}%`,
                        }}
                      >
                        {segments.map((seg) => {
                          const segPct = total > 0 ? (seg.count / total) * 100 : 0;
                          return (
                            <div
                              key={seg.errorCode}
                              className={`w-full ${seg.colorClass} transition-opacity group-hover:opacity-90`}
                              style={{ height: `${segPct}%` }}
                              title={`${unit.shortName} · รหัส ${seg.shortLabel}: ${seg.count} ราย (${seg.lossBaht.toLocaleString()} ฿)`}
                            />
                          );
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* X Axis Labels */}
              <div className="mt-2 grid grid-cols-5 gap-2 sm:gap-4 px-1 text-center">
                {facilityChartRows.map(({ unit }) => {
                  const isSelected = facilityFilter === unit.id;
                  return (
                    <div key={unit.id} className="min-w-0">
                      <div
                        className={`truncate text-[11px] font-medium ${
                          isSelected ? 'text-indigo-700 font-semibold' : 'text-slate-700'
                        }`}
                      >
                        {unit.shortName.replace('รพ.สต.', 'รพ.สต.\u200B')}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {unit.hospcode}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Error Code 01-50 Horizontal Summary */}
        <div className="lg:col-span-5 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-700">
              สัดส่วนตามประเภท Error Code (01–50)
            </h3>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              รวม {totalCodeSum} ราย
            </span>
          </div>

          {availableErrorCodes.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              ไม่พบรายการ Error Code ในช่วงรหัสและหน่วยบริการที่เลือก
            </div>
          ) : (
            <div className="space-y-2.5">
              {availableErrorCodes.map((item) => {
                const sharePct =
                  totalCodeSum > 0 ? (item.count / totalCodeSum) * 100 : 0;
                const active = selectedErrorCode === item.errorCode;
                return (
                  <button
                    key={item.errorCode}
                    type="button"
                    onClick={() =>
                      onChangeErrorCode(active ? 'all' : item.errorCode)
                    }
                    className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-900 truncate">
                        <span
                          className={`h-2.5 w-2.5 rounded-xs shrink-0 ${item.colorClass}`}
                          aria-hidden="true"
                        />
                        <span className="font-mono font-semibold text-slate-800">
                          {item.numericCode}
                        </span>
                        <span className="truncate">{item.shortLabel.replace(/^\d+\s*·\s*/, '')}</span>
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                        {item.count} ราย ({sharePct.toFixed(0)}%)
                      </span>
                    </div>

                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${item.colorClass}`}
                        style={{ width: `${Math.max(sharePct, 4)}%` }}
                      />
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate">{item.unitSummary}</span>
                      <span className="font-mono tabular-nums shrink-0">
                        {item.lossBaht.toLocaleString()} ฿
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
