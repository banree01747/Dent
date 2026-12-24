import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Database,
  Download,
  FileText,
  Menu,
  MessageSquareText,
  Printer,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AdminPanelView } from './components/AdminPanelView';
import { AlertCenterView, PreflightView } from './components/AlertsAndPreflightView';
import { DrilldownModal } from './components/DrilldownModal';
import { DualSourceReconcileView } from './components/DualSourceReconcileView';
import { ExecutiveSummaryView } from './components/ExecutiveSummaryView';
import { FacilityComparisonTable } from './components/FacilityComparisonTable';
import { HdcConnectionModal } from './components/HdcConnectionModal';
import { KpiCard } from './components/KpiCard';
import { LineSummaryModal } from './components/LineSummaryModal';
import { MonthlyChart } from './components/MonthlyChart';
import { RoundCountdownBar } from './components/RoundCountdownBar';
import { Sidebar } from './components/Sidebar';
import { SqlLibraryView } from './components/SqlLibraryView';
import { PpfsView, TargetsView } from './components/TargetsAndPpfsView';
import { ThreeYearTrendChart } from './components/ThreeYearTrendChart';
import {
  DENTAL_KPI_DEFINITIONS,
  DONPHUT_FACILITIES,
  FILE43_AUDIT_ITEMS,
  FILE43_PERSON_ERRORS,
  PPFS_ACTIVITIES,
  SAMPLE_TARGET_REGISTRY,
} from './data/donphutData';
import {
  AppointmentStatus,
  DashboardSettings,
  DataViewMode,
  DentalKpiComputed,
  EvaluationRound,
  File43AuditItem,
  File43PersonErrorRecord,
  FiscalYear,
  HdcSyncRecord,
  KpiFacilityMetric,
  NavSectionId,
  TargetPersonRecord,
} from './types/dental';
import {
  computeAlerts,
  computeFacilityGapRankings,
  computeKpis,
  computeMonthlyServices,
} from './utils/computeDashboard';
import { exportDentalExcelReport } from './utils/exportReport';
import {
  HdcConnectionMode,
  syncHdcBatchWithFallback,
} from './utils/hdcClient';
import {
  getDefaultSettings,
  getEffectiveFacilities,
  HdcCachedYearData,
  loadAdminHdcOverrides,
  loadAdminPpfsOverrides,
  loadCustomTargets,
  loadHdcCache,
  loadHosxpOverrides,
  loadImportedTargets,
  loadResolvedAuditIds,
  loadResolvedPersonErrorIds,
  loadSettings,
  loadTargetAppointments,
  loadUploadedAuditItems,
  loadUploadedPersonErrors,
  normalizeHdcRowsToFacilityMetrics,
  saveAdminHdcOverrides,
  saveAdminPpfsOverrides,
  saveCustomTargets,
  saveHdcCache,
  saveHosxpOverrides,
  saveImportedTargets,
  saveResolvedAuditIds,
  saveResolvedPersonErrorIds,
  saveSettings,
  saveTargetAppointments,
  saveUploadedAuditItems,
  saveUploadedPersonErrors,
  TargetAppointmentPatch,
} from './utils/hdcStorage';

const SECTION_META: Record<NavSectionId, { title: string; subtitle: string }> = {
  overview: {
    title: 'ภาพรวมตัวชี้วัด',
    subtitle: 'งานทันตสาธารณสุข คปสอ.ดอนพุด จังหวัดสระบุรี',
  },
  age_0_5: {
    title: 'ตัวชี้วัดกลุ่มเด็กปฐมวัย (0–5 ปี)',
    subtitle: 'ติดตามฟันดีไม่มีผุ การตรวจช่องปาก และทาฟลูออไรด์วาร์นิช',
  },
  age_6_12: {
    title: 'ตัวชี้วัดกลุ่มเด็กวัยเรียน (6–12 ปี)',
    subtitle: 'ติดตามฟันดีไม่มีผุ 12 ปี การเคลือบหลุมร่องฟัน และบริการทันตกรรม',
  },
  elderly: {
    title: 'ตัวชี้วัดกลุ่มผู้สูงอายุ',
    subtitle: 'ติดตามบริการใส่ฟันเทียมถอดได้เทียบเป้าจัดสรร คปสอ.ดอนพุด',
  },
  access: {
    title: 'การเข้าถึงบริการทันตกรรมทุกสิทธิ',
    subtitle: 'ติดตามอัตราการเข้าถึงบริการและคะแนนประเมินตามเกณฑ์ สปสช.',
  },
  targets: {
    title: 'กลุ่มเป้าหมายรายหมู่บ้านและนัดหมายติดตาม',
    subtitle: 'กรองตามหมู่บ้าน นัดหมายรายบุคคล ดาวน์โหลดเทมเพลต และนำเข้า CSV/Excel',
  },
  ppfs: {
    title: 'PPFS ทันตกรรม & วิเคราะห์ติด C (43 แฟ้ม)',
    subtitle: 'ติดตามการเบิกจ่าย สปสช. พร้อมวิเคราะห์สาเหตุติด C รายหัตถการ',
  },
  alerts: {
    title: 'ศูนย์แจ้งเตือนและจัดอันดับช่องว่างหน่วยบริการ',
    subtitle: 'จัดอันดับความเสี่ยงเทียบค่าเฉลี่ยอำเภอ เตือน 43 แฟ้มตกหล่น และตัวชี้วัดต่ำกว่าเกณฑ์',
  },
  executive: {
    title: 'รายงานสรุปผู้บริหาร (Executive Summary A4)',
    subtitle: 'สรุปภาพรวม คปสอ.ดอนพุด Error Code 01–50 พร้อมช่องลงนามผู้บริหารสำหรับพิมพ์ PDF',
  },
  sql_library: {
    title: 'คลังคำสั่ง SQL Query (HOSxP & JHCIS)',
    subtitle: 'คัดลอกคำสั่ง SQL ดึงข้อมูล 43 แฟ้มและกลุ่มเป้าหมายพร้อมคำอธิบายคอลัมน์',
  },
  preflight: {
    title: 'ตรวจก่อนใช้ & ตั้งค่าการเชื่อมต่อ HDC',
    subtitle: 'ค้นหาตาราง HDC จับคู่คอลัมน์ JSON กำหนดรหัสหน่วยบริการ และแชร์ไฟล์สำรองข้อมูลกลาง',
  },
  admin: {
    title: 'ผู้ดูแลระบบ (Admin)',
    subtitle: 'แก้ไขตัวเลขตัวชี้วัด ข้อมูล PPFS ทันตกรรม รหัสตาราง MOPH HDC และแก้ไข Error API',
  },
};

function formatThaiDateTime(date: Date): { dateStr: string; timeStr: string } {
  const days = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const months = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  const beYear = date.getFullYear() + 543;
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return {
    dateStr: `วัน${days[date.getDay()]}ที่ ${date.getDate()} ${months[date.getMonth()]} ${beYear}`,
    timeStr: `${hh}:${mm} น.`,
  };
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [viewMode, setViewMode] = useState<DataViewMode>('hdc');
  const [fiscalYear, setFiscalYear] = useState<FiscalYear>('2570');
  const [selectedFacility, setSelectedFacility] = useState<string>('cup-all');
  const [round, setRound] = useState<EvaluationRound>('round1');

  const [settings, setSettings] = useState<DashboardSettings>(() => loadSettings());
  const [hdcCache, setHdcCache] = useState<Partial<Record<FiscalYear, HdcCachedYearData>>>(
    () => loadHdcCache(),
  );
  const [hosxpOverrides, setHosxpOverrides] = useState<
    Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>>
  >(() => loadHosxpOverrides());
  const [adminHdcOverrides, setAdminHdcOverrides] = useState<
    Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>>
  >(() => loadAdminHdcOverrides());
  const [adminPpfsOverrides, setAdminPpfsOverrides] = useState(() =>
    loadAdminPpfsOverrides(),
  );
  const [importedTargets, setImportedTargets] = useState<TargetPersonRecord[]>(() =>
    loadImportedTargets(),
  );
  const [customTargets, setCustomTargets] = useState<TargetPersonRecord[]>(() =>
    loadCustomTargets(),
  );
  const [targetAppointments, setTargetAppointments] = useState<
    Record<string, TargetAppointmentPatch>
  >(() => loadTargetAppointments());
  const [resolvedAuditIds, setResolvedAuditIds] = useState<string[]>(() =>
    loadResolvedAuditIds(),
  );
  const [uploadedAuditItems, setUploadedAuditItems] = useState<File43AuditItem[]>(() =>
    loadUploadedAuditItems(),
  );
  const [uploadedPersonErrors, setUploadedPersonErrors] = useState<
    File43PersonErrorRecord[]
  >(() => loadUploadedPersonErrors());
  const [resolvedPersonErrorIds, setResolvedPersonErrorIds] = useState<string[]>(() =>
    loadResolvedPersonErrorIds(),
  );
  const [isUploadedAuditSource, setIsUploadedAuditSource] = useState<boolean>(
    () => loadUploadedAuditItems().length > 0 || loadUploadedPersonErrors().length > 0,
  );

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [hdcConnectionMode, setHdcConnectionMode] =
    useState<HdcConnectionMode | null>(null);
  const [hdcStatusModalOpen, setHdcStatusModalOpen] = useState(false);
  const [drilldownState, setDrilldownState] = useState<{
    kpi: DentalKpiComputed;
    mode: 'all' | 'pending';
  } | null>(null);
  const [lineModalOpen, setLineModalOpen] = useState(false);

  const activePpfsActivities = adminPpfsOverrides ?? PPFS_ACTIVITIES;

  const handleReloadWorkspace = () => {
    setSettings(loadSettings());
    setHdcCache(loadHdcCache());
    setHosxpOverrides(loadHosxpOverrides());
    setAdminHdcOverrides(loadAdminHdcOverrides());
    setAdminPpfsOverrides(loadAdminPpfsOverrides());
    setImportedTargets(loadImportedTargets());
    setCustomTargets(loadCustomTargets());
    setTargetAppointments(loadTargetAppointments());
    setResolvedAuditIds(loadResolvedAuditIds());
    const nextUploadedAudits = loadUploadedAuditItems();
    const nextUploadedPersonErrors = loadUploadedPersonErrors();
    setUploadedAuditItems(nextUploadedAudits);
    setUploadedPersonErrors(nextUploadedPersonErrors);
    setIsUploadedAuditSource(
      nextUploadedAudits.length > 0 || nextUploadedPersonErrors.length > 0,
    );
    setResolvedPersonErrorIds(loadResolvedPersonErrorIds());
  };

  const [nowDate, setNowDate] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNowDate(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const allTargets = useMemo(() => {
    const base = importedTargets.length > 0 ? importedTargets : SAMPLE_TARGET_REGISTRY;
    const combined = [...customTargets, ...base];
    return combined.map((item) => {
      const patch = targetAppointments[item.id];
      return patch ? { ...item, ...patch } : item;
    });
  }, [importedTargets, customTargets, targetAppointments]);

  const activeAuditItems = isUploadedAuditSource
    ? uploadedAuditItems
    : FILE43_AUDIT_ITEMS;

  const activePersonErrorRecords = isUploadedAuditSource
    ? uploadedPersonErrors
    : FILE43_PERSON_ERRORS;

  const handleUploadAuditItems = (
    items: File43AuditItem[],
    personErrors: File43PersonErrorRecord[] = [],
  ) => {
    setUploadedAuditItems(items);
    setUploadedPersonErrors(personErrors);
    setIsUploadedAuditSource(true);
    saveUploadedAuditItems(items);
    saveUploadedPersonErrors(personErrors);
  };

  const handleClearUploadedAudit = () => {
    setUploadedAuditItems([]);
    setUploadedPersonErrors([]);
    setIsUploadedAuditSource(false);
    saveUploadedAuditItems([]);
    saveUploadedPersonErrors([]);
  };

  const handleTogglePersonErrorResolved = (id: string) => {
    const next = resolvedPersonErrorIds.includes(id)
      ? resolvedPersonErrorIds.filter((item) => item !== id)
      : [...resolvedPersonErrorIds, id];
    setResolvedPersonErrorIds(next);
    saveResolvedPersonErrorIds(next);
  };

  const computedKpis = useMemo(
    () =>
      computeKpis({
        fiscalYear,
        selectedFacility,
        round,
        viewMode,
        settings,
        hdcCache,
        hosxpOverrides,
        adminHdcOverrides,
      }),
    [
      fiscalYear,
      selectedFacility,
      round,
      viewMode,
      settings,
      hdcCache,
      hosxpOverrides,
      adminHdcOverrides,
    ],
  );

  const facilityRankings = useMemo(
    () =>
      computeFacilityGapRankings({
        kpis: computedKpis,
        settings,
      }),
    [computedKpis, settings],
  );

  const monthlyServices = useMemo(
    () =>
      computeMonthlyServices({
        fiscalYear,
        selectedFacility,
      }),
    [fiscalYear, selectedFacility],
  );

  const alerts = useMemo(
    () =>
      computeAlerts({
        kpis: computedKpis,
        round,
        acknowledgedIds: settings.acknowledgedAlerts,
        lastSyncStatus: settings.lastSyncStatus,
      }),
    [computedKpis, round, settings.acknowledgedAlerts, settings.lastSyncStatus],
  );

  const unacknowledgedAlerts = useMemo(
    () => alerts.filter((a) => !a.acknowledged),
    [alerts],
  );

  const passedCount = useMemo(
    () => computedKpis.filter((k) => k.status === 'passed').length,
    [computedKpis],
  );

  const effectiveFacilities = useMemo(
    () => getEffectiveFacilities(settings),
    [settings],
  );

  const scopeLabel = useMemo(() => {
    if (selectedFacility === 'cup-all') return 'คปสอ.ดอนพุด (ทั้งหมด)';
    return (
      effectiveFacilities.find((f) => f.id === selectedFacility)?.shortName ??
      'คปสอ.ดอนพุด'
    );
  }, [selectedFacility, effectiveFacilities]);

  const handleSyncHdc = async () => {
    setIsSyncing(true);
    setSyncMessage(null);
    setLastSyncError(null);
    try {
      const mappings = DENTAL_KPI_DEFINITIONS.map((k) => ({
        kpiId: k.id,
        tableName: settings.tableMappings[k.id] ?? k.defaultTableName,
      }));
      const hospcodes = Object.values(settings.hospcodes);

      const data = await syncHdcBatchWithFallback({
        year: fiscalYear,
        province: settings.provinceCode,
        district: settings.districtCode,
        hospcodes,
        mappings,
      });

      setHdcConnectionMode(data.connectionMode);

      const syncRecords: HdcSyncRecord[] = data.results.map((r) => ({
        kpiId: r.kpiId,
        tableName: r.tableName,
        ok: r.ok,
        status: r.status,
        totalProvinceRecords: r.totalProvinceRecords,
        donphutRecordsCount: r.donphutRecords.length,
        fetchedAt: data.fetchedAt,
        error: r.error,
      }));

      const parsedMetrics: Record<string, KpiFacilityMetric[]> = {};
      let liveTablesWithRows = 0;

      for (const r of data.results) {
        if (r.ok && r.donphutRecords.length > 0) {
          liveTablesWithRows += 1;
          const normalized = normalizeHdcRowsToFacilityMetrics(
            r.donphutRecords,
            settings.hospcodes,
            settings.columnMappings[r.kpiId],
          );
          if (normalized && normalized.some((m) => m.denominator > 0)) {
            parsedMetrics[r.kpiId] = normalized;
          }
        }
      }

      const nextCache: Partial<Record<FiscalYear, HdcCachedYearData>> = {
        ...hdcCache,
        [fiscalYear]: {
          fetchedAt: data.fetchedAt,
          syncRecords,
          parsedMetrics,
        },
      };
      setHdcCache(nextCache);
      saveHdcCache(nextCache);

      const anyApiOk = data.results.some((r) => r.ok);
      const allApiOk = data.results.length > 0 && data.results.every((r) => r.ok);
      const nextStatus: DashboardSettings['lastSyncStatus'] =
        allApiOk && liveTablesWithRows > 0
          ? 'connected'
          : anyApiOk
            ? 'partial'
            : 'fallback';

      const nextSettings: DashboardSettings = {
        ...settings,
        lastSyncAt: data.fetchedAt,
        lastSyncStatus: nextStatus,
      };
      setSettings(nextSettings);
      saveSettings(nextSettings);

      const modeText =
        data.connectionMode === 'direct_browser'
          ? ' (เชื่อมต่อตรงจากเบราว์เซอร์)'
          : '';

      if (allApiOk && liveTablesWithRows > 0) {
        setSyncMessage(
          `ซิงค์ข้อมูล HDC ปีงบ ${fiscalYear} สำเร็จทั้งหมด (${liveTablesWithRows} ตารางพบข้อมูล อ.ดอนพุด)${modeText}`,
        );
      } else if (liveTablesWithRows > 0) {
        const failedCount = data.results.filter((r) => !r.ok).length;
        setSyncMessage(
          `เชื่อมต่อ MOPH HDC สำเร็จ${modeText}: ดึงข้อมูล อ.ดอนพุด ได้ ${liveTablesWithRows} ตาราง` +
            (failedCount > 0
              ? ` (อีก ${failedCount} ตารางยังไม่พบชื่อตารางบน Open Data — คลิกสถานะ HDC เพื่อดูรายละเอียด)`
              : ''),
        );
      } else if (anyApiOk) {
        setSyncMessage(
          `เชื่อมต่อ MOPH HDC Open Data สำเร็จ${modeText} แต่ยังไม่มีแถวข้อมูลตรงกับรหัส อ.ดอนพุด (${settings.districtCode}) ในปีงบ ${fiscalYear} — ระบบแสดงข้อมูลฐานอ้างอิงให้ตรวจสอบต่อ`,
        );
      } else {
        setSyncMessage(
          'เซิร์ฟเวอร์ MOPH HDC Open Data ไม่ตอบสนองในขณะนี้ — ระบบใช้ข้อมูลแคช/ฐานอ้างอิง คปสอ.ดอนพุด อัตโนมัติ',
        );
      }
    } catch (err) {
      const errDetail =
        err instanceof Error ? err.message : 'ไม่สามารถติดต่อเซิร์ฟเวอร์ Proxy / MOPH HDC Open Data ได้';
      setLastSyncError(errDetail);
      const nextSettings: DashboardSettings = {
        ...settings,
        lastSyncAt: new Date().toISOString(),
        lastSyncStatus: 'fallback',
      };
      setSettings(nextSettings);
      saveSettings(nextSettings);
      setSyncMessage(
        'ไม่สามารถเชื่อมต่อ MOPH HDC Open Data ได้ชั่วคราว — ใช้ข้อมูลฐานอ้างอิง คปสอ.ดอนพุด',
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveSettings = (next: DashboardSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleResetSettings = () => {
    const def = getDefaultSettings();
    setSettings(def);
    saveSettings(def);
  };

  const handleAcknowledgeAlert = (id: string) => {
    if (settings.acknowledgedAlerts.includes(id)) return;
    const next: DashboardSettings = {
      ...settings,
      acknowledgedAlerts: [...settings.acknowledgedAlerts, id],
    };
    handleSaveSettings(next);
  };

  const handleToggleAuditResolved = (id: string) => {
    const next = resolvedAuditIds.includes(id)
      ? resolvedAuditIds.filter((item) => item !== id)
      : [...resolvedAuditIds, id];
    setResolvedAuditIds(next);
    saveResolvedAuditIds(next);
  };

  const handleUpdateTargetAppointment = (
    id: string,
    patch: { appointmentDate?: string; appointmentStatus?: AppointmentStatus },
  ) => {
    const existing = targetAppointments[id] ?? {};
    const next = {
      ...targetAppointments,
      [id]: { ...existing, ...patch },
    };
    setTargetAppointments(next);
    saveTargetAppointments(next);
  };

  const handleExportExcel = () => {
    exportDentalExcelReport({
      fiscalYear,
      roundLabel: round === 'round1' ? 'รอบ 1 (มี.ค.)' : 'รอบ 2 (มิ.ย.)',
      scopeLabel,
      kpis: computedKpis,
      facilities: DONPHUT_FACILITIES,
      alerts,
      ppfs: activePpfsActivities,
      targets: allTargets,
    });
  };

  const { dateStr, timeStr } = formatThaiDateTime(nowDate);
  const currentMeta = SECTION_META[activeSection];
  const currentSyncRecords = hdcCache[fiscalYear]?.syncRecords ?? [];
  const syncErrorCount = currentSyncRecords.filter((r) => !r.ok).length;

  const filteredKpisForSection = useMemo(() => {
    if (activeSection === 'age_0_5') {
      return computedKpis.filter((k) => k.group === '0-5');
    }
    if (activeSection === 'age_6_12') {
      return computedKpis.filter((k) => k.group === '6-12');
    }
    if (activeSection === 'elderly') {
      return computedKpis.filter((k) => k.group === 'elderly');
    }
    if (activeSection === 'access') {
      return computedKpis.filter((k) => k.group === 'access');
    }
    return computedKpis;
  }, [activeSection, computedKpis]);

  const showFilterBar =
    activeSection === 'overview' ||
    activeSection === 'age_0_5' ||
    activeSection === 'age_6_12' ||
    activeSection === 'elderly' ||
    activeSection === 'access' ||
    activeSection === 'ppfs' ||
    activeSection === 'targets' ||
    activeSection === 'executive';

  const totalMissing43 = computedKpis.reduce(
    (s, k) => s + Math.max(0, k.missingInHdc),
    0,
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        unacknowledgedAlertsCount={unacknowledgedAlerts.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6 lg:px-8 space-y-5">
          {activeSection !== 'executive' && (
            <div className="hidden print-only border-b border-slate-300 pb-3 mb-4">
              <div className="text-lg font-bold text-slate-900">
                รายงานสรุปตัวชี้วัดงานทันตสาธารณสุข คปสอ.ดอนพุด จังหวัดสระบุรี
              </div>
              <div className="mt-1 text-xs text-slate-600">
                ปีงบประมาณ {fiscalYear} · {round === 'round1' ? 'เป้ารอบ 1 (มี.ค.)' : 'เป้ารอบ 2 (มิ.ย.)'} · ขอบเขต: {scopeLabel} · พิมพ์เมื่อ {dateStr} {timeStr}
              </div>
            </div>
          )}

          {/* Top Header */}
          <header className="no-print flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="mt-0.5 rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
                aria-label="เปิดเมนู"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  {currentMeta.title}
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  {currentMeta.subtitle} · {dateStr} {timeStr}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setHdcStatusModalOpen(true)}
                    title="คลิกเพื่อดูรายละเอียดการเชื่อมต่อ HDC และคำแนะนำการแก้ไข"
                    className={`inline-flex items-center gap-1.5 font-medium hover:underline whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isSyncing
                        ? 'text-indigo-700'
                        : settings.lastSyncStatus === 'connected'
                          ? 'text-emerald-700'
                          : settings.lastSyncStatus === 'partial'
                            ? 'text-amber-700'
                            : settings.lastSyncStatus === 'fallback'
                              ? 'text-rose-700'
                              : 'text-slate-600'
                    }`}
                  >
                    {isSyncing ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                    ) : settings.lastSyncStatus === 'connected' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : settings.lastSyncStatus === 'partial' ? (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : settings.lastSyncStatus === 'fallback' ? (
                      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {isSyncing
                        ? 'HDC: กำลังเชื่อมต่อข้อมูล...'
                        : settings.lastSyncStatus === 'connected'
                          ? 'HDC: เชื่อมต่อแล้ว'
                          : settings.lastSyncStatus === 'partial'
                            ? `HDC: เชื่อมต่อบางส่วน${syncErrorCount > 0 ? ` (พบ ${syncErrorCount} error)` : ' (ไม่พบแถว อ.ดอนพุด บางตาราง)'}`
                            : settings.lastSyncStatus === 'fallback'
                              ? `HDC: เชื่อมต่อไม่ได้${syncErrorCount > 0 ? ` (พบ ${syncErrorCount} error)` : ' (ใช้ข้อมูลสำรอง)'}`
                              : 'HDC: ยังไม่ได้ซิงค์ (แสดงข้อมูลฐานอ้างอิง)'}
                    </span>
                  </button>
                  {settings.lastSyncAt && !isSyncing && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums whitespace-nowrap">
                        อัปเดตล่าสุด{' '}
                        {new Date(settings.lastSyncAt).toLocaleTimeString('th-TH', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        น.
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSyncHdc}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                />
                {isSyncing ? 'กำลังซิงค์...' : 'ซิงค์ HDC'}
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('executive')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <FileText className="h-3.5 w-3.5" />
                สรุปผู้บริหาร A4
              </button>
              <button
                type="button"
                onClick={() => setLineModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap"
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                สรุปส่ง LINE
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                ส่งออก Excel
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                พิมพ์ PDF
              </button>
            </div>
          </header>

          {/* Sync Status Notice */}
          {syncMessage && (
            <div className="no-print flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs text-indigo-900">
              <span>{syncMessage}</span>
              <button
                type="button"
                onClick={() => setSyncMessage(null)}
                className="font-medium underline shrink-0"
              >
                ปิด
              </button>
            </div>
          )}

          {/* On-Dashboard Alert Banner */}
          {activeSection === 'overview' && unacknowledgedAlerts.length > 0 && (
            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  พบ <strong className="font-mono tabular-nums">{unacknowledgedAlerts.length}</strong>{' '}
                  ประเด็นแจ้งเตือน (ตกหล่น 43 แฟ้ม {totalMissing43} ราย · หน่วยเสี่ยงสูงสุดอันดับ 1:{' '}
                  <strong>{facilityRankings[0]?.shortName}</strong>)
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode('reconcile')}
                  className="font-semibold text-rose-800 underline hover:text-rose-950"
                >
                  เทียบสองฐาน HOSxP–HDC
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('alerts')}
                  className="inline-flex items-center gap-1 font-semibold text-amber-900 underline hover:text-amber-950"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  อันดับความเสี่ยง & แจ้งเตือน
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('preflight')}
                  className="font-semibold text-indigo-700 underline hover:text-indigo-900"
                >
                  ตรวจก่อนใช้
                </button>
              </div>
            </div>
          )}

          {/* Filter Toolbar */}
          {showFilterBar && (
            <div className="no-print flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(
                  [
                    ['hdc', 'HDC'],
                    ['hosxp', 'HOSxP'],
                    ['reconcile', 'เทียบสองฐาน'],
                    ['compare_units', 'เทียบราย รพ.สต.'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setViewMode(mode);
                      if (
                        activeSection !== 'overview' &&
                        mode === 'reconcile'
                      ) {
                        setActiveSection('overview');
                      }
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      viewMode === mode
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(['2570', '2569', '2568'] as FiscalYear[]).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setFiscalYear(yr)}
                    className={`rounded-md px-2.5 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                      fiscalYear === yr
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {yr === '2570' ? `ปีงบ ${yr}` : yr}
                  </button>
                ))}
              </div>

              <select
                value={selectedFacility}
                onChange={(e) => setSelectedFacility(e.target.value)}
                aria-label="เลือกหน่วยบริการใน คปสอ.ดอนพุด"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                <option value="cup-all">ภาพรวม คปสอ.ดอนพุด (ทุกหน่วย)</option>
                {effectiveFacilities.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.shortName} ({unit.hospcode})
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setRound('round1')}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    round === 'round1'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  เป้ารอบ 1 (มี.ค.)
                </button>
                <button
                  type="button"
                  onClick={() => setRound('round2')}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    round === 'round2'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  เป้ารอบ 2 (มิ.ย.)
                </button>
              </div>
            </div>
          )}

          {/* Main Active Content */}
          {activeSection === 'overview' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  ถึงเป้า{round === 'round1' ? 'รอบ 1' : 'รอบ 2'} แล้ว{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {passedCount}
                  </strong>{' '}
                  จาก{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {computedKpis.length}
                  </strong>{' '}
                  ตัวชี้วัด · แหล่งข้อมูล:{' '}
                  <strong className="text-slate-900">
                    {viewMode === 'hosxp'
                      ? 'HOSxP / JHCIS'
                      : viewMode === 'reconcile'
                        ? 'เทียบสองฐาน HOSxP vs HDC'
                        : 'MOPH HDC Open Data'}
                  </strong>{' '}
                  · ขอบเขต: <strong className="text-slate-900">{scopeLabel}</strong>
                </span>
                <span className="font-mono text-slate-500">
                  {settings.lastSyncAt
                    ? `ซิงค์ HDC ล่าสุด: ${new Date(settings.lastSyncAt).toLocaleTimeString('th-TH')}`
                    : 'ใช้ข้อมูลฐานอ้างอิง คปสอ.ดอนพุด (กดซิงค์ HDC เพื่ออัปเดต)'}
                </span>
              </div>

              <RoundCountdownBar
                fiscalYear={fiscalYear}
                round={round}
                scopeLabel={scopeLabel}
                kpis={computedKpis}
                nowDate={nowDate}
                onSelectKpi={(kpi) => setDrilldownState({ kpi, mode: 'pending' })}
              />

              {viewMode === 'reconcile' ? (
                <DualSourceReconcileView
                  kpis={computedKpis}
                  fiscalYear={fiscalYear}
                  hospcodes={settings.hospcodes}
                  selectedFacility={selectedFacility}
                  auditItems={activeAuditItems}
                  resolvedAuditIds={resolvedAuditIds}
                  onToggleAuditResolved={handleToggleAuditResolved}
                  hasHosxpOverrides={Boolean(hosxpOverrides[fiscalYear])}
                  isUploadedAuditSource={isUploadedAuditSource}
                  onUploadAuditItems={handleUploadAuditItems}
                  onClearUploadedAudit={handleClearUploadedAudit}
                  onImportHosxpSummary={(parsed) => {
                    const next = { ...hosxpOverrides, [fiscalYear]: parsed };
                    setHosxpOverrides(next);
                    saveHosxpOverrides(next);
                  }}
                  onClearHosxpOverrides={() => {
                    const next = { ...hosxpOverrides };
                    delete next[fiscalYear];
                    setHosxpOverrides(next);
                    saveHosxpOverrides(next);
                  }}
                />
              ) : viewMode === 'compare_units' ? (
                <FacilityComparisonTable
                  kpis={computedKpis}
                  onSelectUnit={(id) => {
                    setSelectedFacility(id);
                    setViewMode('hdc');
                  }}
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {computedKpis.map((kpi) => (
                    <KpiCard
                      key={kpi.id}
                      kpi={kpi}
                      viewMode={viewMode}
                      onOpenBreakdown={(item, mode) =>
                        setDrilldownState({ kpi: item, mode })
                      }
                      onEditManualTarget={
                        kpi.hasManualTarget
                          ? () => setActiveSection('preflight')
                          : undefined
                      }
                    />
                  ))}
                </div>
              )}

              <MonthlyChart
                data={monthlyServices}
                fiscalYear={fiscalYear}
                scopeLabel={scopeLabel}
              />

              <ThreeYearTrendChart
                selectedFacility={selectedFacility}
                scopeLabel={scopeLabel}
                round={round}
                viewMode={viewMode}
                settings={settings}
                hdcCache={hdcCache}
                hosxpOverrides={hosxpOverrides}
              />
            </div>
          )}

          {(activeSection === 'age_0_5' ||
            activeSection === 'age_6_12' ||
            activeSection === 'elderly' ||
            activeSection === 'access') && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {filteredKpisForSection.map((kpi) => (
                  <KpiCard
                    key={kpi.id}
                    kpi={kpi}
                    viewMode={viewMode}
                    onOpenBreakdown={(item, mode) =>
                      setDrilldownState({ kpi: item, mode })
                    }
                    onEditManualTarget={
                      kpi.hasManualTarget
                        ? () => setActiveSection('preflight')
                        : undefined
                    }
                  />
                ))}
              </div>

              <FacilityComparisonTable
                kpis={filteredKpisForSection}
                onSelectUnit={(id) => setSelectedFacility(id)}
              />
            </div>
          )}

          {activeSection === 'targets' && (
            <TargetsView
              targets={allTargets}
              selectedFacility={selectedFacility}
              onImportTargets={(records) => {
                setImportedTargets(records);
                saveImportedTargets(records);
                setTargetAppointments({});
                saveTargetAppointments({});
              }}
              onAddTargetPerson={(person) => {
                const next = [person, ...customTargets];
                setCustomTargets(next);
                saveCustomTargets(next);
              }}
              onToggleReceived={(id) => {
                const current =
                  allTargets.find((t) => t.id === id)?.received ?? false;
                const nextReceived = !current;
                const existing = targetAppointments[id] ?? {};
                const next = {
                  ...targetAppointments,
                  [id]: {
                    ...existing,
                    received: nextReceived,
                    appointmentStatus: nextReceived
                      ? ('completed' as const)
                      : existing.appointmentDate
                        ? ('scheduled' as const)
                        : ('unscheduled' as const),
                  },
                };
                setTargetAppointments(next);
                saveTargetAppointments(next);
              }}
              onUpdateAppointment={handleUpdateTargetAppointment}
              onClearImported={() => {
                setImportedTargets([]);
                saveImportedTargets([]);
                setCustomTargets([]);
                saveCustomTargets([]);
                setTargetAppointments({});
                saveTargetAppointments({});
              }}
            />
          )}

          {activeSection === 'ppfs' && (
            <PpfsView
              activities={activePpfsActivities}
              selectedFacility={selectedFacility}
              auditItems={activeAuditItems}
              resolvedAuditIds={resolvedAuditIds}
              onToggleAuditResolved={handleToggleAuditResolved}
              personErrorRecords={activePersonErrorRecords}
              resolvedPersonErrorIds={resolvedPersonErrorIds}
              onTogglePersonErrorResolved={handleTogglePersonErrorResolved}
              hospcodes={settings.hospcodes}
              isUploadedAuditSource={isUploadedAuditSource}
              onUploadAuditItems={handleUploadAuditItems}
              onClearUploadedAudit={handleClearUploadedAudit}
            />
          )}

          {activeSection === 'alerts' && (
            <AlertCenterView
              alerts={alerts}
              rankings={facilityRankings}
              onAcknowledgeAlert={handleAcknowledgeAlert}
              onSelectFacility={(facilityId) => {
                setSelectedFacility(facilityId);
                setActiveSection('overview');
                setViewMode('hdc');
              }}
              onNavigateToTargets={() => setActiveSection('targets')}
              onNavigateToPreflight={() => setActiveSection('preflight')}
            />
          )}

          {activeSection === 'executive' && (
            <ExecutiveSummaryView
              fiscalYear={fiscalYear}
              round={round}
              scopeLabel={scopeLabel}
              dateStr={dateStr}
              kpis={computedKpis}
              rankings={facilityRankings}
              ppfs={activePpfsActivities}
              selectedFacility={selectedFacility}
              personErrorRecords={activePersonErrorRecords}
              resolvedPersonErrorIds={resolvedPersonErrorIds}
              onOpenLineSummary={() => setLineModalOpen(true)}
            />
          )}

          {activeSection === 'sql_library' && (
            <SqlLibraryView
              onNavigateToSection={(section, openReconcile) => {
                setActiveSection(section);
                if (openReconcile) {
                  setViewMode('reconcile');
                }
              }}
            />
          )}

          {activeSection === 'preflight' && (
            <PreflightView
              settings={settings}
              fiscalYear={fiscalYear}
              syncRecords={currentSyncRecords}
              isSyncing={isSyncing}
              onSyncHdc={handleSyncHdc}
              onSaveSettings={handleSaveSettings}
              onResetDefaults={handleResetSettings}
              onReloadWorkspace={handleReloadWorkspace}
              onOpenAdmin={() => setActiveSection('admin')}
            />
          )}

          {activeSection === 'admin' && (
            <AdminPanelView
              fiscalYear={fiscalYear}
              settings={settings}
              syncRecords={currentSyncRecords}
              isSyncing={isSyncing}
              hdcCache={hdcCache}
              hosxpOverrides={hosxpOverrides}
              adminHdcOverrides={adminHdcOverrides}
              ppfsActivities={activePpfsActivities}
              hasPpfsOverrides={Boolean(adminPpfsOverrides)}
              onSyncHdc={handleSyncHdc}
              onSaveSettings={handleSaveSettings}
              onSaveAdminHdcOverride={(yr, kpiId, rows) => {
                const next = {
                  ...adminHdcOverrides,
                  [yr]: { ...(adminHdcOverrides[yr] ?? {}), [kpiId]: rows },
                };
                setAdminHdcOverrides(next);
                saveAdminHdcOverrides(next);
              }}
              onSaveHosxpOverride={(yr, kpiId, rows) => {
                const next = {
                  ...hosxpOverrides,
                  [yr]: { ...(hosxpOverrides[yr] ?? {}), [kpiId]: rows },
                };
                setHosxpOverrides(next);
                saveHosxpOverrides(next);
              }}
              onResetKpiOverride={(yr, source, kpiId) => {
                if (source === 'hdc') {
                  const next = { ...adminHdcOverrides };
                  if (kpiId && next[yr]) {
                    const copyYear = { ...next[yr] };
                    delete copyYear[kpiId];
                    next[yr] = copyYear;
                  } else {
                    delete next[yr];
                  }
                  setAdminHdcOverrides(next);
                  saveAdminHdcOverrides(next);
                } else {
                  const next = { ...hosxpOverrides };
                  if (kpiId && next[yr]) {
                    const copyYear = { ...next[yr] };
                    delete copyYear[kpiId];
                    next[yr] = copyYear;
                  } else {
                    delete next[yr];
                  }
                  setHosxpOverrides(next);
                  saveHosxpOverrides(next);
                }
              }}
              onSavePpfsOverrides={(next) => {
                setAdminPpfsOverrides(next);
                saveAdminPpfsOverrides(next);
              }}
              onResetPpfsOverrides={() => {
                setAdminPpfsOverrides(null);
                saveAdminPpfsOverrides(null);
              }}
            />
          )}
        </div>
      </main>

      <DrilldownModal
        kpi={drilldownState?.kpi ?? null}
        mode={drilldownState?.mode ?? 'all'}
        targets={allTargets}
        onClose={() => setDrilldownState(null)}
        onGoToTargets={() => {
          setDrilldownState(null);
          setActiveSection('targets');
        }}
      />

      <LineSummaryModal
        open={lineModalOpen}
        onClose={() => setLineModalOpen(false)}
        fiscalYear={fiscalYear}
        round={round}
        scopeLabel={scopeLabel}
        selectedFacility={selectedFacility}
        dateStr={dateStr}
        nowDate={nowDate}
        kpis={computedKpis}
        rankings={facilityRankings}
        ppfs={activePpfsActivities}
        personErrorRecords={activePersonErrorRecords}
        resolvedPersonErrorIds={resolvedPersonErrorIds}
      />

      <HdcConnectionModal
        open={hdcStatusModalOpen}
        onClose={() => setHdcStatusModalOpen(false)}
        settings={settings}
        fiscalYear={fiscalYear}
        syncRecords={currentSyncRecords}
        isSyncing={isSyncing}
        lastSyncError={lastSyncError}
        connectionMode={hdcConnectionMode}
        onSyncHdc={handleSyncHdc}
        onOpenPreflight={() => setActiveSection('preflight')}
        onOpenAdmin={() => setActiveSection('admin')}
      />
    </div>
  );
}
