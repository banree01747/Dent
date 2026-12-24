import {
  DEFAULT_MANUAL_DENTURE_TARGETS,
  DENTAL_KPI_DEFINITIONS,
  DONPHUT_FACILITIES,
} from '../data/donphutData';
import {
  AppointmentStatus,
  DashboardSettings,
  FacilityUnit,
  File43AuditItem,
  File43PersonErrorRecord,
  FiscalYear,
  HdcColumnMapping,
  HdcSyncRecord,
  KpiFacilityMetric,
  PpfsActivityItem,
  TargetPersonRecord,
} from '../types/dental';

const SETTINGS_KEY = 'donphut_dental_settings_v2';
const HDC_CACHE_KEY = 'donphut_dental_hdc_cache_v2';
const HOSXP_IMPORT_KEY = 'donphut_dental_hosxp_import_v1';
const IMPORTED_TARGETS_KEY = 'donphut_dental_imported_targets_v1';
const CUSTOM_TARGETS_KEY = 'donphut_dental_custom_targets_v1';
const TARGET_APPT_KEY = 'donphut_dental_target_appointments_v1';
const AUDIT_RESOLVED_KEY = 'donphut_dental_audit43_resolved_v1';
const UPLOADED_AUDIT_KEY = 'donphut_dental_uploaded_audit43_v1';
const UPLOADED_PERSON_ERRORS_KEY = 'donphut_dental_uploaded_person_err43_v1';
const RESOLVED_PERSON_ERRORS_KEY = 'donphut_dental_resolved_person_err43_v1';
const ADMIN_HDC_OVERRIDES_KEY = 'donphut_dental_admin_hdc_overrides_v1';
const ADMIN_PPFS_OVERRIDES_KEY = 'donphut_dental_admin_ppfs_overrides_v1';
const ADMIN_PIN_KEY = 'donphut_dental_admin_pin_v1';
export const DEFAULT_ADMIN_PIN = '1907';

export function getDefaultColumnMapping(kpiId: string): HdcColumnMapping {
  return {
    hospcodeField: 'hospcode',
    numeratorField: kpiId === 'access_all_rights' ? 'visit' : 'result',
    denominatorField: 'target',
    subAField: kpiId.startsWith('caries_free') ? 'result' : undefined,
    subBField: kpiId.startsWith('caries_free') ? 'caries' : undefined,
  };
}

export function getDefaultSettings(): DashboardSettings {
  const hospcodes: Record<string, string> = {};
  for (const unit of DONPHUT_FACILITIES) {
    hospcodes[unit.id] = unit.hospcode;
  }

  const tableMappings: Record<string, string> = {};
  const columnMappings: Record<string, HdcColumnMapping> = {};
  for (const kpi of DENTAL_KPI_DEFINITIONS) {
    tableMappings[kpi.id] = kpi.defaultTableName;
    columnMappings[kpi.id] = getDefaultColumnMapping(kpi.id);
  }

  return {
    provinceCode: '19',
    districtCode: '1907',
    hospcodes,
    tableMappings,
    columnMappings,
    manualDentureTargets: { ...DEFAULT_MANUAL_DENTURE_TARGETS },
    acknowledgedAlerts: [],
    lastSyncAt: null,
    lastSyncStatus: 'idle',
  };
}

export function loadSettings(): DashboardSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return getDefaultSettings();
    const parsed = JSON.parse(raw) as Partial<DashboardSettings>;
    const def = getDefaultSettings();
    return {
      ...def,
      ...parsed,
      hospcodes: { ...def.hospcodes, ...(parsed.hospcodes ?? {}) },
      tableMappings: { ...def.tableMappings, ...(parsed.tableMappings ?? {}) },
      columnMappings: { ...def.columnMappings, ...(parsed.columnMappings ?? {}) },
      manualDentureTargets: {
        ...def.manualDentureTargets,
        ...(parsed.manualDentureTargets ?? {}),
      },
      customFacilities: Array.isArray(parsed.customFacilities)
        ? parsed.customFacilities
        : [],
      facilityNameOverrides:
        parsed.facilityNameOverrides && typeof parsed.facilityNameOverrides === 'object'
          ? parsed.facilityNameOverrides
          : {},
      acknowledgedAlerts: Array.isArray(parsed.acknowledgedAlerts)
        ? parsed.acknowledgedAlerts
        : [],
    };
  } catch {
    return getDefaultSettings();
  }
}

export function saveSettings(settings: DashboardSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota failures
  }
}

export interface HdcCachedYearData {
  fetchedAt: string;
  syncRecords: HdcSyncRecord[];
  parsedMetrics: Record<string, KpiFacilityMetric[]>;
}

export function loadHdcCache(): Partial<Record<FiscalYear, HdcCachedYearData>> {
  try {
    const raw = localStorage.getItem(HDC_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<Record<FiscalYear, HdcCachedYearData>>;
  } catch {
    return {};
  }
}

export function saveHdcCache(cache: Partial<Record<FiscalYear, HdcCachedYearData>>): void {
  try {
    localStorage.setItem(HDC_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

export function loadHosxpOverrides(): Partial<
  Record<FiscalYear, Record<string, KpiFacilityMetric[]>>
> {
  try {
    const raw = localStorage.getItem(HOSXP_IMPORT_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<
      Record<FiscalYear, Record<string, KpiFacilityMetric[]>>
    >;
  } catch {
    return {};
  }
}

export function saveHosxpOverrides(
  data: Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>>,
): void {
  try {
    localStorage.setItem(HOSXP_IMPORT_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function loadImportedTargets(): TargetPersonRecord[] {
  try {
    const raw = localStorage.getItem(IMPORTED_TARGETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TargetPersonRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveImportedTargets(records: TargetPersonRecord[]): void {
  try {
    localStorage.setItem(IMPORTED_TARGETS_KEY, JSON.stringify(records));
  } catch {
    // ignore
  }
}

export interface TargetAppointmentPatch {
  received?: boolean;
  appointmentDate?: string;
  appointmentStatus?: AppointmentStatus;
}

export function loadTargetAppointments(): Record<string, TargetAppointmentPatch> {
  try {
    const raw = localStorage.getItem(TARGET_APPT_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, TargetAppointmentPatch>;
  } catch {
    return {};
  }
}

export function saveTargetAppointments(
  data: Record<string, TargetAppointmentPatch>,
): void {
  try {
    localStorage.setItem(TARGET_APPT_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function loadResolvedAuditIds(): string[] {
  try {
    const raw = localStorage.getItem(AUDIT_RESOLVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

export function saveResolvedAuditIds(ids: string[]): void {
  try {
    localStorage.setItem(AUDIT_RESOLVED_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

export function loadCustomTargets(): TargetPersonRecord[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TARGETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TargetPersonRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomTargets(records: TargetPersonRecord[]): void {
  try {
    localStorage.setItem(CUSTOM_TARGETS_KEY, JSON.stringify(records));
  } catch {
    // ignore
  }
}

export function loadUploadedAuditItems(): File43AuditItem[] {
  try {
    const raw = localStorage.getItem(UPLOADED_AUDIT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as File43AuditItem[]) : [];
  } catch {
    return [];
  }
}

export function saveUploadedAuditItems(items: File43AuditItem[]): void {
  try {
    localStorage.setItem(UPLOADED_AUDIT_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadUploadedPersonErrors(): File43PersonErrorRecord[] {
  try {
    const raw = localStorage.getItem(UPLOADED_PERSON_ERRORS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as File43PersonErrorRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveUploadedPersonErrors(items: File43PersonErrorRecord[]): void {
  try {
    localStorage.setItem(UPLOADED_PERSON_ERRORS_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadResolvedPersonErrorIds(): string[] {
  try {
    const raw = localStorage.getItem(RESOLVED_PERSON_ERRORS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

export function saveResolvedPersonErrorIds(ids: string[]): void {
  try {
    localStorage.setItem(RESOLVED_PERSON_ERRORS_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

// แปลงผลลัพธ์จาก MOPH HDC Open Data API ตามคอลัมน์ที่ผู้ใช้จับคู่ไว้
export function normalizeHdcRowsToFacilityMetrics(
  rows: Array<Record<string, unknown>>,
  hospcodesMap: Record<string, string>,
  columnMapping?: HdcColumnMapping,
): KpiFacilityMetric[] | null {
  if (!Array.isArray(rows) || rows.length === 0) return null;

  const reverseHospMap = new Map<string, string>();
  for (const [unitId, code] of Object.entries(hospcodesMap)) {
    reverseHospMap.set(code.trim(), unitId);
  }

  const hospKey = columnMapping?.hospcodeField?.trim() || 'hospcode';
  const numKey = columnMapping?.numeratorField?.trim() || 'result';
  const denKey = columnMapping?.denominatorField?.trim() || 'target';

  const aggregated = new Map<string, KpiFacilityMetric>();

  const resolveFacilityIdByArea = (hosp: string, areacode: string): string | undefined => {
    const direct = reverseHospMap.get(hosp);
    if (direct) return direct;
    // รองรับรหัสหน่วยบริการจริงบน MOPH Open Data ในเขต อ.ดอนพุด (1907)
    if (areacode.startsWith('190701')) {
      return hosp === '10812' ? '10812' : '04321';
    }
    if (areacode.startsWith('190702')) return '04322';
    if (areacode.startsWith('190703')) return '04323';
    if (areacode.startsWith('190704')) return '04324';
    return undefined;
  };

  for (const row of rows) {
    const hosp = String(row[hospKey] ?? row.hospcode ?? '').trim();
    const area = String(row.areacode ?? row.ampurcode ?? row.tamboncode ?? '').trim();
    const unitId = resolveFacilityIdByArea(hosp, area);
    if (!unitId) continue;

    const rawDen =
      row[denKey] ?? row.target ?? row.b_target ?? row.total ?? row.pop;
    const rawNum =
      row[numKey] ?? row.result ?? row.a_result ?? row.patient ?? row.visit;
    const targetVal = Number(rawDen ?? 0);
    const resultVal = Number(rawNum ?? 0);

    if (Number.isNaN(targetVal) && Number.isNaN(resultVal)) continue;

    const existing = aggregated.get(unitId) ?? {
      facilityId: unitId,
      numerator: 0,
      denominator: 0,
    };

    existing.numerator += Number.isFinite(resultVal) ? resultVal : 0;
    existing.denominator += Number.isFinite(targetVal) ? targetVal : 0;

    if (columnMapping?.subAField && row[columnMapping.subAField] !== undefined) {
      const a = Number(row[columnMapping.subAField]);
      if (Number.isFinite(a)) existing.subValueA = (existing.subValueA ?? 0) + a;
    }
    if (columnMapping?.subBField && row[columnMapping.subBField] !== undefined) {
      const b = Number(row[columnMapping.subBField]);
      if (Number.isFinite(b)) existing.subValueB = (existing.subValueB ?? 0) + b;
    }

    aggregated.set(unitId, existing);
  }

  if (aggregated.size === 0) return null;
  return Array.from(aggregated.values());
}

export interface WorkspaceSnapshot {
  schema: 'donphut-dental-workspace-v1';
  profile: 'donphut-dental-cup-workspace';
  exportedAt: string;
  exportedByUnit: string;
  data: {
    settings: DashboardSettings;
    hdcCache: Partial<Record<FiscalYear, HdcCachedYearData>>;
    hosxpOverrides: Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>>;
    adminHdcOverrides?: Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>>;
    adminPpfsOverrides?: PpfsActivityItem[] | null;
    importedTargets: TargetPersonRecord[];
    customTargets: TargetPersonRecord[];
    targetAppointments: Record<string, TargetAppointmentPatch>;
    resolvedAuditIds: string[];
    uploadedAuditItems: File43AuditItem[];
    uploadedPersonErrors: File43PersonErrorRecord[];
    resolvedPersonErrorIds: string[];
  };
}

export function loadAdminPin(): string {
  try {
    const raw = localStorage.getItem(ADMIN_PIN_KEY);
    return raw && raw.trim().length >= 4 ? raw.trim() : DEFAULT_ADMIN_PIN;
  } catch {
    return DEFAULT_ADMIN_PIN;
  }
}

export function saveAdminPin(pin: string): void {
  try {
    localStorage.setItem(ADMIN_PIN_KEY, pin.trim());
  } catch {
    // ignore
  }
}

export function loadAdminHdcOverrides(): Partial<
  Record<FiscalYear, Record<string, KpiFacilityMetric[]>>
> {
  try {
    const raw = localStorage.getItem(ADMIN_HDC_OVERRIDES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<
      Record<FiscalYear, Record<string, KpiFacilityMetric[]>>
    >;
  } catch {
    return {};
  }
}

export function saveAdminHdcOverrides(
  data: Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>>,
): void {
  try {
    localStorage.setItem(ADMIN_HDC_OVERRIDES_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function loadAdminPpfsOverrides(): PpfsActivityItem[] | null {
  try {
    const raw = localStorage.getItem(ADMIN_PPFS_OVERRIDES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PpfsActivityItem[]) : null;
  } catch {
    return null;
  }
}

export function saveAdminPpfsOverrides(items: PpfsActivityItem[] | null): void {
  try {
    if (!items) {
      localStorage.removeItem(ADMIN_PPFS_OVERRIDES_KEY);
    } else {
      localStorage.setItem(ADMIN_PPFS_OVERRIDES_KEY, JSON.stringify(items));
    }
  } catch {
    // ignore
  }
}

export interface WorkspaceSummaryCounts {
  hdcYearsCount: number;
  hosxpYearsCount: number;
  importedTargetsCount: number;
  customTargetsCount: number;
  appointmentsCount: number;
  resolvedAuditCount: number;
  uploadedAuditCount: number;
  uploadedPersonErrorsCount: number;
  resolvedPersonErrorsCount: number;
}

export function getWorkspaceSummaryCounts(): WorkspaceSummaryCounts {
  return {
    hdcYearsCount: Object.keys(loadHdcCache()).length,
    hosxpYearsCount: Object.keys(loadHosxpOverrides()).length,
    importedTargetsCount: loadImportedTargets().length,
    customTargetsCount: loadCustomTargets().length,
    appointmentsCount: Object.keys(loadTargetAppointments()).length,
    resolvedAuditCount: loadResolvedAuditIds().length,
    uploadedAuditCount: loadUploadedAuditItems().length,
    uploadedPersonErrorsCount: loadUploadedPersonErrors().length,
    resolvedPersonErrorsCount: loadResolvedPersonErrorIds().length,
  };
}

export function buildWorkspaceSnapshot(
  exportedByUnit = 'คปสอ.ดอนพุด',
): WorkspaceSnapshot {
  return {
    schema: 'donphut-dental-workspace-v1',
    profile: 'donphut-dental-cup-workspace',
    exportedAt: new Date().toISOString(),
    exportedByUnit: exportedByUnit.trim() || 'คปสอ.ดอนพุด',
    data: {
      settings: loadSettings(),
      hdcCache: loadHdcCache(),
      hosxpOverrides: loadHosxpOverrides(),
      adminHdcOverrides: loadAdminHdcOverrides(),
      adminPpfsOverrides: loadAdminPpfsOverrides(),
      importedTargets: loadImportedTargets(),
      customTargets: loadCustomTargets(),
      targetAppointments: loadTargetAppointments(),
      resolvedAuditIds: loadResolvedAuditIds(),
      uploadedAuditItems: loadUploadedAuditItems(),
      uploadedPersonErrors: loadUploadedPersonErrors(),
      resolvedPersonErrorIds: loadResolvedPersonErrorIds(),
    },
  };
}

function mergeById<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of current) {
    if (item && typeof item.id === 'string') {
      map.set(item.id, item);
    }
  }
  for (const item of incoming) {
    if (item && typeof item.id === 'string') {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

function mergeUniqueStrings(current: string[], incoming: string[]): string[] {
  return Array.from(new Set([...current, ...incoming].filter((v) => typeof v === 'string')));
}

export interface WorkspaceImportResult {
  ok: boolean;
  kind: 'workspace' | 'settings_only';
  mode: 'merge' | 'replace';
  exportedAt?: string;
  exportedByUnit?: string;
  message: string;
}

export function applyWorkspaceSnapshotJson(
  rawJson: unknown,
  mode: 'merge' | 'replace',
): WorkspaceImportResult {
  if (!rawJson || typeof rawJson !== 'object') {
    return {
      ok: false,
      kind: 'settings_only',
      mode,
      message: 'โครงสร้างไฟล์ JSON ไม่ถูกต้อง',
    };
  }

  const parsed = rawJson as Partial<WorkspaceSnapshot> & {
    settings?: Partial<DashboardSettings>;
  };
  const defSettings = getDefaultSettings();
  const currentSettings = loadSettings();

  // Backward compatibility: older settings-only JSON profile
  if (!parsed.data) {
    const incomingSettings = (parsed.settings ?? parsed) as Partial<DashboardSettings>;
    if (
      !incomingSettings.hospcodes &&
      !incomingSettings.tableMappings &&
      !incomingSettings.provinceCode
    ) {
      return {
        ok: false,
        kind: 'settings_only',
        mode,
        message: 'ไม่พบข้อมูลการตั้งค่าหรือไฟล์สำรอง คปสอ.ดอนพุด ในไฟล์นี้',
      };
    }
    const base = mode === 'replace' ? defSettings : currentSettings;
    const nextSettings: DashboardSettings = {
      ...base,
      ...incomingSettings,
      hospcodes: { ...base.hospcodes, ...(incomingSettings.hospcodes ?? {}) },
      tableMappings: { ...base.tableMappings, ...(incomingSettings.tableMappings ?? {}) },
      columnMappings: { ...base.columnMappings, ...(incomingSettings.columnMappings ?? {}) },
      manualDentureTargets: {
        ...base.manualDentureTargets,
        ...(incomingSettings.manualDentureTargets ?? {}),
      },
      acknowledgedAlerts:
        mode === 'replace'
          ? Array.isArray(incomingSettings.acknowledgedAlerts)
            ? incomingSettings.acknowledgedAlerts
            : []
          : mergeUniqueStrings(
              currentSettings.acknowledgedAlerts,
              Array.isArray(incomingSettings.acknowledgedAlerts)
                ? incomingSettings.acknowledgedAlerts
                : [],
            ),
    };
    saveSettings(nextSettings);
    return {
      ok: true,
      kind: 'settings_only',
      mode,
      exportedAt: parsed.exportedAt,
      message:
        'นำเข้าไฟล์การตั้งค่า (.json รูปแบบเดิม) เรียบร้อยแล้ว — อัปเดตรหัสหน่วยบริการ ตาราง HDC และเป้าจัดสรรแล้ว',
    };
  }

  const d = parsed.data;
  const incomingSettings = d.settings ?? {};
  const baseSettings = mode === 'replace' ? defSettings : currentSettings;
  const nextSettings: DashboardSettings = {
    ...baseSettings,
    ...incomingSettings,
    hospcodes: { ...baseSettings.hospcodes, ...(incomingSettings.hospcodes ?? {}) },
    tableMappings: {
      ...baseSettings.tableMappings,
      ...(incomingSettings.tableMappings ?? {}),
    },
    columnMappings: {
      ...baseSettings.columnMappings,
      ...(incomingSettings.columnMappings ?? {}),
    },
    manualDentureTargets: {
      ...baseSettings.manualDentureTargets,
      ...(incomingSettings.manualDentureTargets ?? {}),
    },
    acknowledgedAlerts:
      mode === 'replace'
        ? Array.isArray(incomingSettings.acknowledgedAlerts)
          ? incomingSettings.acknowledgedAlerts
          : []
        : mergeUniqueStrings(
            currentSettings.acknowledgedAlerts,
            Array.isArray(incomingSettings.acknowledgedAlerts)
              ? incomingSettings.acknowledgedAlerts
              : [],
          ),
  };
  saveSettings(nextSettings);

  if (mode === 'replace') {
    saveHdcCache(d.hdcCache ?? {});
    saveHosxpOverrides(d.hosxpOverrides ?? {});
    saveAdminHdcOverrides(d.adminHdcOverrides ?? {});
    saveAdminPpfsOverrides(Array.isArray(d.adminPpfsOverrides) ? d.adminPpfsOverrides : null);
    saveImportedTargets(Array.isArray(d.importedTargets) ? d.importedTargets : []);
    saveCustomTargets(Array.isArray(d.customTargets) ? d.customTargets : []);
    saveTargetAppointments(d.targetAppointments ?? {});
    saveResolvedAuditIds(Array.isArray(d.resolvedAuditIds) ? d.resolvedAuditIds : []);
    saveUploadedAuditItems(Array.isArray(d.uploadedAuditItems) ? d.uploadedAuditItems : []);
    saveUploadedPersonErrors(
      Array.isArray(d.uploadedPersonErrors) ? d.uploadedPersonErrors : [],
    );
    saveResolvedPersonErrorIds(
      Array.isArray(d.resolvedPersonErrorIds) ? d.resolvedPersonErrorIds : [],
    );
  } else {
    const nextHdcCache: Partial<Record<FiscalYear, HdcCachedYearData>> = {
      ...loadHdcCache(),
    };
    if (d.hdcCache && typeof d.hdcCache === 'object') {
      for (const [yr, val] of Object.entries(d.hdcCache) as Array<
        [FiscalYear, HdcCachedYearData]
      >) {
        if (!val) continue;
        const prev = nextHdcCache[yr];
        nextHdcCache[yr] = {
          fetchedAt: val.fetchedAt || prev?.fetchedAt || new Date().toISOString(),
          syncRecords: val.syncRecords ?? prev?.syncRecords ?? [],
          parsedMetrics: { ...(prev?.parsedMetrics ?? {}), ...(val.parsedMetrics ?? {}) },
        };
      }
    }
    saveHdcCache(nextHdcCache);

    const nextHosxp: Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>> = {
      ...loadHosxpOverrides(),
    };
    if (d.hosxpOverrides && typeof d.hosxpOverrides === 'object') {
      for (const [yr, val] of Object.entries(d.hosxpOverrides) as Array<
        [FiscalYear, Record<string, KpiFacilityMetric[]>]
      >) {
        if (!val) continue;
        nextHosxp[yr] = { ...(nextHosxp[yr] ?? {}), ...val };
      }
    }
    saveHosxpOverrides(nextHosxp);

    if (d.adminHdcOverrides && typeof d.adminHdcOverrides === 'object') {
      const nextAdminHdc: Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>> = {
        ...loadAdminHdcOverrides(),
      };
      for (const [yr, val] of Object.entries(d.adminHdcOverrides) as Array<
        [FiscalYear, Record<string, KpiFacilityMetric[]>]
      >) {
        if (!val) continue;
        nextAdminHdc[yr] = { ...(nextAdminHdc[yr] ?? {}), ...val };
      }
      saveAdminHdcOverrides(nextAdminHdc);
    }
    if (Array.isArray(d.adminPpfsOverrides)) {
      saveAdminPpfsOverrides(d.adminPpfsOverrides);
    }

    saveImportedTargets(
      mergeById(
        loadImportedTargets(),
        Array.isArray(d.importedTargets) ? d.importedTargets : [],
      ),
    );
    saveCustomTargets(
      mergeById(
        loadCustomTargets(),
        Array.isArray(d.customTargets) ? d.customTargets : [],
      ),
    );
    saveTargetAppointments({
      ...loadTargetAppointments(),
      ...(d.targetAppointments ?? {}),
    });
    saveResolvedAuditIds(
      mergeUniqueStrings(
        loadResolvedAuditIds(),
        Array.isArray(d.resolvedAuditIds) ? d.resolvedAuditIds : [],
      ),
    );
    saveUploadedAuditItems(
      mergeById(
        loadUploadedAuditItems(),
        Array.isArray(d.uploadedAuditItems) ? d.uploadedAuditItems : [],
      ),
    );
    saveUploadedPersonErrors(
      mergeById(
        loadUploadedPersonErrors(),
        Array.isArray(d.uploadedPersonErrors) ? d.uploadedPersonErrors : [],
      ),
    );
    saveResolvedPersonErrorIds(
      mergeUniqueStrings(
        loadResolvedPersonErrorIds(),
        Array.isArray(d.resolvedPersonErrorIds) ? d.resolvedPersonErrorIds : [],
      ),
    );
  }

  return {
    ok: true,
    kind: 'workspace',
    mode,
    exportedAt: parsed.exportedAt,
    exportedByUnit: parsed.exportedByUnit,
    message:
      mode === 'replace'
        ? `เขียนทับข้อมูลทั้งหมดจากไฟล์สำรองของ "${parsed.exportedByUnit ?? 'ไม่ระบุหน่วย'}" เรียบร้อยแล้ว`
        : `รวมข้อมูลเข้ากับเครื่องนี้จากไฟล์ของ "${parsed.exportedByUnit ?? 'ไม่ระบุหน่วย'}" เรียบร้อยแล้ว`,
  };
}

export function getEffectiveFacilities(settings: DashboardSettings): FacilityUnit[] {
  const combined = [...DONPHUT_FACILITIES, ...(settings.customFacilities ?? [])];
  return combined.map((unit) => {
    const ov = settings.facilityNameOverrides?.[unit.id];
    const hospcode = settings.hospcodes[unit.id] ?? unit.hospcode;
    return {
      ...unit,
      hospcode,
      shortName: ov?.shortName || unit.shortName,
      name: ov?.shortName || unit.name,
      tambon: ov?.tambon ?? unit.tambon,
    };
  });
}


