import {
  BASELINE_HOSXP_METRICS,
  BASELINE_KPI_METRICS,
  BASELINE_MONTHLY_SERVICES,
  DENTAL_KPI_DEFINITIONS,
  DONPHUT_FACILITIES,
} from '../data/donphutData';
import {
  AlertItem,
  DashboardSettings,
  DataViewMode,
  DentalKpiComputed,
  EvaluationRound,
  FacilityBreakdownComputed,
  FacilityGapRanking,
  FiscalYear,
  KpiFacilityMetric,
  KpiStatus,
  MonthlyServicePoint,
} from '../types/dental';
import { getEffectiveFacilities, HdcCachedYearData } from './hdcStorage';

export function evaluateStatus(
  percentage: number,
  targetPct: number,
  coveragePct?: number,
  minCoveragePct?: number,
): { status: KpiStatus; statusLabel: string } {
  if (
    typeof minCoveragePct === 'number' &&
    typeof coveragePct === 'number' &&
    coveragePct < minCoveragePct
  ) {
    return { status: 'incomplete', statusLabel: 'ตรวจยังไม่ครบเกณฑ์' };
  }
  if (percentage >= targetPct) {
    return { status: 'passed', statusLabel: 'ผ่านเกณฑ์' };
  }
  if (percentage >= targetPct * 0.75) {
    return { status: 'warning', statusLabel: 'เฝ้าระวังใกล้เป้า' };
  }
  return { status: 'below', statusLabel: 'ต่ำกว่าเป้า' };
}

export function computeKpis(params: {
  fiscalYear: FiscalYear;
  selectedFacility: string;
  round: EvaluationRound;
  viewMode: DataViewMode;
  settings: DashboardSettings;
  hdcCache: Partial<Record<FiscalYear, HdcCachedYearData>>;
  hosxpOverrides?: Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>>;
  adminHdcOverrides?: Partial<Record<FiscalYear, Record<string, KpiFacilityMetric[]>>>;
}): DentalKpiComputed[] {
  const {
    fiscalYear,
    selectedFacility,
    round,
    viewMode,
    settings,
    hdcCache,
    hosxpOverrides,
    adminHdcOverrides,
  } = params;

  const yearHdcBaseline = BASELINE_KPI_METRICS[fiscalYear];
  const yearHosxpBaseline = BASELINE_HOSXP_METRICS[fiscalYear];
  const cachedYear = hdcCache[fiscalYear];
  const yearHosxpOverride = hosxpOverrides?.[fiscalYear];
  const yearAdminHdcOverride = adminHdcOverrides?.[fiscalYear];

  const getExam12CoverageForScope = (
    scopeId: string,
    sourceRows: KpiFacilityMetric[],
  ): number => {
    const filtered =
      scopeId === 'cup-all'
        ? sourceRows
        : sourceRows.filter((r) => r.facilityId === scopeId);
    const num = filtered.reduce((acc, r) => acc + r.numerator, 0);
    const den = filtered.reduce((acc, r) => acc + r.denominator, 0);
    return den > 0 ? (num / den) * 100 : 0;
  };

  const hdcExam12Rows =
    yearAdminHdcOverride?.exam_12 ??
    cachedYear?.parsedMetrics?.exam_12 ??
    yearHdcBaseline.exam_12 ??
    [];
  const hosxpExam12Rows =
    yearHosxpOverride?.exam_12 ?? yearHosxpBaseline.exam_12 ?? [];

  const activeExam12Rows = viewMode === 'hosxp' ? hosxpExam12Rows : hdcExam12Rows;

  const effectiveFacilities = getEffectiveFacilities(settings);

  return DENTAL_KPI_DEFINITIONS.map((def) => {
    const hdcRawMetrics: KpiFacilityMetric[] =
      yearAdminHdcOverride?.[def.id] ??
      cachedYear?.parsedMetrics?.[def.id] ??
      yearHdcBaseline[def.id] ??
      [];
    const hosxpRawMetrics: KpiFacilityMetric[] =
      yearHosxpOverride?.[def.id] ?? yearHosxpBaseline[def.id] ?? [];

    const targetPct =
      round === 'round1' ? def.round1TargetPct : def.round2TargetPct;

    const facilityBreakdown: FacilityBreakdownComputed[] = effectiveFacilities.map(
      (unit) => {
        const hdcFound = hdcRawMetrics.find((m) => m.facilityId === unit.id) ?? {
          facilityId: unit.id,
          numerator: 0,
          denominator: 0,
        };
        const hosxpFound = hosxpRawMetrics.find(
          (m) => m.facilityId === unit.id,
        ) ?? {
          facilityId: unit.id,
          numerator: 0,
          denominator: 0,
        };

        const hdcDen = def.hasManualTarget
          ? settings.manualDentureTargets[unit.id] ?? hdcFound.denominator
          : hdcFound.denominator;
        const hosxpDen = def.hasManualTarget
          ? settings.manualDentureTargets[unit.id] ?? hosxpFound.denominator
          : hosxpFound.denominator;

        const hdcPct = hdcDen > 0 ? (hdcFound.numerator / hdcDen) * 100 : 0;
        const hosxpPct =
          hosxpDen > 0 ? (hosxpFound.numerator / hosxpDen) * 100 : 0;

        const activeNum =
          viewMode === 'hosxp' ? hosxpFound.numerator : hdcFound.numerator;
        const activeDen = viewMode === 'hosxp' ? hosxpDen : hdcDen;
        const activePct = viewMode === 'hosxp' ? hosxpPct : hdcPct;

        const unitCoverage =
          def.id === 'caries_free_12'
            ? getExam12CoverageForScope(unit.id, activeExam12Rows)
            : undefined;

        const { status } = evaluateStatus(
          activePct,
          targetPct,
          unitCoverage,
          def.minCoveragePct,
        );

        return {
          facilityId: unit.id,
          numerator: activeNum,
          denominator: activeDen,
          subValueA:
            viewMode === 'hosxp' ? hosxpFound.subValueA : hdcFound.subValueA,
          subValueB:
            viewMode === 'hosxp' ? hosxpFound.subValueB : hdcFound.subValueB,
          facilityName: unit.name,
          shortName: unit.shortName,
          hospcode: settings.hospcodes[unit.id] ?? unit.hospcode,
          percentage: activePct,
          status,
          hosxpNumerator: hosxpFound.numerator,
          hosxpDenominator: hosxpDen,
          hosxpPercentage: hosxpPct,
          hdcNumerator: hdcFound.numerator,
          hdcDenominator: hdcDen,
          hdcPercentage: hdcPct,
          missingInHdc: hosxpFound.numerator - hdcFound.numerator,
        };
      },
    );

    const scopedList =
      selectedFacility === 'cup-all'
        ? facilityBreakdown
        : facilityBreakdown.filter((item) => item.facilityId === selectedFacility);

    const numerator = scopedList.reduce((acc, item) => acc + item.numerator, 0);
    const denominator = scopedList.reduce(
      (acc, item) => acc + item.denominator,
      0,
    );
    const hdcNumerator = scopedList.reduce(
      (acc, item) => acc + item.hdcNumerator,
      0,
    );
    const hdcDenominator = scopedList.reduce(
      (acc, item) => acc + item.hdcDenominator,
      0,
    );
    const hosxpNumerator = scopedList.reduce(
      (acc, item) => acc + item.hosxpNumerator,
      0,
    );
    const hosxpDenominator = scopedList.reduce(
      (acc, item) => acc + item.hosxpDenominator,
      0,
    );

    const subValueA = scopedList.reduce(
      (acc, item) => acc + (item.subValueA ?? 0),
      0,
    );
    const subValueB = scopedList.reduce(
      (acc, item) => acc + (item.subValueB ?? 0),
      0,
    );

    const percentage = denominator > 0 ? (numerator / denominator) * 100 : 0;
    const hdcPercentage =
      hdcDenominator > 0 ? (hdcNumerator / hdcDenominator) * 100 : 0;
    const hosxpPercentage =
      hosxpDenominator > 0 ? (hosxpNumerator / hosxpDenominator) * 100 : 0;

    const coveragePct =
      def.id === 'caries_free_12'
        ? getExam12CoverageForScope(selectedFacility, activeExam12Rows)
        : undefined;

    const { status, statusLabel } = evaluateStatus(
      percentage,
      targetPct,
      coveragePct,
      def.minCoveragePct,
    );

    let scoreLabel: string | undefined;
    if (def.id === 'access_all_rights') {
      const ratio = targetPct > 0 ? percentage / targetPct : 0;
      const score =
        ratio >= 1 ? 5 : ratio >= 0.8 ? 4 : ratio >= 0.6 ? 3 : ratio >= 0.4 ? 2 : 1;
      scoreLabel = `คะแนน ${score}/5`;
    }

    return {
      ...def,
      numerator,
      denominator,
      percentage,
      targetPct,
      coveragePct,
      status,
      statusLabel,
      scoreLabel,
      subValueA: def.subLabelA ? subValueA : undefined,
      subValueB: def.subLabelB ? subValueB : undefined,
      hosxpNumerator,
      hosxpDenominator,
      hosxpPercentage,
      hdcNumerator,
      hdcDenominator,
      hdcPercentage,
      missingInHdc: hosxpNumerator - hdcNumerator,
      facilityBreakdown,
    };
  });
}

export function computeFacilityGapRankings(params: {
  kpis: DentalKpiComputed[];
  settings: DashboardSettings;
}): FacilityGapRanking[] {
  const { kpis, settings } = params;
  if (kpis.length === 0) return [];

  const districtAvgPct =
    kpis.reduce((sum, k) => sum + k.percentage, 0) / kpis.length;

  const rawRankings = getEffectiveFacilities(settings).map((unit) => {
    let pctSum = 0;
    let passedKpis = 0;
    let worstKpiTitle = '';
    let worstKpiGapPct = -999;
    let totalMissingHeadcount = 0;
    let totalMissingInHdc = 0;

    for (const kpi of kpis) {
      const bd = kpi.facilityBreakdown.find((b) => b.facilityId === unit.id);
      if (!bd) continue;
      pctSum += bd.percentage;
      if (bd.status === 'passed') passedKpis += 1;

      const gap = kpi.targetPct - bd.percentage;
      if (gap > worstKpiGapPct) {
        worstKpiGapPct = gap;
        worstKpiTitle = kpi.shortTitle;
      }

      const targetCount = Math.ceil((kpi.targetPct / 100) * bd.denominator);
      if (targetCount > bd.numerator) {
        totalMissingHeadcount += targetCount - bd.numerator;
      }
      if (bd.missingInHdc > 0) {
        totalMissingInHdc += bd.missingInHdc;
      }
    }

    const avgAchievementPct = pctSum / kpis.length;
    const diffFromDistrictPct = avgAchievementPct - districtAvgPct;

    return {
      facilityId: unit.id,
      facilityName: unit.name,
      shortName: unit.shortName,
      hospcode: settings.hospcodes[unit.id] ?? unit.hospcode,
      avgAchievementPct,
      districtAvgPct,
      diffFromDistrictPct,
      passedKpis,
      totalKpis: kpis.length,
      worstKpiTitle,
      worstKpiGapPct: Math.max(0, Number(worstKpiGapPct.toFixed(1))),
      totalMissingHeadcount,
      totalMissingInHdc,
    };
  });

  // เรียงจากหน่วยบริการที่ต่ำกว่าค่าเฉลี่ยอำเภอมากที่สุด (ช่องว่างสูงสุด) เป็นอันดับ 1
  rawRankings.sort((a, b) => a.diffFromDistrictPct - b.diffFromDistrictPct);

  return rawRankings.map((item, idx) => ({
    rank: idx + 1,
    ...item,
  }));
}

export function computeMonthlyServices(params: {
  fiscalYear: FiscalYear;
  selectedFacility: string;
}): MonthlyServicePoint[] {
  const { fiscalYear, selectedFacility } = params;
  const yearData = BASELINE_MONTHLY_SERVICES[fiscalYear];
  const facilityIds =
    selectedFacility === 'cup-all'
      ? DONPHUT_FACILITIES.map((f) => f.id)
      : [selectedFacility];

  const baseSeries = yearData[facilityIds[0]] ?? [];
  return baseSeries.map((point, idx) => {
    let currentYearCount = 0;
    let prevYearCount = 0;
    let preventionCount = 0;
    let treatmentCount = 0;
    for (const id of facilityIds) {
      const series = yearData[id];
      if (series && series[idx]) {
        currentYearCount += series[idx].currentYearCount;
        prevYearCount += series[idx].prevYearCount;
        preventionCount += series[idx].preventionCount;
        treatmentCount += series[idx].treatmentCount;
      }
    }
    return {
      month: point.month,
      monthIndex: point.monthIndex,
      currentYearCount,
      prevYearCount,
      preventionCount,
      treatmentCount,
      isPartial: point.isPartial,
    };
  });
}

export function computeAlerts(params: {
  kpis: DentalKpiComputed[];
  round: EvaluationRound;
  acknowledgedIds: string[];
  lastSyncStatus: DashboardSettings['lastSyncStatus'];
}): AlertItem[] {
  const { kpis, round, acknowledgedIds, lastSyncStatus } = params;
  const alerts: AlertItem[] = [];
  const roundName = round === 'round1' ? 'รอบ 1 (มี.ค.)' : 'รอบ 2 (มิ.ย.)';

  if (lastSyncStatus === 'idle') {
    alerts.push({
      id: 'alert-hdc-sync-needed',
      severity: 'info',
      title: 'ยังไม่ได้ซิงค์ข้อมูลล่าสุดจาก MOPH HDC Open Data',
      detail:
        'ระบบกำลังแสดงข้อมูลฐานอ้างอิง คปสอ.ดอนพุด สามารถกดปุ่ม "ซิงค์ HDC" หรือค้นหาตารางในหน้าตรวจก่อนใช้',
      facilityName: 'คปสอ.ดอนพุด (ทุกหน่วย)',
      recommendedAction: 'ไปที่หน้า "ตรวจก่อนใช้ & HDC" หรือกดซิงค์ HDC ด้านบน',
      acknowledged: acknowledgedIds.includes('alert-hdc-sync-needed'),
    });
  }

  // แจ้งเตือนกรณีมีส่วนต่าง HOSxP > HDC (แฟ้มตกหล่น)
  const totalMissing43 = kpis.reduce(
    (sum, k) => sum + Math.max(0, k.missingInHdc),
    0,
  );
  if (totalMissing43 > 0) {
    const worstSyncKpi = [...kpis].sort(
      (a, b) => b.missingInHdc - a.missingInHdc,
    )[0];
    const syncAlertId = `alert-reconcile-43file-${round}`;
    alerts.push({
      id: syncAlertId,
      severity: 'warning',
      title: `พบข้อมูล HOSxP สูงกว่า HDC รวม ${totalMissing43.toLocaleString()} รายการ`,
      detail: `พบแฟ้มตกหล่นสูงสุดในตัวชี้วัด "${worstSyncKpi.title}" (${worstSyncKpi.missingInHdc} รายการ) แนะนำตรวจการส่งออก 43 แฟ้มและหน้าเทียบสองฐาน`,
      kpiId: worstSyncKpi.id,
      facilityName: 'คปสอ.ดอนพุด',
      recommendedAction: 'สลับดูโหมด "เทียบสองฐาน" เพื่อตรวจสอบราย รพ.สต. และส่งออกให้ IT',
      acknowledged: acknowledgedIds.includes(syncAlertId),
    });
  }

  for (const kpi of kpis) {
    if (kpi.status === 'incomplete' && typeof kpi.coveragePct === 'number') {
      const alertId = `alert-${kpi.id}-coverage`;
      alerts.push({
        id: alertId,
        severity: 'warning',
        title: `${kpi.title}: ตรวจช่องปากยังไม่ครบเกณฑ์ขั้นต่ำ`,
        detail: `ปัจจุบันตรวจกลุ่มเป้าหมายได้ ${kpi.coveragePct.toFixed(1)}% (ต้องตรวจอย่างน้อย ${kpi.minCoveragePct}% จึงเข้าเกณฑ์ประเมินคะแนน)`,
        kpiId: kpi.id,
        facilityName: 'ภาพรวม คปสอ.ดอนพุด',
        gapPct: Number(((kpi.minCoveragePct ?? 35) - kpi.coveragePct).toFixed(1)),
        recommendedAction: 'เร่งรัดออกหน่วยตรวจสุขภาพช่องปากนักเรียนในโรงเรียน',
        acknowledged: acknowledgedIds.includes(alertId),
      });
    } else if (kpi.status === 'below') {
      const gap = Number((kpi.targetPct - kpi.percentage).toFixed(1));
      const lowestUnit = [...kpi.facilityBreakdown].sort(
        (a, b) => a.percentage - b.percentage,
      )[0];
      const alertId = `alert-${kpi.id}-below-${round}`;
      alerts.push({
        id: alertId,
        severity: 'critical',
        title: `${kpi.title} ต่ำกว่าเป้า${roundName}`,
        detail: `ผลงานรวม ${kpi.percentage.toFixed(1)}% (เป้า ${kpi.targetPct}%) — หน่วยที่ต้องติดตามเร่งด่วน: ${lowestUnit.shortName} (${lowestUnit.percentage.toFixed(1)}%)`,
        kpiId: kpi.id,
        facilityId: lowestUnit.facilityId,
        facilityName: lowestUnit.shortName,
        gapPct: gap,
        recommendedAction: `ติดตามกลุ่มเป้าหมายที่ยังไม่ได้รับบริการในพื้นที่ ${lowestUnit.shortName}`,
        acknowledged: acknowledgedIds.includes(alertId),
      });
    } else if (kpi.status === 'warning') {
      const gap = Number((kpi.targetPct - kpi.percentage).toFixed(1));
      const alertId = `alert-${kpi.id}-warn-${round}`;
      alerts.push({
        id: alertId,
        severity: 'warning',
        title: `${kpi.title} ใกล้ถึงเป้าแต่ยังต่ำกว่าเกณฑ์`,
        detail: `ผลงานปัจจุบัน ${kpi.percentage.toFixed(1)}% ขาดอีก ${gap}% จะถึงเป้าหมาย ${kpi.targetPct}%`,
        kpiId: kpi.id,
        facilityName: 'คปสอ.ดอนพุด',
        gapPct: gap,
        recommendedAction: 'ตรวจสอบบันทึก 43 แฟ้มและกลุ่มเป้าหมายตกค้างก่อนปิดรอบ',
        acknowledged: acknowledgedIds.includes(alertId),
      });
    }
  }

  return alerts;
}
