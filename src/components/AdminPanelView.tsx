import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Unlock,
  Wrench,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  BASELINE_HOSXP_METRICS,
  BASELINE_KPI_METRICS,
  DENTAL_KPI_DEFINITIONS,
  DONPHUT_FACILITIES,
  PPFS_ACTIVITIES,
} from '../data/donphutData';
import {
  DashboardSettings,
  FiscalYear,
  HdcSyncRecord,
  KpiFacilityMetric,
  PpfsActivityItem,
} from '../types/dental';
import {
  DEFAULT_ADMIN_PIN,
  HdcCachedYearData,
  loadAdminPin,
  saveAdminPin,
} from '../utils/hdcStorage';

interface AdminPanelViewProps {
  fiscalYear: FiscalYear;
  settings: DashboardSettings;
  syncRecords: HdcSyncRecord[];
  isSyncing: boolean;
  hdcCache: Partial<Record<FiscalYear, HdcCachedYearData>>;
  hosxpOverrides: Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>>;
  adminHdcOverrides: Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>>;
  ppfsActivities: PpfsActivityItem[];
  hasPpfsOverrides: boolean;
  onSyncHdc: () => void;
  onSaveSettings: (next: DashboardSettings) => void;
  onSaveAdminHdcOverride: (
    year: FiscalYear,
    kpiId: string,
    rows: KpiFacilityMetric[],
  ) => void;
  onSaveHosxpOverride: (
    year: FiscalYear,
    kpiId: string,
    rows: KpiFacilityMetric[],
  ) => void;
  onResetKpiOverride: (
    year: FiscalYear,
    source: 'hdc' | 'hosxp',
    kpiId?: string,
  ) => void;
  onSavePpfsOverrides: (next: PpfsActivityItem[]) => void;
  onResetPpfsOverrides: () => void;
}

type AdminTab = 'hdc_fix' | 'kpi_editor' | 'ppfs_editor' | 'pin';

export function AdminPanelView({
  fiscalYear,
  settings,
  syncRecords,
  isSyncing,
  hdcCache,
  hosxpOverrides,
  adminHdcOverrides,
  ppfsActivities,
  hasPpfsOverrides,
  onSyncHdc,
  onSaveSettings,
  onSaveAdminHdcOverride,
  onSaveHosxpOverride,
  onResetKpiOverride,
  onSavePpfsOverrides,
  onResetPpfsOverrides,
}: AdminPanelViewProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('hdc_fix');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Tab: HDC Fix
  const [draftSettings, setDraftSettings] = useState<DashboardSettings>(settings);
  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  // Tab: KPI Editor
  const [editYear, setEditYear] = useState<FiscalYear>(fiscalYear);
  const [editSource, setEditSource] = useState<'hdc' | 'hosxp'>('hdc');
  const [editKpiId, setEditKpiId] = useState<string>(DENTAL_KPI_DEFINITIONS[0].id);
  const [kpiRowsDraft, setKpiRowsDraft] = useState<KpiFacilityMetric[]>([]);

  useEffect(() => {
    const baseYear =
      editSource === 'hdc'
        ? (adminHdcOverrides[editYear]?.[editKpiId] ??
          hdcCache[editYear]?.parsedMetrics?.[editKpiId] ??
          BASELINE_KPI_METRICS[editYear][editKpiId] ??
          [])
        : (hosxpOverrides[editYear]?.[editKpiId] ??
          BASELINE_HOSXP_METRICS[editYear][editKpiId] ??
          []);

    setKpiRowsDraft(
      DONPHUT_FACILITIES.map((unit) => {
        const found = baseYear.find((r) => r.facilityId === unit.id);
        return {
          facilityId: unit.id,
          numerator: found?.numerator ?? 0,
          denominator: found?.denominator ?? 0,
          subValueA: found?.subValueA,
          subValueB: found?.subValueB,
        };
      }),
    );
  }, [editYear, editSource, editKpiId, adminHdcOverrides, hosxpOverrides, hdcCache]);

  // Tab: PPFS Editor
  const [ppfsDraft, setPpfsDraft] = useState<PpfsActivityItem[]>(ppfsActivities);
  const [selectedPpfsId, setSelectedPpfsId] = useState<string>(
    ppfsActivities[0]?.id ?? PPFS_ACTIVITIES[0]?.id ?? '',
  );

  useEffect(() => {
    setPpfsDraft(ppfsActivities.map((a) => ({ ...a, facilityCounts: { ...a.facilityCounts } })));
  }, [ppfsActivities]);

  // Tab: Change PIN
  const [currentPinField, setCurrentPinField] = useState('');
  const [newPinField, setNewPinField] = useState('');
  const [confirmPinField, setConfirmPinField] = useState('');

  const showToast = (text: string, ok = true) => {
    setNotice({ ok, text });
    setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const handleUnlock = (e: FormEvent) => {
    e.preventDefault();
    const realPin = loadAdminPin();
    if (pinInput.trim() === realPin) {
      setUnlocked(true);
      setPinError(null);
      setPinInput('');
    } else {
      setPinError(`รหัส PIN ไม่ถูกต้อง (ค่าเริ่มต้นคือ ${DEFAULT_ADMIN_PIN} หากยังไม่เคยเปลี่ยน)`);
    }
  };

  const handleApplyVerifiedTables = () => {
    const next: DashboardSettings = {
      ...draftSettings,
      provinceCode: '19',
      districtCode: '1907',
      tableMappings: {
        ...draftSettings.tableMappings,
        caries_free_0_5: 's_dental_caries_free',
        caries_free_12: 's_dental_12',
      },
    };
    setDraftSettings(next);
    onSaveSettings(next);
    showToast(
      'อัปเดตรหัสอำเภอดอนพุด (1907) และตาราง MOPH ที่ยืนยันใช้งานได้จริง (s_dental_caries_free, s_dental_12) แล้ว',
    );
  };

  const activeKpiDef = useMemo(
    () => DENTAL_KPI_DEFINITIONS.find((k) => k.id === editKpiId) ?? DENTAL_KPI_DEFINITIONS[0],
    [editKpiId],
  );

  const activePpfsItem = useMemo(
    () => ppfsDraft.find((a) => a.id === selectedPpfsId) ?? ppfsDraft[0],
    [ppfsDraft, selectedPpfsId],
  );

  const errorSyncCount = useMemo(
    () => syncRecords.filter((r) => !r.ok).length,
    [syncRecords],
  );

  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md py-8">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                เข้าสู่โหมดผู้ดูแลระบบ (Admin)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                ใช้สำหรับแก้ไขตัวเลขตัวชี้วัด ข้อมูล PPFS ทันตกรรม รหัสตาราง HDC และแก้ไขข้อผิดพลาด HTTP 400 / 429
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlock} className="space-y-3">
            <div>
              <label
                htmlFor="admin-pin-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                รหัสผ่านผู้ดูแลระบบ (PIN ภายในเครื่อง)
              </label>
              <input
                id="admin-pin-input"
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="กรอกรหัส PIN เช่น 1907"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tracking-widest focus:border-indigo-500 focus:outline-none"
                autoFocus
              />
            </div>

            {pinError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {pinError}
              </div>
            )}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
            >
              <Unlock className="h-4 w-4" />
              ปลดล็อกโหมดผู้ดูแลระบบ
            </button>
          </form>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] text-slate-600 leading-relaxed">
            <strong>หมายเหตุ:</strong> รหัส PIN เริ่มต้นคือ{' '}
            <span className="font-mono font-semibold text-slate-900">{DEFAULT_ADMIN_PIN}</span>{' '}
            (รหัสอำเภอดอนพุด จ.สระบุรี) ระบบล็อกนี้ทำงานภายในเบราว์เซอร์เครื่องนี้เพื่อป้องกันการแก้ไขข้อมูลโดยไม่ได้ตั้งใจ
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Admin Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-indigo-700 shrink-0" />
          <div className="text-xs text-indigo-950">
            <span className="font-semibold">โหมดผู้ดูแลระบบเปิดใช้งานอยู่</span>
            <span className="mx-2 text-indigo-300">·</span>
            <span>
              ข้อมูลที่แก้ไขจะถูกบันทึกในเบราว์เซอร์ทันที และส่งออกร่วมกับไฟล์สำรอง JSON ได้
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setUnlocked(false)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs font-medium text-indigo-800 hover:bg-indigo-50 whitespace-nowrap"
        >
          <Lock className="h-3.5 w-3.5" />
          ล็อกกลับเป็นผู้ใช้ทั่วไป
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5">
        {(
          [
            [
              'hdc_fix',
              errorSyncCount > 0
                ? `แก้ Error HDC & ตั้งค่า (${errorSyncCount})`
                : 'แก้ Error HDC & ตั้งค่า',
            ],
            ['kpi_editor', 'แก้ไขตัวเลข KPI รายหน่วย'],
            ['ppfs_editor', 'แก้ไขข้อมูล PPFS / อัตราจ่าย'],
            ['pin', 'เปลี่ยนรหัส PIN'],
          ] as Array<[AdminTab, string]>
        ).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === tab
                ? 'bg-indigo-600 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
            notice.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* TAB 1: Fix MOPH HDC HTTP 400/429 & Table Mappings */}
      {activeTab === 'hdc_fix' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Wrench className="h-4 w-4 text-indigo-600" />
                เครื่องมือแก้ไข Error HTTP 400 / 429 ของ MOPH HDC Open Data
              </h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed max-w-3xl">
                สาเหตุที่พบ <strong>HTTP 400</strong> คือเซิร์ฟเวอร์ MOPH ตอบกลับว่า{' '}
                <em>&ldquo;ไม่พบรายงานที่ร้องขอ&rdquo;</em> เนื่องจากชื่อตารางเดิมบางตัวไม่มีอยู่จริงบน{' '}
                <span className="font-mono">opendata.moph.go.th</span> ปัจจุบันตารางที่ยืนยันเชื่อมต่อได้จริงคือ{' '}
                <span className="font-mono font-semibold text-emerald-700">s_dental_caries_free</span>{' '}
                และ <span className="font-mono font-semibold text-emerald-700">s_dental_12</span>{' '}
                ส่วนรหัสอำเภอดอนพุด จ.สระบุรี ใน HDC คือ{' '}
                <span className="font-mono font-semibold text-slate-900">1907</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleApplyVerifiedTables}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                ใช้ค่า MOPH ที่ยืนยันแล้ว (1907)
              </button>
              <button
                type="button"
                onClick={onSyncHdc}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                {isSyncing ? 'กำลังซิงค์...' : 'ทดสอบซิงค์ใหม่'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:max-w-md">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                รหัสจังหวัด (สระบุรี)
              </label>
              <input
                type="text"
                value={draftSettings.provinceCode}
                onChange={(e) =>
                  setDraftSettings((p) => ({ ...p, provinceCode: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                รหัสอำเภอดอนพุด (มาตรฐาน: 1907)
              </label>
              <input
                type="text"
                value={draftSettings.districtCode}
                onChange={(e) =>
                  setDraftSettings((p) => ({ ...p, districtCode: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-3 py-2.5">ตัวชี้วัด</th>
                  <th className="px-3 py-2.5">tableName (แก้ไขได้)</th>
                  <th className="px-3 py-2.5">สถานะล่าสุด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {DENTAL_KPI_DEFINITIONS.map((kpi) => {
                  const rec = syncRecords.find((r) => r.kpiId === kpi.id);
                  return (
                    <tr key={kpi.id}>
                      <td className="px-3 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                        {kpi.title}
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={draftSettings.tableMappings[kpi.id] ?? kpi.defaultTableName}
                          onChange={(e) =>
                            setDraftSettings((p) => ({
                              ...p,
                              tableMappings: {
                                ...p.tableMappings,
                                [kpi.id]: e.target.value,
                              },
                            }))
                          }
                          className="w-full max-w-[260px] rounded border border-slate-300 px-2.5 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        {!rec ? (
                          <span className="text-slate-500">ยังไม่ทดสอบ</span>
                        ) : rec.ok ? (
                          <span className="font-medium text-emerald-700">
                            สำเร็จ ({rec.donphutRecordsCount} แถว อ.ดอนพุด /{' '}
                            {rec.totalProvinceRecords} แถวทั้งจังหวัด)
                          </span>
                        ) : (
                          <span className="text-rose-700">{rec.error}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                onSaveSettings(draftSettings);
                showToast('บันทึกการตั้งค่าตาราง HDC และรหัสพื้นที่เรียบร้อยแล้ว');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Save className="h-3.5 w-3.5" />
              บันทึกการแก้ไขตั้งค่า HDC
            </button>
          </div>
        </section>
      )}

      {/* TAB 2: Edit KPI Numbers */}
      {activeTab === 'kpi_editor' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                แก้ไขตัวเลขตัวชี้วัดรายหน่วยบริการ (Override)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                กรอกผลงาน (Numerator) และเป้าหมาย (Denominator) จริงของแต่ละหน่วยบริการ เพื่อแสดงผลแทนค่าที่ยังไม่มีบน MOPH Open Data
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onResetKpiOverride(editYear, editSource, editKpiId);
                showToast(`รีเซ็ตค่า "${activeKpiDef.title}" (${editSource.toUpperCase()}) กลับเป็นค่าตั้งต้นแล้ว`);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              คืนค่าตัวชี้วัดนี้
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">ปีงบประมาณ</label>
              <select
                value={editYear}
                onChange={(e) => setEditYear(e.target.value as FiscalYear)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                <option value="2570">ปีงบประมาณ 2570</option>
                <option value="2569">ปีงบประมาณ 2569</option>
                <option value="2568">ปีงบประมาณ 2568</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">แหล่งข้อมูลที่จะแก้</label>
              <select
                value={editSource}
                onChange={(e) => setEditSource(e.target.value as 'hdc' | 'hosxp')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                <option value="hdc">ข้อมูลฝั่ง HDC (แสดงในหน้าหลัก)</option>
                <option value="hosxp">ข้อมูลฝั่ง HOSxP / JHCIS</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">ตัวชี้วัด</label>
              <select
                value={editKpiId}
                onChange={(e) => setEditKpiId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                {DENTAL_KPI_DEFINITIONS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-4 py-2.5">หน่วยบริการ</th>
                  <th className="px-3 py-2.5 text-right">ผลงาน (Numerator)</th>
                  <th className="px-3 py-2.5 text-right">เป้าหมาย (Denominator)</th>
                  <th className="px-4 py-2.5 text-right">ร้อยละคำนวณ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {DONPHUT_FACILITIES.map((unit) => {
                  const row = kpiRowsDraft.find((r) => r.facilityId === unit.id) ?? {
                    facilityId: unit.id,
                    numerator: 0,
                    denominator: 0,
                  };
                  const pct = row.denominator > 0 ? (row.numerator / row.denominator) * 100 : 0;
                  return (
                    <tr key={unit.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{unit.shortName}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {settings.hospcodes[unit.id] ?? unit.hospcode}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          value={row.numerator}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setKpiRowsDraft((prev) =>
                              prev.map((item) =>
                                item.facilityId === unit.id
                                  ? { ...item, numerator: val }
                                  : item,
                              ),
                            );
                          }}
                          className="w-28 rounded border border-slate-300 px-2.5 py-1 text-right font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          value={row.denominator}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setKpiRowsDraft((prev) =>
                              prev.map((item) =>
                                item.facilityId === unit.id
                                  ? { ...item, denominator: val }
                                  : item,
                              ),
                            );
                          }}
                          className="w-28 rounded border border-slate-300 px-2.5 py-1 text-right font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {pct.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              {activeKpiDef.hasManualTarget
                ? 'หมายเหตุ: ตัวชี้วัดฟันเทียมผู้สูงอายุใช้เป้าจัดสรรจากหน้าตั้งค่าหลัก'
                : 'เมื่อกดบันทึก ตัวเลขจะอัปเดตทันทีในหน้าภาพรวม, กราฟเทียบหน่วย, รายงาน A4 และสรุป LINE'}
            </span>
            <button
              type="button"
              onClick={() => {
                if (editSource === 'hdc') {
                  onSaveAdminHdcOverride(editYear, editKpiId, kpiRowsDraft);
                } else {
                  onSaveHosxpOverride(editYear, editKpiId, kpiRowsDraft);
                }
                showToast(
                  `บันทึกตัวเลข "${activeKpiDef.title}" (${editSource.toUpperCase()} ปีงบ ${editYear}) เรียบร้อยแล้ว`,
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Save className="h-3.5 w-3.5" />
              บันทึกตัวเลขตัวชี้วัด
            </button>
          </div>
        </section>
      )}

      {/* TAB 3: Edit PPFS Activities */}
      {activeTab === 'ppfs_editor' && activePpfsItem && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                แก้ไขข้อมูล PPFS ทันตกรรมและอัตราจ่าย (สปสช.)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                ปรับอัตราจ่ายต่อครั้ง และตัวเลขเบิกได้ / เป้าหมาย / ติด C รายหน่วยบริการ ข้อมูลจะคำนวณใหม่ในหน้า PPFS และรายงานทันที
              </p>
            </div>
            {hasPpfsOverrides && (
              <button
                type="button"
                onClick={() => {
                  onResetPpfsOverrides();
                  showToast('คืนค่าข้อมูล PPFS กลับเป็นค่าตั้งต้นเรียบร้อยแล้ว');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                คืนค่าเริ่มต้นทั้งหมด
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                เลือกกิจกรรม PPFS
              </label>
              <select
                value={selectedPpfsId}
                onChange={(e) => setSelectedPpfsId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                {ppfsDraft.map((act) => (
                  <option key={act.id} value={act.id}>
                    {act.code} · {act.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                อัตราจ่าย (บาท / ครั้ง)
              </label>
              <input
                type="number"
                min={0}
                value={activePpfsItem.unitPriceBaht}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  setPpfsDraft((prev) =>
                    prev.map((a) =>
                      a.id === activePpfsItem.id ? { ...a, unitPriceBaht: val } : a,
                    ),
                  );
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-right tabular-nums"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="px-4 py-2.5">หน่วยบริการ</th>
                  <th className="px-3 py-2.5 text-right">เบิกได้ (ครั้ง)</th>
                  <th className="px-3 py-2.5 text-right">เป้าหมาย (ครั้ง)</th>
                  <th className="px-3 py-2.5 text-right">ติด C (รายการ)</th>
                  <th className="px-4 py-2.5 text-right">เบิกได้สุทธิ (฿)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {DONPHUT_FACILITIES.map((unit) => {
                  const c = activePpfsItem.facilityCounts[unit.id] ?? {
                    claimed: 0,
                    target: 0,
                    rejected: 0,
                  };
                  const netBaht =
                    Math.max(0, c.claimed - c.rejected) * activePpfsItem.unitPriceBaht;
                  const updateField = (
                    field: 'claimed' | 'target' | 'rejected',
                    value: number,
                  ) => {
                    setPpfsDraft((prev) =>
                      prev.map((act) =>
                        act.id === activePpfsItem.id
                          ? {
                              ...act,
                              facilityCounts: {
                                ...act.facilityCounts,
                                [unit.id]: { ...c, [field]: Math.max(0, value) },
                              },
                            }
                          : act,
                      ),
                    );
                  };

                  return (
                    <tr key={unit.id}>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {unit.shortName}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          value={c.claimed}
                          onChange={(e) => updateField('claimed', Number(e.target.value) || 0)}
                          className="w-24 rounded border border-slate-300 px-2 py-1 text-right font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          value={c.target}
                          onChange={(e) => updateField('target', Number(e.target.value) || 0)}
                          className="w-24 rounded border border-slate-300 px-2 py-1 text-right font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          value={c.rejected}
                          onChange={(e) => updateField('rejected', Number(e.target.value) || 0)}
                          className="w-24 rounded border border-slate-300 px-2 py-1 text-right font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        {netBaht.toLocaleString()} ฿
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                onSavePpfsOverrides(ppfsDraft);
                showToast('บันทึกข้อมูล PPFS และอัตราจ่ายเรียบร้อยแล้ว');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Save className="h-3.5 w-3.5" />
              บันทึกข้อมูล PPFS
            </button>
          </div>
        </section>
      )}

      {/* TAB 4: Change Admin PIN */}
      {activeTab === 'pin' && (
        <section className="max-w-md rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">
              เปลี่ยนรหัส PIN ผู้ดูแลระบบ
            </h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (currentPinField.trim() !== loadAdminPin()) {
                showToast('รหัส PIN ปัจจุบันไม่ถูกต้อง', false);
                return;
              }
              if (newPinField.trim().length < 4) {
                showToast('รหัส PIN ใหม่ต้องมีอย่างน้อย 4 ตัวอักษรหรือตัวเลข', false);
                return;
              }
              if (newPinField.trim() !== confirmPinField.trim()) {
                showToast('ยืนยันรหัส PIN ใหม่ไม่ตรงกัน', false);
                return;
              }
              saveAdminPin(newPinField.trim());
              setCurrentPinField('');
              setNewPinField('');
              setConfirmPinField('');
              showToast('เปลี่ยนรหัส PIN ผู้ดูแลระบบเรียบร้อยแล้ว');
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                รหัส PIN ปัจจุบัน
              </label>
              <input
                type="password"
                value={currentPinField}
                onChange={(e) => setCurrentPinField(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                รหัส PIN ใหม่ (อย่างน้อย 4 หลัก)
              </label>
              <input
                type="password"
                value={newPinField}
                onChange={(e) => setNewPinField(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                ยืนยันรหัส PIN ใหม่
              </label>
              <input
                type="password"
                value={confirmPinField}
                onChange={(e) => setConfirmPinField(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Save className="h-3.5 w-3.5" />
              บันทึกรหัส PIN ใหม่
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
