import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Database,
  Download,
  Info,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ChangeEvent, useEffect, useState } from 'react';
import { DENTAL_KPI_DEFINITIONS, DONPHUT_FACILITIES } from '../data/donphutData';
import {
  AlertItem,
  DashboardSettings,
  FacilityGapRanking,
  FacilityUnit,
  FiscalYear,
  HdcCatalogEntry,
  HdcSyncRecord,
} from '../types/dental';
import {
  applyWorkspaceSnapshotJson,
  buildWorkspaceSnapshot,
  getDefaultColumnMapping,
  getWorkspaceSummaryCounts,
} from '../utils/hdcStorage';

interface AlertCenterViewProps {
  alerts: AlertItem[];
  rankings: FacilityGapRanking[];
  onAcknowledgeAlert: (id: string) => void;
  onSelectFacility: (facilityId: string) => void;
  onNavigateToTargets: () => void;
  onNavigateToPreflight: () => void;
}

export function AlertCenterView({
  alerts,
  rankings,
  onAcknowledgeAlert,
  onSelectFacility,
  onNavigateToTargets,
  onNavigateToPreflight,
}: AlertCenterViewProps) {
  const [filter, setFilter] = useState<'all' | 'critical' | 'warning' | 'unack'>('all');

  const visibleAlerts = alerts.filter((a) => {
    if (filter === 'critical') return a.severity === 'critical';
    if (filter === 'warning') return a.severity === 'warning';
    if (filter === 'unack') return !a.acknowledged;
    return true;
  });

  const districtAvg = rankings[0]?.districtAvgPct ?? 0;

  return (
    <div className="space-y-5">
      {/* จัดอันดับหน่วยบริการที่มีช่องว่างสูงสุดเทียบค่าเฉลี่ยอำเภอ */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              จัดอันดับหน่วยบริการที่มีช่องว่างสูงสุดเทียบค่าเฉลี่ย คปสอ.ดอนพุด
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              ค่าเฉลี่ยผลงานรวมระดับอำเภอ:{' '}
              <strong className="font-mono text-slate-800 tabular-nums">
                {districtAvg.toFixed(1)}%
              </strong>{' '}
              · เรียงจากหน่วยบริการที่ต้องเร่งสนับสนุนเชิงรุกมากที่สุด
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="px-4 py-2.5 text-center">อันดับเสี่ยง</th>
                <th className="px-3 py-2.5">หน่วยบริการ</th>
                <th className="px-3 py-2.5 text-right">ผลงานเฉลี่ย</th>
                <th className="px-3 py-2.5 text-right">เทียบค่าเฉลี่ยอำเภอ</th>
                <th className="px-3 py-2.5 text-right">ผ่านเกณฑ์</th>
                <th className="px-3 py-2.5">ตัวชี้วัดช่องว่างสูงสุด</th>
                <th className="px-3 py-2.5 text-right">ขาดเป้าสะสม</th>
                <th className="px-4 py-2.5 text-right">ตกหล่น 43 แฟ้ม</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rankings.map((r) => {
                const isBelowAvg = r.diffFromDistrictPct < 0;
                return (
                  <tr key={r.facilityId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-center font-mono font-bold tabular-nums">
                      <span
                        className={
                          r.rank <= 2
                            ? 'text-rose-700'
                            : r.rank === 3
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }
                      >
                        #{r.rank}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectFacility(r.facilityId)}
                        className="font-semibold text-indigo-700 hover:underline"
                      >
                        {r.facilityName}
                      </button>
                      <div className="font-mono text-[11px] text-slate-400">
                        รหัส {r.hospcode}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {r.avgAchievementPct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums">
                      <span className={isBelowAvg ? 'text-rose-700' : 'text-emerald-700'}>
                        {r.diffFromDistrictPct > 0 ? '+' : ''}
                        {r.diffFromDistrictPct.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                      {r.passedKpis} / {r.totalKpis}
                    </td>
                    <td className="px-3 py-3 text-slate-700">
                      {r.worstKpiTitle}{' '}
                      {r.worstKpiGapPct > 0 && (
                        <span className="font-mono text-rose-700">
                          (ขาด {r.worstKpiGapPct}%)
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {r.totalMissingHeadcount.toLocaleString()} ราย
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      <span
                        className={
                          r.totalMissingInHdc > 0 ? 'text-amber-700' : 'text-emerald-700'
                        }
                      >
                        {r.totalMissingInHdc > 0 ? `+${r.totalMissingInHdc}` : 0}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* รายการแจ้งเตือน */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              รายการแจ้งเตือนตัวชี้วัดและปัญหาข้อมูล (คปสอ.ดอนพุด)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              ประมวลผลอัตโนมัติเทียบเกณฑ์รอบประเมิน ส่วนต่าง HOSxP–HDC และความสมบูรณ์ข้อมูล
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                ['all', `ทั้งหมด (${alerts.length})`],
                ['unack', `ยังไม่รับทราบ (${alerts.filter((a) => !a.acknowledged).length})`],
                ['critical', 'เร่งด่วน'],
                ['warning', 'เฝ้าระวัง'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {visibleAlerts.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-600">
            ไม่มีรายการแจ้งเตือนในหมวดที่เลือก
          </div>
        ) : (
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {visibleAlerts.map((alert) => {
              const isCrit = alert.severity === 'critical';
              const isWarn = alert.severity === 'warning';
              return (
                <div
                  key={alert.id}
                  className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between ${
                    alert.acknowledged ? 'bg-slate-50/70 opacity-75' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isCrit
                          ? 'bg-rose-100 text-rose-700'
                          : isWarn
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-sky-100 text-sky-700'
                      }`}
                    >
                      {isCrit || isWarn ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <Info className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span
                          className={`font-semibold ${
                            isCrit
                              ? 'text-rose-700'
                              : isWarn
                                ? 'text-amber-700'
                                : 'text-sky-700'
                          }`}
                        >
                          {isCrit ? 'เร่งด่วน' : isWarn ? 'เฝ้าระวัง' : 'แจ้งข้อมูล'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{alert.facilityName}</span>
                        {typeof alert.gapPct === 'number' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              ห่างเกณฑ์ {alert.gapPct}%
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-0.5 text-sm font-semibold text-slate-900">
                        {alert.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {alert.detail}
                      </p>
                      <p className="mt-1.5 text-xs font-medium text-indigo-700">
                        แนวทางแนะนำ: {alert.recommendedAction}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {alert.kpiId ? (
                      <button
                        type="button"
                        onClick={onNavigateToTargets}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        ดูกลุ่มเป้าหมาย
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onNavigateToPreflight}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        ตั้งค่า / ซิงค์ HDC
                      </button>
                    )}
                    {!alert.acknowledged && (
                      <button
                        type="button"
                        onClick={() => onAcknowledgeAlert(alert.id)}
                        className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                      >
                        รับทราบ
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

interface PreflightViewProps {
  settings: DashboardSettings;
  fiscalYear: FiscalYear;
  syncRecords: HdcSyncRecord[];
  isSyncing: boolean;
  onSyncHdc: () => void;
  onSaveSettings: (next: DashboardSettings) => void;
  onResetDefaults: () => void;
  onReloadWorkspace?: () => void;
  onOpenAdmin?: () => void;
}

export function PreflightView({
  settings,
  fiscalYear,
  syncRecords,
  isSyncing,
  onSyncHdc,
  onSaveSettings,
  onResetDefaults,
  onReloadWorkspace,
  onOpenAdmin,
}: PreflightViewProps) {
  const [draft, setDraft] = useState<DashboardSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showAddFacility, setShowAddFacility] = useState(false);
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitTambon, setNewUnitTambon] = useState('');
  const [newUnitHospcode, setNewUnitHospcode] = useState('');
  const [newUnitTarget, setNewUnitTarget] = useState('0');
  const [facilityFormError, setFacilityFormError] = useState<string | null>(null);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editUnitName, setEditUnitName] = useState('');
  const [editUnitTambon, setEditUnitTambon] = useState('');
  const [backupUnitName, setBackupUnitName] = useState('รพ.ดอนพุด');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [backupNotice, setBackupNotice] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [workspaceCounts, setWorkspaceCounts] = useState(() => getWorkspaceSummaryCounts());

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  // ค้นหาตารางทันตกรรมจากดัชนี MOPH HDC
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogEntries, setCatalogEntries] = useState<HdcCatalogEntry[]>([]);
  const [catalogLiveOk, setCatalogLiveOk] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [targetKpiForCatalog, setTargetKpiForCatalog] = useState<string>(
    DENTAL_KPI_DEFINITIONS[0].id,
  );

  // จับคู่คอลัมน์ JSON จากตัวอย่างข้อมูล API
  const [mappingKpiId, setMappingKpiId] = useState<string>(
    DENTAL_KPI_DEFINITIONS[0].id,
  );
  const [probeLoading, setProbeLoading] = useState(false);
  const [detectedCols, setDetectedCols] = useState<string[]>([
    'hospcode',
    'areacode',
    'b_year',
    'target',
    'result',
    'visit',
  ]);
  const [sampleJsonRows, setSampleJsonRows] = useState<Array<Record<string, unknown>>>(
    [],
  );
  const [probeNotice, setProbeNotice] = useState<string | null>(null);

  const loadCatalog = async (q: string) => {
    setCatalogLoading(true);
    try {
      const resp = await fetch(`/api/hdc/catalog?q=${encodeURIComponent(q)}`);
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        liveCatalogConnected: boolean;
        tables: HdcCatalogEntry[];
      };
      setCatalogEntries(data.tables ?? []);
      setCatalogLiveOk(Boolean(data.liveCatalogConnected));
    } catch {
      // keep existing
    } finally {
      setCatalogLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog('');
  }, []);

  const handleSave = () => {
    onSaveSettings(draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleProbeColumns = async () => {
    setProbeLoading(true);
    setProbeNotice(null);
    const tableName =
      draft.tableMappings[mappingKpiId] ??
      DENTAL_KPI_DEFINITIONS.find((k) => k.id === mappingKpiId)?.defaultTableName ??
      's_dental_caries_free_05';
    try {
      const resp = await fetch('/api/hdc/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableName,
          year: fiscalYear,
          province: draft.provinceCode,
          district: draft.districtCode,
          hospcodes: Object.values(draft.hospcodes),
          limit: 5,
        }),
      });
      const data = (await resp.json()) as {
        ok: boolean;
        detectedColumns?: string[];
        sampleRecords?: Array<Record<string, unknown>>;
        totalProvinceRecords?: number;
        error?: string;
      };
      if (Array.isArray(data.detectedColumns) && data.detectedColumns.length > 0) {
        setDetectedCols(data.detectedColumns);
      }
      setSampleJsonRows(data.sampleRecords ?? []);
      if (data.ok) {
        setProbeNotice(
          `ดึงโครงสร้างตาราง ${tableName} สำเร็จ (${data.totalProvinceRecords ?? 0} แถวระดับจังหวัด) — เลือกคอลัมน์ด้านล่างแล้วกดบันทึก`,
        );
      } else {
        setProbeNotice(
          `MOPH API ตอบกลับ (${data.error ?? 'ไม่พบข้อมูล'}) — แสดงคอลัมน์มาตรฐานให้กำหนดล่วงหน้า`,
        );
      }
    } catch {
      setProbeNotice('ไม่สามารถติดต่อเซิร์ฟเวอร์ทดสอบคอลัมน์ได้');
    } finally {
      setProbeLoading(false);
    }
  };

  const activeColMap =
    draft.columnMappings[mappingKpiId] ?? getDefaultColumnMapping(mappingKpiId);

  const updateColMap = (
    field: 'hospcodeField' | 'numeratorField' | 'denominatorField',
    val: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      columnMappings: {
        ...prev.columnMappings,
        [mappingKpiId]: {
          ...activeColMap,
          [field]: val,
        },
      },
    }));
  };

  return (
    <div className="space-y-5">
      {/* 1. ค้นหาตารางทันตกรรมจากดัชนี HDC */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              ค้นหาตารางทันตกรรมจากดัชนี MOPH HDC Open Data
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {catalogLiveOk
                ? 'เชื่อมต่อดัชนี MOPH Open Data สำเร็จ — ค้นหาและเลือกผูกตารางกับตัวชี้วัดได้ทันที'
                : 'แสดงดัชนีตารางทันตกรรมมาตรฐาน MOPH 43 แฟ้ม (พร้อมค้นหา Live Catalog เมื่อออนไลน์)'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600">นำไปผูกกับตัวชี้วัด:</span>
            <select
              value={targetKpiForCatalog}
              onChange={(e) => setTargetKpiForCatalog(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
            >
              {DENTAL_KPI_DEFINITIONS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={catalogQuery}
              onChange={(e) => setCatalogQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') loadCatalog(catalogQuery);
              }}
              placeholder="ค้นหาชื่อตาราง เช่น sealant, caries, ฟลูออไรด์, ฟันเทียม..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => loadCatalog(catalogQuery)}
            disabled={catalogLoading}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
          >
            {catalogLoading ? 'กำลังค้นหา...' : 'ค้นหาดัชนี HDC'}
          </button>
        </div>

        <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
          {catalogEntries.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500">
              ไม่พบตารางที่ตรงกับคำค้นหา
            </div>
          ) : (
            catalogEntries.map((entry) => {
              const isAssigned =
                draft.tableMappings[targetKpiForCatalog] === entry.tableName;
              return (
                <div
                  key={entry.tableName}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-900">{entry.title}</div>
                    <div className="mt-0.5 text-slate-500">
                      <span className="font-mono text-indigo-700">{entry.tableName}</span>{' '}
                      · {entry.category}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft((prev) => ({
                        ...prev,
                        tableMappings: {
                          ...prev.tableMappings,
                          [targetKpiForCatalog]: entry.tableName,
                        },
                        columnMappings: {
                          ...prev.columnMappings,
                          [targetKpiForCatalog]: {
                            hospcodeField: entry.suggestedColumns.hospcode,
                            numeratorField: entry.suggestedColumns.numerator,
                            denominatorField: entry.suggestedColumns.denominator,
                          },
                        },
                      }));
                      setMappingKpiId(targetKpiForCatalog);
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      isAssigned
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {isAssigned ? 'กำลังใช้งานตารางนี้' : 'เลือกใช้ตารางนี้'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 2. หน้าจับคู่คอลัมน์ JSON จาก HDC Open Data */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
              จับคู่คอลัมน์ข้อมูล HDC Open Data (Column Mapping)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              กำหนดชื่อฟิลด์ JSON จาก API ให้ตรงกับ รหัสหน่วยบริการ, ผลงาน (Numerator) และเป้าหมาย (Denominator) ของแต่ละตัวชี้วัด
            </p>
          </div>
          <button
            type="button"
            onClick={handleProbeColumns}
            disabled={probeLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${probeLoading ? 'animate-spin' : ''}`} />
            {probeLoading ? 'กำลังตรวจสอบ...' : 'ดึงตัวอย่างคอลัมน์จาก API'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              ตัวชี้วัดที่ต้องการตั้งค่า
            </label>
            <select
              value={mappingKpiId}
              onChange={(e) => setMappingKpiId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800"
            >
              {DENTAL_KPI_DEFINITIONS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              ฟิลด์รหัสหน่วย (Hospcode)
            </label>
            <input
              type="text"
              list="hdc-detected-cols"
              value={activeColMap.hospcodeField}
              onChange={(e) => updateColMap('hospcodeField', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              ฟิลด์ผลงาน (Numerator)
            </label>
            <input
              type="text"
              list="hdc-detected-cols"
              value={activeColMap.numeratorField}
              onChange={(e) => updateColMap('numeratorField', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              ฟิลด์เป้าหมาย (Denominator)
            </label>
            <input
              type="text"
              list="hdc-detected-cols"
              value={activeColMap.denominatorField}
              onChange={(e) => updateColMap('denominatorField', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
            />
          </div>
          <datalist id="hdc-detected-cols">
            {detectedCols.map((col) => (
              <option key={col} value={col} />
            ))}
          </datalist>
        </div>

        {probeNotice && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            {probeNotice}
          </div>
        )}

        {sampleJsonRows.length > 0 && (
          <div className="rounded-lg border border-slate-200 bg-slate-950 p-3 text-[11px] font-mono text-slate-100 overflow-x-auto">
            <div className="mb-1 text-slate-400">ตัวอย่างโครงสร้างข้อมูล JSON ที่ได้รับจาก HDC:</div>
            <pre>{JSON.stringify(sampleJsonRows[0], null, 2)}</pre>
          </div>
        )}
      </section>

      {/* 3. สถานะการซิงค์รายตาราง */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              ทดสอบและซิงค์ MOPH HDC Open Data API
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Endpoint: <span className="font-mono">https://opendata.moph.go.th/api/report_data</span> ·
              จังหวัดสระบุรี ({draft.provinceCode}) · อำเภอดอนพุด ({draft.districtCode}) · ปีงบ {fiscalYear}
            </p>
          </div>

          <button
            type="button"
            onClick={onSyncHdc}
            disabled={isSyncing}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'กำลังดึงข้อมูล HDC...' : 'ทดสอบและซิงค์ข้อมูล HDC'}
          </button>
        </div>

        {(syncRecords.some((r) => !r.ok) ||
          draft.districtCode !== '1907' ||
          draft.tableMappings.caries_free_0_5 === 's_dental_caries_free_05' ||
          draft.tableMappings.caries_free_12 === 's_dental_caries_free_12') && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            <div className="space-y-0.5">
              <div className="font-semibold">
                แนะนำอัปเดตค่าเชื่อมต่อ MOPH HDC ให้ตรงกับ API ปัจจุบัน
              </div>
              <div className="text-amber-900/90">
                ตารางที่ยืนยันเชื่อมต่อได้จริงบน <span className="font-mono">opendata.moph.go.th</span> คือ{' '}
                <span className="font-mono font-semibold">s_dental_caries_free</span> และ{' '}
                <span className="font-mono font-semibold">s_dental_12</span> · รหัสอำเภอดอนพุด จ.สระบุรี คือ{' '}
                <span className="font-mono font-semibold">1907</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next: DashboardSettings = {
                    ...draft,
                    provinceCode: '19',
                    districtCode: '1907',
                    tableMappings: {
                      ...draft.tableMappings,
                      caries_free_0_5: 's_dental_caries_free',
                      caries_free_12: 's_dental_12',
                    },
                  };
                  setDraft(next);
                  onSaveSettings(next);
                  setSavedNotice(true);
                }}
                className="rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-900 whitespace-nowrap"
              >
                แก้ค่าอัตโนมัติ (1907)
              </button>
              {onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                >
                  เปิดหน้าผู้ดูแลระบบ
                </button>
              )}
            </div>
          </div>
        )}

        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="px-3 py-2.5">ตัวชี้วัด</th>
                <th className="px-3 py-2.5">tableName (MOPH Open Data)</th>
                <th className="px-3 py-2.5 text-right">ทั้งจังหวัด</th>
                <th className="px-3 py-2.5 text-right">คปสอ.ดอนพุด</th>
                <th className="px-3 py-2.5">สถานะการเชื่อมต่อ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {DENTAL_KPI_DEFINITIONS.map((kpi) => {
                const rec = syncRecords.find((r) => r.kpiId === kpi.id);
                return (
                  <tr key={kpi.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-medium text-slate-800 whitespace-nowrap">
                      {kpi.title}
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="text"
                        value={draft.tableMappings[kpi.id] ?? kpi.defaultTableName}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            tableMappings: {
                              ...prev.tableMappings,
                              [kpi.id]: e.target.value,
                            },
                          }))
                        }
                        className="w-full max-w-[220px] rounded border border-slate-300 px-2 py-1 font-mono text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                      {rec ? rec.totalProvinceRecords.toLocaleString() : '-'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900 font-semibold">
                      {rec ? rec.donphutRecordsCount.toLocaleString() : '-'}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {!rec ? (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Database className="h-3.5 w-3.5" /> ใช้ข้อมูลฐานอ้างอิง
                        </span>
                      ) : rec.ok && rec.donphutRecordsCount > 0 ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> เชื่อมต่อสำเร็จ
                        </span>
                      ) : rec.ok ? (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" /> API ตอบกลับ 0 แถวใน อ.ดอนพุด
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700" title={rec.error}>
                          <AlertTriangle className="h-3.5 w-3.5" /> {rec.error ?? 'ใช้ข้อมูลแคชสำรอง'}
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

      {/* 4. รหัสหน่วยบริการและเป้าจัดสรร */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              รหัสหน่วยบริการ (Hospcode) และเป้าจัดสรรฟันเทียมผู้สูงอายุ
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              แก้ไขให้ตรงกับรหัส 5 หลักหรือ 9 หลักของหน่วยบริการใน จ.สระบุรี และบันทึกไว้ในเบราว์เซอร์
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetDefaults();
                setSavedNotice(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              คืนค่าเริ่มต้น
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Save className="h-3.5 w-3.5" />
              บันทึกการตั้งค่า
            </button>
          </div>
        </div>

        {savedNotice && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            บันทึกการตั้งค่าลงในเบราว์เซอร์เรียบร้อยแล้ว
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-700">รหัสพื้นที่ HDC</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">รหัสจังหวัด (สระบุรี)</label>
                <input
                  type="text"
                  value={draft.provinceCode}
                  onChange={(e) => setDraft((p) => ({ ...p, provinceCode: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">รหัสอำเภอ (ดอนพุด)</label>
                <input
                  type="text"
                  value={draft.districtCode}
                  onChange={(e) => setDraft((p) => ({ ...p, districtCode: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm"
                />
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-700">
                รหัสหน่วยบริการและเป้าฟันเทียมผู้สูงอายุ (คน)
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddFacility((v) => !v);
                  setFacilityFormError(null);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-800 hover:bg-indigo-100 whitespace-nowrap"
              >
                {showAddFacility ? (
                  <>
                    <X className="h-3 w-3" />
                    ปิดฟอร์ม
                  </>
                ) : (
                  <>
                    <Plus className="h-3 w-3" />
                    เพิ่มหน่วยบริการ
                  </>
                )}
              </button>
            </div>

            {showAddFacility && (
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 space-y-2.5">
                <div className="text-[11px] font-semibold text-indigo-950">
                  เพิ่มข้อมูลหน่วยบริการใหม่ในเครือข่าย คปสอ.ดอนพุด
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={newUnitName}
                    onChange={(e) => setNewUnitName(e.target.value)}
                    placeholder="ชื่อหน่วยบริการ เช่น รพ.สต.ใหม่"
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newUnitTambon}
                    onChange={(e) => setNewUnitTambon(e.target.value)}
                    placeholder="ตำบล เช่น ต.ดอนพุด"
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newUnitHospcode}
                    onChange={(e) => setNewUnitHospcode(e.target.value)}
                    placeholder="รหัส Hospcode 5 หรือ 9 หลัก"
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newUnitTarget}
                    onChange={(e) => setNewUnitTarget(e.target.value)}
                    placeholder="เป้าฟันเทียม (คน)"
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                {facilityFormError && (
                  <div className="text-[11px] font-medium text-rose-700">
                    {facilityFormError}
                  </div>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddFacility(false);
                      setFacilityFormError(null);
                    }}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const cleanName = newUnitName.trim();
                      const cleanCode = newUnitHospcode.trim();
                      if (!cleanName) {
                        setFacilityFormError('กรุณากรอกชื่อหน่วยบริการ');
                        return;
                      }
                      if (!cleanCode) {
                        setFacilityFormError('กรุณากรอกรหัส Hospcode');
                        return;
                      }
                      const newId = `custom-${cleanCode.replace(/[^a-zA-Z0-9]/g, '')}-${Date.now().toString(36).slice(-4)}`;
                      const newUnit: FacilityUnit = {
                        id: newId,
                        hospcode: cleanCode,
                        name: cleanName,
                        shortName: cleanName,
                        type: 'hph',
                        tambon: newUnitTambon.trim() || 'อ.ดอนพุด',
                        populationTarget: 0,
                      };
                      const next: DashboardSettings = {
                        ...draft,
                        hospcodes: { ...draft.hospcodes, [newId]: cleanCode },
                        manualDentureTargets: {
                          ...draft.manualDentureTargets,
                          [newId]: Math.max(0, Number(newUnitTarget) || 0),
                        },
                        customFacilities: [...(draft.customFacilities ?? []), newUnit],
                      };
                      setDraft(next);
                      onSaveSettings(next);
                      setSavedNotice(true);
                      setNewUnitName('');
                      setNewUnitTambon('');
                      setNewUnitHospcode('');
                      setNewUnitTarget('0');
                      setFacilityFormError(null);
                      setShowAddFacility(false);
                    }}
                    className="inline-flex items-center gap-1 rounded bg-indigo-600 px-3 py-1 text-[11px] font-medium text-white hover:bg-indigo-700"
                  >
                    <Check className="h-3 w-3" />
                    เพิ่มข้อมูล
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-12 items-center gap-2 border-b border-slate-100 pb-1.5 text-[11px] font-medium text-slate-500">
              <span className="col-span-4">หน่วยบริการ</span>
              <span className="col-span-3">Hospcode</span>
              <span className="col-span-3 text-right">เป้าฟันเทียม</span>
              <span className="col-span-2 text-right">จัดการ</span>
            </div>

            {(() => {
              const builtInIds = new Set(DONPHUT_FACILITIES.map((u) => u.id));
              const combined = [
                ...DONPHUT_FACILITIES,
                ...(draft.customFacilities ?? []),
              ].map((u) => {
                const ov = draft.facilityNameOverrides?.[u.id];
                return ov
                  ? {
                      ...u,
                      shortName: ov.shortName || u.shortName,
                      name: ov.shortName || u.name,
                      tambon: ov.tambon ?? u.tambon,
                    }
                  : u;
              });

              return combined.map((unit) => {
                const isCustom = !builtInIds.has(unit.id);
                const isEditing = editingUnitId === unit.id;

                return (
                  <div key={unit.id} className="space-y-1.5">
                    <div className="grid grid-cols-12 items-center gap-2 text-xs">
                      <div className="col-span-4 min-w-0">
                        <div className="font-medium text-slate-800 truncate">
                          {unit.shortName}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {unit.tambon}
                        </div>
                      </div>
                      <input
                        type="text"
                        aria-label={`hospcode ${unit.shortName}`}
                        value={draft.hospcodes[unit.id] ?? unit.hospcode}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            hospcodes: { ...p.hospcodes, [unit.id]: e.target.value },
                          }))
                        }
                        className="col-span-3 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        aria-label={`เป้าฟันเทียม ${unit.shortName}`}
                        value={draft.manualDentureTargets[unit.id] ?? 0}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            manualDentureTargets: {
                              ...p.manualDentureTargets,
                              [unit.id]: Math.max(0, Number(e.target.value) || 0),
                            },
                          }))
                        }
                        className="col-span-3 rounded border border-slate-300 px-2 py-1 text-right font-mono text-xs tabular-nums"
                      />
                      <div className="col-span-2 flex items-center justify-end gap-1">
                        <button
                          type="button"
                          title="แก้ไขชื่อหน่วยบริการ"
                          aria-label={`แก้ไข ${unit.shortName}`}
                          onClick={() => {
                            if (isEditing) {
                              setEditingUnitId(null);
                            } else {
                              setEditingUnitId(unit.id);
                              setEditUnitName(unit.shortName);
                              setEditUnitTambon(unit.tambon);
                            }
                          }}
                          className={`rounded p-1 transition-colors ${
                            isEditing
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'text-slate-500 hover:bg-slate-100 hover:text-indigo-700'
                          }`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {isCustom && (
                          <button
                            type="button"
                            title="ลบหน่วยบริการนี้"
                            aria-label={`ลบ ${unit.shortName}`}
                            onClick={() => {
                              const nextHospcodes = { ...draft.hospcodes };
                              delete nextHospcodes[unit.id];
                              const nextTargets = { ...draft.manualDentureTargets };
                              delete nextTargets[unit.id];
                              const next: DashboardSettings = {
                                ...draft,
                                hospcodes: nextHospcodes,
                                manualDentureTargets: nextTargets,
                                customFacilities: (draft.customFacilities ?? []).filter(
                                  (f) => f.id !== unit.id,
                                ),
                              };
                              setDraft(next);
                              onSaveSettings(next);
                              setSavedNotice(true);
                            }}
                            className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing && (
                      <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2">
                        <input
                          type="text"
                          value={editUnitName}
                          onChange={(e) => setEditUnitName(e.target.value)}
                          placeholder="ชื่อหน่วยบริการ"
                          className="flex-1 min-w-[120px] rounded border border-slate-300 bg-white px-2 py-1 text-xs focus:border-indigo-500 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={editUnitTambon}
                          onChange={(e) => setEditUnitTambon(e.target.value)}
                          placeholder="ตำบล"
                          className="w-28 rounded border border-slate-300 bg-white px-2 py-1 text-xs focus:border-indigo-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const cleanName = editUnitName.trim();
                            if (!cleanName) return;
                            const next: DashboardSettings = isCustom
                              ? {
                                  ...draft,
                                  customFacilities: (draft.customFacilities ?? []).map((f) =>
                                    f.id === unit.id
                                      ? {
                                          ...f,
                                          shortName: cleanName,
                                          name: cleanName,
                                          tambon: editUnitTambon.trim() || f.tambon,
                                        }
                                      : f,
                                  ),
                                }
                              : {
                                  ...draft,
                                  facilityNameOverrides: {
                                    ...(draft.facilityNameOverrides ?? {}),
                                    [unit.id]: {
                                      shortName: cleanName,
                                      tambon: editUnitTambon.trim() || unit.tambon,
                                    },
                                  },
                                };
                            setDraft(next);
                            onSaveSettings(next);
                            setEditingUnitId(null);
                            setSavedNotice(true);
                          }}
                          className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-700"
                        >
                          <Check className="h-3 w-3" />
                          บันทึกชื่อ
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingUnitId(null)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    )}
                  </div>
                );
              });
            })()}
          </div>
        </div>
      </section>

      {/* 5. ศูนย์สำรองและแชร์ไฟล์ข้อมูลกลาง คปสอ.ดอนพุด (.json) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              สำรองและแชร์ข้อมูลทั้งหมดระหว่าง รพ.ดอนพุด – รพ.สต. (.json)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              รวมการตั้งค่า, รหัส Hospcode, แคช HDC, ข้อมูล HOSxP, ทะเบียนกลุ่มเป้าหมาย, นัดหมาย และสถานะแก้ Error Code 43 แฟ้มเป็นไฟล์เดียวเพื่อส่งต่อข้ามเครื่อง (เก็บในเบราว์เซอร์ 100% ปลอดภัยตาม PDPA)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setWorkspaceCounts(getWorkspaceSummaryCounts())}
            className="text-xs font-medium text-indigo-700 hover:underline whitespace-nowrap"
          >
            อัปเดตตัวนับข้อมูล
          </button>
        </div>

        {/* Live counts of local data inside browser */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="text-slate-500">แคช HDC / HOSxP</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
              {workspaceCounts.hdcYearsCount} ปีงบ / {workspaceCounts.hosxpYearsCount} ปีงบ
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="text-slate-500">รายชื่อนำเข้า / เพิ่มเอง</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
              {workspaceCounts.importedTargetsCount.toLocaleString()} /{' '}
              {workspaceCounts.customTargetsCount.toLocaleString()} ราย
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="text-slate-500">สถานะนัดหมายที่บันทึก</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
              {workspaceCounts.appointmentsCount.toLocaleString()} รายการ
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="text-slate-500">แก้ 43 แฟ้ม / Error บุคคล</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
              {workspaceCounts.resolvedAuditCount} / {workspaceCounts.resolvedPersonErrorsCount} รายการ
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor="backup-unit-name"
                className="block text-[11px] font-medium text-slate-600 mb-1"
              >
                ชื่อหน่วยผู้ส่งออกไฟล์
              </label>
              <input
                id="backup-unit-name"
                type="text"
                value={backupUnitName}
                onChange={(e) => setBackupUnitName(e.target.value)}
                placeholder="เช่น รพ.ดอนพุด หรือ รพ.สต.ไผ่หลิ่ว"
                className="w-52 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="text-[11px] font-medium text-slate-600 mb-1">
                โหมดการนำเข้าไฟล์ JSON
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-200/80 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                    importMode === 'merge'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  รวมข้อมูล (Merge)
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                    importMode === 'replace'
                      ? 'bg-white text-rose-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  เขียนทับทั้งหมด
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onSaveSettings(draft);
                const snapshot = buildWorkspaceSnapshot(backupUnitName);
                const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
                  type: 'application/json',
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                const safeUnit = backupUnitName.trim().replace(/\s+/g, '_') || 'donphut';
                a.href = url;
                a.download = `donphut_dental_backup_${safeUnit}_${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
                setBackupNotice({
                  ok: true,
                  message: `ส่งออกไฟล์สำรองข้อมูลทั้งหมดจาก "${snapshot.exportedByUnit}" เรียบร้อยแล้ว`,
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              ส่งออกข้อมูลทั้งหมด (.json)
            </button>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap">
              <Upload className="h-3.5 w-3.5" />
              นำเข้าไฟล์สำรอง (.json)
              <input
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const text = await file.text();
                    const parsed = JSON.parse(text) as unknown;
                    const res = applyWorkspaceSnapshotJson(parsed, importMode);
                    setBackupNotice({ ok: res.ok, message: res.message });
                    if (res.ok) {
                      setWorkspaceCounts(getWorkspaceSummaryCounts());
                      onReloadWorkspace?.();
                    }
                  } catch {
                    setBackupNotice({
                      ok: false,
                      message: 'ไม่สามารถอ่านไฟล์ JSON ได้ กรุณาตรวจสอบว่าเป็นไฟล์สำรองจากระบบนี้',
                    });
                  } finally {
                    e.target.value = '';
                  }
                }}
              />
            </label>
          </div>
        </div>

        {backupNotice && (
          <div
            className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              backupNotice.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {backupNotice.message}
          </div>
        )}

        <p className="text-[11px] text-slate-500">
          รองรับทั้งไฟล์สำรองข้อมูลเต็มรูปแบบและไฟล์ตั้งค่า (.json) รูปแบบเดิม · แนะนำใช้โหมด <strong>รวมข้อมูล (Merge)</strong> เมื่อรับไฟล์อัปเดตจาก รพ.สต. หลายแห่งมารวมที่เครื่องกลาง รพ.ดอนพุด
        </p>
      </section>
    </div>
  );
}
