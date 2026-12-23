import {
  DEFAULT_MANUAL_DENTURE_TARGETS,
  DENTAL_KPI_DEFINITIONS,
  DONPHUT_FACILITIES,
} from '../data/donphutData';
import {
  AppointmentStatus,
  DashboardSettings,
  File43AuditItem,
  File43PersonErrorRecord,
  FiscalYear,
  HdcColumnMapping,
  HdcSyncRecord,
  KpiFacilityMetric,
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
    districtCode: '1906',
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

  for (const row of rows) {
    const hosp = String(row[hospKey] ?? row.hospcode ?? '').trim();
    const unitId = reverseHospMap.get(hosp);
    if (!unitId) continue;

    const targetVal = Number(
      row[denKey] ?? row.target ?? row.b_target ?? row.total ?? row.pop ?? 0,
    );
    const resultVal = Number(
      row[numKey] ?? row.result ?? row.a_result ?? row.patient ?? row.visit ?? 0,
    );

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
