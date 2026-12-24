export type NavSectionId =
  | 'overview'
  | 'age_0_5'
  | 'age_6_12'
  | 'elderly'
  | 'access'
  | 'targets'
  | 'ppfs'
  | 'alerts'
  | 'executive'
  | 'sql_library'
  | 'preflight'
  | 'admin';

export type FiscalYear = '2570' | '2569' | '2568';
export type EvaluationRound = 'round1' | 'round2';
export type DataViewMode = 'hdc' | 'hosxp' | 'reconcile' | 'compare_units';

export type KpiGroup = '0-5' | '6-12' | 'elderly' | 'access';

export type KpiStatus = 'passed' | 'warning' | 'below' | 'incomplete';

export interface FacilityUnit {
  id: string;
  hospcode: string;
  name: string;
  shortName: string;
  type: 'hospital' | 'pcu' | 'hph';
  tambon: string;
  populationTarget: number;
}

export interface KpiFacilityMetric {
  facilityId: string;
  numerator: number;
  denominator: number;
  subValueA?: number;
  subValueB?: number;
  lastUpdated?: string;
}

export interface HdcColumnMapping {
  hospcodeField: string;
  numeratorField: string;
  denominatorField: string;
  subAField?: string;
  subBField?: string;
}

export interface HdcCatalogEntry {
  tableName: string;
  title: string;
  category: string;
  verifiedLive?: boolean;
  suggestedColumns: {
    hospcode: string;
    numerator: string;
    denominator: string;
  };
  source: 'live_moph' | 'curated_moph';
}

export interface DentalKpiDefinition {
  id: string;
  title: string;
  shortTitle: string;
  group: KpiGroup;
  unitLabel: string;
  round1TargetPct: number;
  round2TargetPct: number;
  minCoveragePct?: number;
  hasManualTarget?: boolean;
  subLabelA?: string;
  subLabelB?: string;
  defaultTableName: string;
  description: string;
}

export interface FacilityBreakdownComputed extends KpiFacilityMetric {
  facilityName: string;
  shortName: string;
  hospcode: string;
  percentage: number;
  status: KpiStatus;
  hosxpNumerator: number;
  hosxpDenominator: number;
  hosxpPercentage: number;
  hdcNumerator: number;
  hdcDenominator: number;
  hdcPercentage: number;
  missingInHdc: number; // HOSxP - HDC (positive = sent/recorded in HOSxP but not yet in HDC)
}

export interface DentalKpiComputed extends DentalKpiDefinition {
  numerator: number;
  denominator: number;
  percentage: number;
  targetPct: number;
  coveragePct?: number;
  status: KpiStatus;
  statusLabel: string;
  scoreLabel?: string;
  subValueA?: number;
  subValueB?: number;
  hosxpNumerator: number;
  hosxpDenominator: number;
  hosxpPercentage: number;
  hdcNumerator: number;
  hdcDenominator: number;
  hdcPercentage: number;
  missingInHdc: number;
  facilityBreakdown: FacilityBreakdownComputed[];
}

export interface FacilityGapRanking {
  rank: number;
  facilityId: string;
  facilityName: string;
  shortName: string;
  hospcode: string;
  avgAchievementPct: number;
  districtAvgPct: number;
  diffFromDistrictPct: number; // negative = below district average
  passedKpis: number;
  totalKpis: number;
  worstKpiTitle: string;
  worstKpiGapPct: number;
  totalMissingHeadcount: number;
  totalMissingInHdc: number;
}

export interface MonthlyServicePoint {
  month: string;
  monthIndex: number;
  currentYearCount: number;
  prevYearCount: number;
  preventionCount: number;
  treatmentCount: number;
  isPartial?: boolean;
}

export interface PpfsActivityItem {
  id: string;
  code: string;
  title: string;
  targetGroup: string;
  unitPriceBaht: number;
  facilityCounts: Record<string, { claimed: number; target: number; rejected: number }>;
}

export type AppointmentStatus = 'unscheduled' | 'scheduled' | 'completed' | 'missed';

export interface TargetPersonRecord {
  id: string;
  cidMasked: string;
  fullName: string;
  ageGroup: '0-5 ปี' | '6-12 ปี' | 'ผู้สูงอายุ 60+' | 'หญิงตั้งครรภ์';
  village: string;
  facilityId: string;
  kpiId: string;
  received: boolean;
  serviceDate?: string;
  appointmentDate?: string;
  appointmentStatus?: AppointmentStatus;
  phoneMasked?: string;
  note?: string;
  source: 'system' | 'imported';
}

export interface File43AuditItem {
  id: string;
  facilityId: string;
  procedureCode: string;
  procedureName: string;
  affectedFile: 'DENTAL' | 'PROCEDURE_OPD' | 'SPECIALPP' | 'SERVICE' | 'ANC';
  errorCode: string;
  errorCause: string;
  fixInstruction: string;
  recordCount: number;
  estimatedLossBaht: number;
  severity: 'high' | 'medium';
  resolved?: boolean;
}

export interface File43PersonErrorRecord {
  id: string;
  facilityId: string;
  hn: string;
  seq: string;
  cidMasked: string;
  patientName: string;
  visitDate: string;
  affectedFile: 'DENTAL' | 'SERVICE' | 'PROCEDURE_OPD' | 'SPECIALPP' | 'ANC';
  numericCode?: string;
  errorCode: string;
  errorTitle: string;
  procedureCode: string;
  procedureName: string;
  faultyField: string;
  currentValue: string;
  expectedValue: string;
  rootCause: string;
  hosxpFixStep: string;
  jhcisFixStep: string;
  estimatedLossBaht: number;
  severity: 'high' | 'medium';
  resolved?: boolean;
  source?: 'baseline' | 'uploaded';
}

export interface AlertItem {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
  kpiId?: string;
  facilityId?: string;
  facilityName: string;
  gapPct?: number;
  recommendedAction: string;
  acknowledged: boolean;
}

export interface HdcSyncRecord {
  kpiId: string;
  tableName: string;
  ok: boolean;
  status: number;
  totalProvinceRecords: number;
  donphutRecordsCount: number;
  fetchedAt: string;
  error?: string;
  rawRows?: Array<Record<string, unknown>>;
}

export interface DashboardSettings {
  provinceCode: string;
  districtCode: string;
  hospcodes: Record<string, string>;
  tableMappings: Record<string, string>;
  columnMappings: Record<string, HdcColumnMapping>;
  manualDentureTargets: Record<string, number>;
  customFacilities?: FacilityUnit[];
  facilityNameOverrides?: Record<string, { shortName: string; tambon?: string }>;
  acknowledgedAlerts: string[];
  lastSyncAt: string | null;
  lastSyncStatus: 'idle' | 'connected' | 'partial' | 'fallback';
}

export type SqlCategory =
  | 'file43_ppfs'
  | 'age_0_5'
  | 'age_6_12'
  | 'elderly'
  | 'targets';

export interface SqlColumnDescription {
  name: string;
  meaning: string;
  requiredNote: string;
}

export interface SqlQueryTemplate {
  id: string;
  title: string;
  category: SqlCategory;
  categoryLabel: string;
  description: string;
  targetUploadPage: string;
  hosxpSql: string;
  jhcisSql: string;
  columns: SqlColumnDescription[];
}
