import * as XLSX from 'xlsx';
import {
  AlertItem,
  DentalKpiComputed,
  FacilityUnit,
  File43AuditItem,
  File43PersonErrorRecord,
  FiscalYear,
  PpfsActivityItem,
  TargetPersonRecord,
} from '../types/dental';

interface ExportReportPayload {
  fiscalYear: FiscalYear;
  roundLabel: string;
  scopeLabel: string;
  kpis: DentalKpiComputed[];
  facilities: FacilityUnit[];
  alerts: AlertItem[];
  ppfs: PpfsActivityItem[];
  targets: TargetPersonRecord[];
}

export function exportDentalExcelReport(payload: ExportReportPayload): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: สรุปตัวชี้วัดภาพรวม
  const kpiRows = payload.kpis.map((kpi, index) => ({
    ลำดับ: index + 1,
    รหัสตัวชี้วัด: kpi.id,
    ชื่อตัวชี้วัด: kpi.title,
    กลุ่มวัย: kpi.group,
    ผลงาน: kpi.numerator,
    เป้าหมาย: kpi.denominator,
    หน่วยนับ: kpi.unitLabel,
    'ร้อยละ (%)': Number(kpi.percentage.toFixed(1)),
    'เกณฑ์เป้าหมาย (%)': kpi.targetPct,
    สถานะ: kpi.statusLabel,
    'HOSxP (ในหน่วย)': kpi.hosxpNumerator,
    'HDC (ส่งออกแล้ว)': kpi.hdcNumerator,
    'ส่วนต่างตกหล่น (HOSxP-HDC)': kpi.missingInHdc,
    ตาราง_HDC: kpi.defaultTableName,
  }));
  const wsKpi = XLSX.utils.json_to_sheet(kpiRows);
  XLSX.utils.book_append_sheet(wb, wsKpi, 'สรุปตัวชี้วัด');

  // Sheet 2: เปรียบเทียบรายหน่วยบริการ (รพ.ดอนพุด และ รพ.สต.)
  const facilityRows: Array<Record<string, string | number>> = [];
  for (const kpi of payload.kpis) {
    for (const item of kpi.facilityBreakdown) {
      facilityRows.push({
        ตัวชี้วัด: kpi.title,
        รหัสหน่วยบริการ: item.hospcode,
        หน่วยบริการ: item.facilityName,
        ผลงาน_HDC: item.hdcNumerator,
        ผลงาน_HOSxP: item.hosxpNumerator,
        'ส่วนต่างตกหล่น (HOSxP-HDC)': item.missingInHdc,
        เป้าหมาย: item.denominator,
        'ร้อยละ HDC (%)': Number(item.hdcPercentage.toFixed(1)),
        'ร้อยละ HOSxP (%)': Number(item.hosxpPercentage.toFixed(1)),
        'เกณฑ์ (%)': kpi.targetPct,
        ผลการประเมิน:
          item.status === 'passed'
            ? 'ผ่านเกณฑ์'
            : item.status === 'warning'
              ? 'เฝ้าระวัง'
              : item.status === 'incomplete'
                ? 'ตรวจยังไม่ครบเกณฑ์'
                : 'ต่ำกว่าเป้า',
      });
    }
  }
  const wsFacility = XLSX.utils.json_to_sheet(facilityRows);
  XLSX.utils.book_append_sheet(wb, wsFacility, 'เทียบสองฐาน_แยกหน่วย');

  // Sheet 3: รายการแจ้งเตือนและประเด็นเร่งรัด
  const alertRows = payload.alerts.map((alert, idx) => ({
    ลำดับ: idx + 1,
    ระดับ:
      alert.severity === 'critical'
        ? 'เร่งด่วน'
        : alert.severity === 'warning'
          ? 'เฝ้าระวัง'
          : 'ข้อมูล',
    หัวข้อแจ้งเตือน: alert.title,
    หน่วยบริการ: alert.facilityName,
    รายละเอียด: alert.detail,
    แนวทางดำเนินการ: alert.recommendedAction,
  }));
  const wsAlerts = XLSX.utils.json_to_sheet(
    alertRows.length > 0
      ? alertRows
      : [{ สถานะ: 'ไม่มีรายการแจ้งเตือนค้างติดตาม' }],
  );
  XLSX.utils.book_append_sheet(wb, wsAlerts, 'แจ้งเตือนตัวชี้วัด');

  // Sheet 4: PPFS ทันตกรรม
  const ppfsRows = payload.ppfs.map((item) => {
    const totalClaimed = Object.values(item.facilityCounts).reduce((sum, c) => sum + c.claimed, 0);
    const totalTarget = Object.values(item.facilityCounts).reduce((sum, c) => sum + c.target, 0);
    const totalRejected = Object.values(item.facilityCounts).reduce((sum, c) => sum + c.rejected, 0);
    return {
      รหัสกิจกรรม: item.code,
      รายการกิจกรรม: item.title,
      กลุ่มเป้าหมาย: item.targetGroup,
      'อัตราชดเชย (บาท)': item.unitPriceBaht,
      จำนวนเบิกจ่าย: totalClaimed,
      เป้าหมาย: totalTarget,
      'ติด C/ปฏิเสธ': totalRejected,
      'มูลค่าประมาณการ (บาท)': totalClaimed * item.unitPriceBaht,
    };
  });
  const wsPpfs = XLSX.utils.json_to_sheet(ppfsRows);
  XLSX.utils.book_append_sheet(wb, wsPpfs, 'PPFS_ทันตกรรม');

  // Sheet 5: ทะเบียนกลุ่มเป้าหมาย
  const targetRows = payload.targets.map((t) => {
    const unit = payload.facilities.find((f) => f.id === t.facilityId);
    return {
      เลขบัตร_ย่อ: t.cidMasked,
      ชื่อ_นามสกุล: t.fullName,
      กลุ่มวัย: t.ageGroup,
      พื้นที่: t.village,
      หน่วยบริการ: unit?.shortName ?? t.facilityId,
      สถานะบริการ: t.received ? 'ได้รับบริการแล้ว' : 'ยังไม่ได้รับบริการ',
      วันที่บริการ: t.serviceDate ?? '-',
      หมายเหตุ: t.note ?? '-',
    };
  });
  const wsTargets = XLSX.utils.json_to_sheet(targetRows);
  XLSX.utils.book_append_sheet(wb, wsTargets, 'กลุ่มเป้าหมาย');

  const timestamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(
    wb,
    `รายงานทันตสาธารณสุข_คปสอ_ดอนพุด_ปีงบ${payload.fiscalYear}_${timestamp}.xlsx`,
  );
}

export function exportTargetListExcel(
  targets: TargetPersonRecord[],
  facilities: FacilityUnit[],
  label: string,
): void {
  const wb = XLSX.utils.book_new();
  const rows = targets.map((t, index) => {
    const unit = facilities.find((f) => f.id === t.facilityId);
    return {
      ลำดับ: index + 1,
      เลขบัตร_ย่อ: t.cidMasked,
      ชื่อ_นามสกุล: t.fullName,
      กลุ่มวัย: t.ageGroup,
      ที่อยู่: t.village,
      หน่วยบริการ: unit?.name ?? t.facilityId,
      สถานะ: t.received ? 'ได้รับบริการแล้ว' : 'ยังไม่ได้รับบริการ',
      วันที่รับบริการ: t.serviceDate ?? '-',
      วันนัดติดตาม: t.appointmentDate ?? '-',
      หมายเหตุ: t.note ?? '-',
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'รายชื่อกลุ่มเป้าหมาย');
  const timestamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `รายชื่อ_${label}_คปสอ_ดอนพุด_${timestamp}.xlsx`);
}

export function downloadTargetsImportTemplateExcel(): void {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    {
      เลขบัตร_ย่อ: '1-1906-00xxx-xx-x',
      ชื่อ_นามสกุล: 'ด.ช. ตัวอย่าง ใจดี',
      กลุ่มวัย: '0-5 ปี',
      หมู่บ้าน: 'ม.2 ต.ดอนพุด',
      รหัสหน่วยบริการ: '10812',
      รหัสตัวชี้วัด: 'exam_0_5',
      สถานะ: 'ยังไม่ได้รับบริการ',
      วันนัดติดตาม: '2027-01-15',
      เบอร์โทร: '081-xxx-0000',
      หมายเหตุ: 'นัดคลินิกเด็กดี',
    },
    {
      เลขบัตร_ย่อ: '1-1906-00yyy-yy-y',
      ชื่อ_นามสกุล: 'ด.ญ. ตัวอย่าง รักษ์ฟัน',
      กลุ่มวัย: '6-12 ปี',
      หมู่บ้าน: 'ม.1 ต.ไผ่หลิ่ว',
      รหัสหน่วยบริการ: '04322',
      รหัสตัวชี้วัด: 'sealant_6_12',
      สถานะ: 'ได้รับบริการแล้ว',
      วันนัดติดตาม: '',
      เบอร์โทร: '089-xxx-1111',
      หมายเหตุ: 'เคลือบหลุมร่องฟันซี่ 36, 46',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  XLSX.utils.book_append_sheet(wb, ws, 'Template_กลุ่มเป้าหมาย');
  XLSX.writeFile(wb, 'เทมเพลตนำเข้า_รายชื่อกลุ่มเป้าหมาย_คปสอ_ดอนพุด.xlsx');
}

export function downloadHosxpImportTemplateExcel(
  hospcodes: Record<string, string>,
): void {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    {
      kpiId: 'exam_0_5',
      hospcode: hospcodes['10812'] ?? '10812',
      numerator: 99,
      denominator: 185,
      หมายเหตุ: 'รพ.ดอนพุด - ตรวจช่องปาก 0-5 ปี',
    },
    {
      kpiId: 'sealant_6_12',
      hospcode: hospcodes['04322'] ?? '04322',
      numerator: 39,
      denominator: 186,
      หมายเหตุ: 'รพ.สต.ไผ่หลิ่ว - เคลือบหลุมร่องฟัน 6-12 ปี',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  XLSX.utils.book_append_sheet(wb, ws, 'Template_HOSxP');
  XLSX.writeFile(wb, 'เทมเพลตนำเข้า_ยอดผลงานHOSxP_คปสอ_ดอนพุด.xlsx');
}

export function exportAudit43ErrorsExcel(
  items: File43AuditItem[],
  facilities: FacilityUnit[],
): void {
  const wb = XLSX.utils.book_new();
  const rows = items.map((item, idx) => {
    const unit = facilities.find((f) => f.id === item.facilityId);
    return {
      ลำดับ: idx + 1,
      รหัสหน่วยบริการ: unit?.hospcode ?? item.facilityId,
      หน่วยบริการ: unit?.name ?? item.facilityId,
      รหัสหัตถการ: item.procedureCode,
      ชื่อหัตถการ: item.procedureName,
      แฟ้มที่พบปัญหา: item.affectedFile,
      รหัสError_ติดC: item.errorCode,
      สาเหตุ: item.errorCause,
      แนวทางแก้ไขใน_HOSxP_JHCIS: item.fixInstruction,
      จำนวนเคส: item.recordCount,
      'มูลค่าชดเชยที่กระทบ (บาท)': item.estimatedLossBaht,
      สถานะแก้ไข: item.resolved ? 'แก้ไขแล้ว' : 'รอตรวจสอบแก้ไข',
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'วิเคราะห์ติดC_43แฟ้ม');
  const timestamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `วิเคราะห์ติดC_43แฟ้ม_คปสอ_ดอนพุด_${timestamp}.xlsx`);
}

export function downloadHosxpQueryAuditTemplateExcel(
  hospcodes: Record<string, string>,
): void {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    {
      hospcode: hospcodes['10812'] ?? '10812',
      hn: '0012451',
      seq: '691210-042',
      patient_name: 'ด.ช. พชรพล วงศ์คำ',
      cid: '1190600123456',
      vstdate: '2026-12-10',
      procedcode: '2377030',
      teeth: '',
      surface: '',
      specialpp: '1B2610',
      anc_no: '',
      instype: 'UCS',
      error_note: 'ตัวอย่าง: ขาดรหัสซี่ฟัน (teeth) และด้านฟัน (surface)',
    },
    {
      hospcode: hospcodes['04322'] ?? '04322',
      hn: '0004812',
      seq: '691212-023',
      patient_name: 'ด.ช. ภานุพงศ์ วงศ์สุวรรณ',
      cid: '1190600234567',
      vstdate: '2026-12-12',
      procedcode: '2330011',
      teeth: 'ALL',
      surface: 'N',
      specialpp: '',
      anc_no: '',
      instype: 'UCS',
      error_note: 'ตัวอย่าง: ขาดรหัส SPECIALPP (1B2610)',
    },
    {
      hospcode: hospcodes['04324'] ?? '04324',
      hn: '0001920',
      seq: '691214-019',
      patient_name: 'นางสาว วิไลวรรณ คำดี',
      cid: '119060034567',
      vstdate: '2026-12-14',
      procedcode: '2330020',
      teeth: 'ALL',
      surface: 'N',
      specialpp: '1B2600',
      anc_no: '',
      instype: 'UCS',
      error_note: 'ตัวอย่าง: เลข CID ไม่ครบ 13 หลัก และขาดเลขที่ ANC',
    },
    {
      hospcode: hospcodes['04321'] ?? '04321',
      hn: '0003319',
      seq: '691215-011',
      patient_name: 'นางสาว กมลชนก ทองแท้',
      cid: '1190600456789',
      vstdate: '2026-12-15',
      procedcode: '2277310',
      teeth: '11',
      surface: 'M',
      specialpp: '1B2610',
      anc_no: '',
      instype: '',
      error_note: 'ตัวอย่าง: ขาดรหัสสิทธิการรักษา (instype)',
    },
    {
      hospcode: hospcodes['10812'] ?? '10812',
      hn: '0012590',
      seq: '691216-002',
      patient_name: 'ด.ญ. กมลพร ใจดี',
      cid: '1190600567890',
      vstdate: '2026-12-16',
      procedcode: '2377030',
      teeth: '36',
      surface: 'O',
      specialpp: '1B2610',
      anc_no: '',
      instype: 'UCS',
      error_note: 'ตัวอย่าง: ข้อมูลครบถ้วน ผ่านเกณฑ์ 43 แฟ้ม',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  XLSX.utils.book_append_sheet(wb, ws, 'HOSxP_Query_43แฟ้ม');
  XLSX.writeFile(wb, 'เทมเพลต_Query_43แฟ้ม_HOSxP_คปสอ_ดอนพุด.xlsx');
}

export function exportPersonErrors43Excel(
  records: File43PersonErrorRecord[],
  facilities: FacilityUnit[],
): void {
  const wb = XLSX.utils.book_new();
  const rows = records.map((r, idx) => {
    const unit = facilities.find((f) => f.id === r.facilityId);
    return {
      ลำดับ: idx + 1,
      รหัสหน่วยบริการ: unit?.hospcode ?? r.facilityId,
      หน่วยบริการ: unit?.shortName ?? r.facilityId,
      HN: r.hn,
      SEQ: r.seq,
      เลขบัตร_ย่อ: r.cidMasked,
      ชื่อ_นามสกุล: r.patientName,
      วันที่รับบริการ: r.visitDate,
      แฟ้ม43ที่ผิดพลาด: r.affectedFile,
      ErrorCode: r.errorCode,
      หัวข้อข้อผิดพลาด: r.errorTitle,
      รหัสหัตถการ: r.procedureCode,
      ฟิลด์ที่พบปัญหา: r.faultyField,
      ค่าที่พบในไฟล์: r.currentValue,
      ค่าที่ถูกต้อง: r.expectedValue,
      แนวทางแก้ไข_HOSxP: r.hosxpFixStep,
      แนวทางแก้ไข_JHCIS: r.jhcisFixStep,
      'ชดเชยกระทบ (บาท)': r.estimatedLossBaht,
      สถานะ: r.resolved ? 'แก้ไขแล้ว' : 'รอแก้ไข',
    };
  });
  const ws = XLSX.utils.json_to_sheet(
    rows.length > 0 ? rows : [{ สถานะ: 'ไม่มีรายการ Error Code รายบุคคลค้างแก้ไข' }],
  );
  XLSX.utils.book_append_sheet(wb, ws, 'ErrorCode_43แฟ้ม_รายบุคคล');
  const timestamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `เจาะลึก_ErrorCode_43แฟ้ม_รายบุคคล_คปสอ_ดอนพุด_${timestamp}.xlsx`);
}


