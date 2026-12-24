import { SqlQueryTemplate } from '../types/dental';

export const SQL_QUERY_TEMPLATES: SqlQueryTemplate[] = [
  {
    id: 'sql_audit_43_ppfs',
    title: 'ดึงข้อมูลตรวจแฟ้ม 43 (DENTAL & SERVICE & PPFS) เพื่อตรวจติด C',
    category: 'file43_ppfs',
    categoryLabel: 'ตรวจ 43 แฟ้ม / PPFS',
    description:
      'Query รวมข้อมูลหัตถการทันตกรรม ซี่ฟัน ด้านฟัน สิทธิการรักษา และรหัส SPECIALPP สำหรับนำเข้าตรวจข้อผิดพลาด Error Code 01–50 รายบุคคลในหน้า PPFS ทันตกรรม',
    targetUploadPage: 'หน้า PPFS ทันตกรรม > ปุ่ม "ตรวจไฟล์ Query HOSxP (.xlsx/.csv)"',
    hosxpSql: `SELECT
  (SELECT hospitalcode FROM opdconfig LIMIT 1) AS hospcode,
  o.hn,
  o.vn AS seq,
  CONCAT(p.pname, p.fname, ' ', p.lname) AS patient_name,
  p.cid,
  o.vstdate,
  dt.icd10tm AS procedcode,
  COALESCE(dt.tooth_number, '') AS teeth,
  COALESCE(dt.surface, '') AS surface,
  COALESCE(pp.pp_special_code, '') AS specialpp,
  COALESCE(anc.anc_no, '') AS anc_no,
  COALESCE(v.pttype_std_code, o.pttype, '') AS instype
FROM dtmain dt
INNER JOIN ovst o ON o.vn = dt.vn
INNER JOIN patient p ON p.hn = o.hn
LEFT JOIN vn_stat v ON v.vn = o.vn
LEFT JOIN pp_special pp ON pp.vn = o.vn
LEFT JOIN person_anc anc ON anc.person_id = (SELECT person_id FROM person WHERE cid = p.cid LIMIT 1)
WHERE o.vstdate BETWEEN '2026-10-01' AND '2027-03-31'
  AND dt.icd10tm IN ('2377030', '2330011', '2330020', '2277310', '2330090', '2387010')
ORDER BY o.vstdate DESC, o.hn;`,
    jhcisSql: `SELECT
  v.pcucode AS hospcode,
  p.pid AS hn,
  v.visitno AS seq,
  CONCAT(IFNULL(ct.titlename,''), p.fname, ' ', p.lname) AS patient_name,
  p.idcard AS cid,
  v.visitdate AS vstdate,
  vd.procedcode AS procedcode,
  IFNULL(vd.teeth, '') AS teeth,
  IFNULL(vd.surface, '') AS surface,
  IFNULL(sp.ppspecial, '') AS specialpp,
  IFNULL(anc.pregno, '') AS anc_no,
  IFNULL(v.rightcode, '') AS instype
FROM visitdental vd
INNER JOIN visit v ON v.visitno = vd.visitno AND v.pcucode = vd.pcucode
INNER JOIN person p ON p.pid = v.pid AND p.pcucodeperson = v.pcucodeperson
LEFT JOIN ctitle ct ON ct.titlecode = p.prename
LEFT JOIN visitspecialpp sp ON sp.visitno = v.visitno AND sp.pcucode = v.pcucode
LEFT JOIN visitanc anc ON anc.pid = v.pid AND anc.pcucodeperson = v.pcucodeperson
WHERE v.visitdate BETWEEN '2026-10-01' AND '2027-03-31'
ORDER BY v.visitdate DESC, p.pid;`,
    columns: [
      { name: 'hospcode', meaning: 'รหัสหน่วยบริการ 5 หลัก (เช่น 10812, 04321)', requiredNote: 'จำเป็น' },
      { name: 'hn / seq', meaning: 'เลข HN และ VN/SEQ ของการรับบริการ', requiredNote: 'แนะนำ' },
      { name: 'patient_name', meaning: 'ชื่อ–นามสกุลสำหรับแสดงผลในเบราว์เซอร์ (ไม่ส่งขึ้นเซิร์ฟเวอร์)', requiredNote: 'แนะนำ' },
      { name: 'cid', meaning: 'เลขประจำตัวประชาชน 13 หลัก (ตรวจรหัส 01 / HDC-43-09)', requiredNote: 'จำเป็น' },
      { name: 'procedcode', meaning: 'รหัสหัตถการทันตกรรม ICD-10-TM เช่น 2377030, 2330011', requiredNote: 'จำเป็น' },
      { name: 'teeth / surface', meaning: 'ซี่ฟันและด้านฟัน (ตรวจรหัส 04 / C-DNT-04)', requiredNote: 'จำเป็นสำหรับ Sealant' },
      { name: 'specialpp', meaning: 'รหัสกิจกรรม PPFS เช่น 1B2610 (ตรวจรหัส 24 / C-SPP-02)', requiredNote: 'จำเป็นสำหรับ 0–5 ปี' },
      { name: 'anc_no', meaning: 'เลขทะเบียนฝากครรภ์ (ตรวจรหัส 42 / C-ANC-03)', requiredNote: 'จำเป็นสำหรับ ANC' },
      { name: 'instype', meaning: 'รหัสสิทธิการรักษา เช่น UCS/OFC/SSS (ตรวจรหัส 12 / C-INS-01)', requiredNote: 'จำเป็น' },
    ],
  },
  {
    id: 'sql_hosxp_reconcile_summary',
    title: 'สรุปยอดผลงานรวม HOSxP/JHCIS เทียบสองฐานกับ HDC',
    category: 'file43_ppfs',
    categoryLabel: 'ตรวจ 43 แฟ้ม / PPFS',
    description:
      'สรุปจำนวนผลงาน (numerator) และเป้าหมาย (denominator) แยกตามรหัสตัวชี้วัด เพื่อนำเข้าไปเทียบสองฐาน HOSxP − HDC และหาส่วนต่างแฟ้มตกหล่น',
    targetUploadPage: 'หน้า ภาพรวม > แท็บ "เทียบสองฐาน" > ปุ่ม "นำเข้ายอด HOSxP (.xlsx/.csv)"',
    hosxpSql: `SELECT
  'exam_0_5' AS kpiId,
  (SELECT hospitalcode FROM opdconfig LIMIT 1) AS hospcode,
  COUNT(DISTINCT CASE WHEN o.vstdate BETWEEN '2026-10-01' AND '2027-03-31' THEN p.person_id END) AS numerator,
  COUNT(DISTINCT p.person_id) AS denominator
FROM person p
LEFT JOIN patient pt ON pt.cid = p.cid
LEFT JOIN dtmain dt ON dt.hn = pt.hn AND dt.icd10tm IN ('2330011','2330010')
LEFT JOIN ovst o ON o.vn = dt.vn
WHERE p.house_regist_type_id IN (1, 3)
  AND TIMESTAMPDIFF(YEAR, p.birthdate, '2026-10-01') BETWEEN 0 AND 5
UNION ALL
SELECT
  'sealant_6_12' AS kpiId,
  (SELECT hospitalcode FROM opdconfig LIMIT 1) AS hospcode,
  COUNT(DISTINCT CASE WHEN dt.icd10tm = '2377030' AND o.vstdate BETWEEN '2026-10-01' AND '2027-03-31' THEN p.person_id END) AS numerator,
  COUNT(DISTINCT p.person_id) AS denominator
FROM person p
LEFT JOIN patient pt ON pt.cid = p.cid
LEFT JOIN dtmain dt ON dt.hn = pt.hn
LEFT JOIN ovst o ON o.vn = dt.vn
WHERE p.house_regist_type_id IN (1, 3)
  AND TIMESTAMPDIFF(YEAR, p.birthdate, '2026-10-01') BETWEEN 6 AND 12;`,
    jhcisSql: `SELECT
  'exam_0_5' AS kpiId,
  p.pcucodeperson AS hospcode,
  COUNT(DISTINCT CASE WHEN vd.visitno IS NOT NULL THEN p.pid END) AS numerator,
  COUNT(DISTINCT p.pid) AS denominator
FROM person p
LEFT JOIN visit v ON v.pid = p.pid AND v.pcucodeperson = p.pcucodeperson
  AND v.visitdate BETWEEN '2026-10-01' AND '2027-03-31'
LEFT JOIN visitdental vd ON vd.visitno = v.visitno AND vd.pcucode = v.pcucode
  AND vd.procedcode IN ('2330011','2330010')
WHERE p.typelive IN ('1','3')
  AND TIMESTAMPDIFF(YEAR, p.birth, '2026-10-01') BETWEEN 0 AND 5
GROUP BY p.pcucodeperson;`,
    columns: [
      { name: 'kpiId', meaning: 'รหัสตัวชี้วัดในระบบ (exam_0_5, fluoride_0_5, sealant_6_12, denture_elderly)', requiredNote: 'จำเป็น' },
      { name: 'hospcode', meaning: 'รหัสหน่วยบริการ 5 หลักใน คปสอ.ดอนพุด', requiredNote: 'จำเป็น' },
      { name: 'numerator', meaning: 'จำนวนผลงานที่บันทึกใน HOSxP/JHCIS จริง', requiredNote: 'จำเป็น' },
      { name: 'denominator', meaning: 'จำนวนกลุ่มเป้าหมายทั้งหมดในเขตรับผิดชอบ', requiredNote: 'จำเป็น' },
    ],
  },
  {
    id: 'sql_child_0_5_fluoride',
    title: 'รายชื่อเด็กปฐมวัย 0–5 ปี ที่ยังไม่ได้ตรวจช่องปาก / ทาฟลูออไรด์',
    category: 'age_0_5',
    categoryLabel: 'กลุ่มเด็ก 0–5 ปี',
    description:
      'คัดกรองเด็กอายุ 0–5 ปี (TypeArea 1, 3) ที่ยังไม่มีประวัติรับบริการตรวจช่องปากหรือทาฟลูออไรด์ในปีงบ 2570 เพื่อนำไปลงทะเบียนกลุ่มเป้าหมายรายหมู่บ้าน',
    targetUploadPage: 'หน้า กลุ่มเป้าหมาย > ปุ่ม "นำเข้า CSV / Excel"',
    hosxpSql: `SELECT
  CONCAT(LEFT(p.cid,1),'-',SUBSTR(p.cid,2,4),'-',SUBSTR(p.cid,6,5),'-xx-x') AS เลขบัตร_ย่อ,
  CONCAT(p.pname, p.fname, ' ', p.lname) AS ชื่อ_นามสกุล,
  '0-5 ปี' AS กลุ่มวัย,
  CONCAT('ม.', IFNULL(h.village_moo,'-'), ' ', IFNULL(v.village_name,'')) AS หมู่บ้าน,
  (SELECT hospitalcode FROM opdconfig LIMIT 1) AS รหัสหน่วยบริการ,
  'fluoride_0_5' AS รหัสตัวชี้วัด,
  IF(MAX(o.vstdate) IS NOT NULL, 'ได้รับบริการแล้ว', 'ยังไม่ได้รับบริการ') AS สถานะ,
  '' AS วันนัดติดตาม,
  IFNULL(p.mobile_phone_number, '') AS เบอร์โทร,
  'ติดตามคลินิกเด็กดี' AS หมายเหตุ
FROM person p
LEFT JOIN house h ON h.house_id = p.house_id
LEFT JOIN village v ON v.village_id = h.village_id
LEFT JOIN patient pt ON pt.cid = p.cid
LEFT JOIN dtmain dt ON dt.hn = pt.hn AND dt.icd10tm IN ('2330011','2377020')
LEFT JOIN ovst o ON o.vn = dt.vn AND o.vstdate BETWEEN '2026-10-01' AND '2027-09-30'
WHERE p.house_regist_type_id IN (1, 3)
  AND TIMESTAMPDIFF(YEAR, p.birthdate, '2026-10-01') BETWEEN 0 AND 5
GROUP BY p.person_id
HAVING สถานะ = 'ยังไม่ได้รับบริการ'
ORDER BY h.village_moo, p.fname;`,
    jhcisSql: `SELECT
  CONCAT(LEFT(p.idcard,1),'-',SUBSTR(p.idcard,2,4),'-',SUBSTR(p.idcard,6,5),'-xx-x') AS เลขบัตร_ย่อ,
  CONCAT(IFNULL(ct.titlename,''), p.fname, ' ', p.lname) AS ชื่อ_นามสกุล,
  '0-5 ปี' AS กลุ่มวัย,
  CONCAT('ม.', IFNULL(h.villcode,'-')) AS หมู่บ้าน,
  p.pcucodeperson AS รหัสหน่วยบริการ,
  'fluoride_0_5' AS รหัสตัวชี้วัด,
  IF(MAX(v.visitdate) IS NOT NULL, 'ได้รับบริการแล้ว', 'ยังไม่ได้รับบริการ') AS สถานะ,
  '' AS วันนัดติดตาม,
  IFNULL(p.telephoneperson, '') AS เบอร์โทร,
  'ติดตามคลินิกเด็กดี/ศพด.' AS หมายเหตุ
FROM person p
LEFT JOIN ctitle ct ON ct.titlecode = p.prename
LEFT JOIN house h ON h.hcode = p.hcode AND h.pcucode = p.pcucodeperson
LEFT JOIN visit v ON v.pid = p.pid AND v.pcucodeperson = p.pcucodeperson
  AND v.visitdate BETWEEN '2026-10-01' AND '2027-09-30'
LEFT JOIN visitdental vd ON vd.visitno = v.visitno AND vd.pcucode = v.pcucode
  AND vd.procedcode IN ('2330011','2377020')
WHERE p.typelive IN ('1','3')
  AND TIMESTAMPDIFF(YEAR, p.birth, '2026-10-01') BETWEEN 0 AND 5
GROUP BY p.pid, p.pcucodeperson
HAVING สถานะ = 'ยังไม่ได้รับบริการ'
ORDER BY h.villcode, p.fname;`,
    columns: [
      { name: 'เลขบัตร_ย่อ', meaning: 'เลขบัตรประชาชนแบบปกปิดบางส่วนตามหลัก PDPA', requiredNote: 'จำเป็น' },
      { name: 'ชื่อ_นามสกุล', meaning: 'ชื่อ–สกุลสำหรับนัดหมายติดตามในพื้นที่', requiredNote: 'จำเป็น' },
      { name: 'หมู่บ้าน', meaning: 'ใช้จัดกลุ่มพิมพ์ใบลงพื้นที่รายหมู่บ้าน', requiredNote: 'จำเป็น' },
      { name: 'รหัสหน่วยบริการ', meaning: 'hospcode 5 หลัก เช่น 04322 (รพ.สต.ไผ่หลิ่ว)', requiredNote: 'จำเป็น' },
      { name: 'เบอร์โทร', meaning: 'เบอร์โทรศัพท์ผู้ปกครองสำหรับโทรติดตามนัด', requiredNote: 'แนะนำ' },
    ],
  },
  {
    id: 'sql_school_6_12_sealant',
    title: 'รายชื่อนักเรียน 6–12 ปี ที่ยังไม่ได้เคลือบหลุมร่องฟัน (Sealant)',
    category: 'age_6_12',
    categoryLabel: 'กลุ่มเด็ก 6–12 ปี',
    description:
      'รายชื่อเด็กวัยเรียน 6–12 ปี ที่ยังไม่มีบันทึกหัตถการ 2377030 ในปีงบประมาณปัจจุบัน สำหรับวางแผนออกหน่วยทันตกรรมโรงเรียน',
    targetUploadPage: 'หน้า กลุ่มเป้าหมาย > ปุ่ม "นำเข้า CSV / Excel"',
    hosxpSql: `SELECT
  CONCAT(LEFT(p.cid,1),'-',SUBSTR(p.cid,2,4),'-',SUBSTR(p.cid,6,5),'-xx-x') AS เลขบัตร_ย่อ,
  CONCAT(p.pname, p.fname, ' ', p.lname) AS ชื่อ_นามสกุล,
  '6-12 ปี' AS กลุ่มวัย,
  CONCAT('ม.', IFNULL(h.village_moo,'-'), ' ', IFNULL(v.village_name,'')) AS หมู่บ้าน,
  (SELECT hospitalcode FROM opdconfig LIMIT 1) AS รหัสหน่วยบริการ,
  'sealant_6_12' AS รหัสตัวชี้วัด,
  'ยังไม่ได้รับบริการ' AS สถานะ,
  '' AS วันนัดติดตาม,
  IFNULL(p.mobile_phone_number, '') AS เบอร์โทร,
  'รอเคลือบหลุมร่องฟัน 36, 46, 16, 26' AS หมายเหตุ
FROM person p
LEFT JOIN house h ON h.house_id = p.house_id
LEFT JOIN village v ON v.village_id = h.village_id
WHERE p.house_regist_type_id IN (1, 3)
  AND TIMESTAMPDIFF(YEAR, p.birthdate, '2026-10-01') BETWEEN 6 AND 12
  AND NOT EXISTS (
    SELECT 1 FROM patient pt
    INNER JOIN dtmain dt ON dt.hn = pt.hn AND dt.icd10tm = '2377030'
    INNER JOIN ovst o ON o.vn = dt.vn AND o.vstdate BETWEEN '2026-10-01' AND '2027-09-30'
    WHERE pt.cid = p.cid
  )
ORDER BY h.village_moo, p.fname;`,
    jhcisSql: `SELECT
  CONCAT(LEFT(p.idcard,1),'-',SUBSTR(p.idcard,2,4),'-',SUBSTR(p.idcard,6,5),'-xx-x') AS เลขบัตร_ย่อ,
  CONCAT(IFNULL(ct.titlename,''), p.fname, ' ', p.lname) AS ชื่อ_นามสกุล,
  '6-12 ปี' AS กลุ่มวัย,
  CONCAT('ม.', IFNULL(h.villcode,'-')) AS หมู่บ้าน,
  p.pcucodeperson AS รหัสหน่วยบริการ,
  'sealant_6_12' AS รหัสตัวชี้วัด,
  'ยังไม่ได้รับบริการ' AS สถานะ,
  '' AS วันนัดติดตาม,
  IFNULL(p.telephoneperson, '') AS เบอร์โทร,
  'ออกหน่วยทันตกรรมโรงเรียน' AS หมายเหตุ
FROM person p
LEFT JOIN ctitle ct ON ct.titlecode = p.prename
LEFT JOIN house h ON h.hcode = p.hcode AND h.pcucode = p.pcucodeperson
WHERE p.typelive IN ('1','3')
  AND TIMESTAMPDIFF(YEAR, p.birth, '2026-10-01') BETWEEN 6 AND 12
  AND NOT EXISTS (
    SELECT 1 FROM visit v
    INNER JOIN visitdental vd ON vd.visitno = v.visitno AND vd.pcucode = v.pcucode
    WHERE v.pid = p.pid AND v.pcucodeperson = p.pcucodeperson
      AND vd.procedcode = '2377030'
      AND v.visitdate BETWEEN '2026-10-01' AND '2027-09-30'
  )
ORDER BY h.villcode, p.fname;`,
    columns: [
      { name: 'รหัสตัวชี้วัด', meaning: 'กำหนดเป็น sealant_6_12 เพื่อให้กรองตรงตัวชี้วัดเคลือบหลุมร่องฟัน', requiredNote: 'จำเป็น' },
      { name: 'กลุ่มวัย', meaning: 'กำหนดเป็น 6-12 ปี', requiredNote: 'จำเป็น' },
      { name: 'หมู่บ้าน', meaning: 'ใช้สรุปยอดค้างตามหมู่บ้านและพิมพ์ใบลงพื้นที่', requiredNote: 'จำเป็น' },
      { name: 'หมายเหตุ', meaning: 'ระบุชื่อโรงเรียนหรือซี่ฟันที่ต้องเคลือบ', requiredNote: 'แนะนำ' },
    ],
  },
  {
    id: 'sql_elderly_denture',
    title: 'คัดกรองผู้สูงอายุ 60+ ที่สูญเสียฟัน / รอคิวใส่ฟันเทียมถอดได้',
    category: 'elderly',
    categoryLabel: 'ผู้สูงอายุ / ฟันเทียม',
    description:
      'ดึงรายชื่อผู้สูงอายุที่มีประวัติคัดกรองรอยโรคช่องปากหรือสูญเสียฟันหลายซี่ แต่ยังไม่ได้รับหัตถการใส่ฟันเทียมถอดได้ในปีงบปัจจุบัน',
    targetUploadPage: 'หน้า กลุ่มเป้าหมาย > ปุ่ม "นำเข้า CSV / Excel"',
    hosxpSql: `SELECT
  CONCAT(LEFT(p.cid,1),'-',SUBSTR(p.cid,2,4),'-',SUBSTR(p.cid,6,5),'-xx-x') AS เลขบัตร_ย่อ,
  CONCAT(p.pname, p.fname, ' ', p.lname) AS ชื่อ_นามสกุล,
  'ผู้สูงอายุ 60+' AS กลุ่มวัย,
  CONCAT('ม.', IFNULL(h.village_moo,'-'), ' ', IFNULL(v.village_name,'')) AS หมู่บ้าน,
  (SELECT hospitalcode FROM opdconfig LIMIT 1) AS รหัสหน่วยบริการ,
  'denture_elderly' AS รหัสตัวชี้วัด,
  'ยังไม่ได้รับบริการ' AS สถานะ,
  '' AS วันนัดติดตาม,
  IFNULL(p.mobile_phone_number, '') AS เบอร์โทร,
  'ส่งต่อพิมพ์ปากใส่ฟันเทียม รพ.ดอนพุด' AS หมายเหตุ
FROM person p
LEFT JOIN house h ON h.house_id = p.house_id
LEFT JOIN village v ON v.village_id = h.village_id
WHERE p.house_regist_type_id IN (1, 3)
  AND TIMESTAMPDIFF(YEAR, p.birthdate, '2026-10-01') >= 60
  AND EXISTS (
    SELECT 1 FROM patient pt
    INNER JOIN dtmain dt ON dt.hn = pt.hn AND dt.icd10tm IN ('2330090', '2387010')
    WHERE pt.cid = p.cid
  )
  AND NOT EXISTS (
    SELECT 1 FROM patient pt
    INNER JOIN dtmain dt ON dt.hn = pt.hn AND dt.icd10tm = '2330030'
    INNER JOIN ovst o ON o.vn = dt.vn AND o.vstdate BETWEEN '2026-10-01' AND '2027-09-30'
    WHERE pt.cid = p.cid
  )
ORDER BY h.village_moo, p.fname;`,
    jhcisSql: `SELECT
  CONCAT(LEFT(p.idcard,1),'-',SUBSTR(p.idcard,2,4),'-',SUBSTR(p.idcard,6,5),'-xx-x') AS เลขบัตร_ย่อ,
  CONCAT(IFNULL(ct.titlename,''), p.fname, ' ', p.lname) AS ชื่อ_นามสกุล,
  'ผู้สูงอายุ 60+' AS กลุ่มวัย,
  CONCAT('ม.', IFNULL(h.villcode,'-')) AS หมู่บ้าน,
  p.pcucodeperson AS รหัสหน่วยบริการ,
  'denture_elderly' AS รหัสตัวชี้วัด,
  'ยังไม่ได้รับบริการ' AS สถานะ,
  '' AS วันนัดติดตาม,
  IFNULL(p.telephoneperson, '') AS เบอร์โทร,
  'ประเมินความจำเป็นใส่ฟันเทียม' AS หมายเหตุ
FROM person p
LEFT JOIN ctitle ct ON ct.titlecode = p.prename
LEFT JOIN house h ON h.hcode = p.hcode AND h.pcucode = p.pcucodeperson
WHERE p.typelive IN ('1','3')
  AND TIMESTAMPDIFF(YEAR, p.birth, '2026-10-01') >= 60
  AND NOT EXISTS (
    SELECT 1 FROM visit v
    INNER JOIN visitdental vd ON vd.visitno = v.visitno AND vd.pcucode = v.pcucode
    WHERE v.pid = p.pid AND v.pcucodeperson = p.pcucodeperson
      AND vd.procedcode = '2330030'
      AND v.visitdate BETWEEN '2026-10-01' AND '2027-09-30'
  )
ORDER BY h.villcode, p.fname;`,
    columns: [
      { name: 'รหัสตัวชี้วัด', meaning: 'denture_elderly (บริการใส่ฟันเทียมผู้สูงอายุ)', requiredNote: 'จำเป็น' },
      { name: 'กลุ่มวัย', meaning: 'ผู้สูงอายุ 60+', requiredNote: 'จำเป็น' },
      { name: 'หมายเหตุ', meaning: 'ระบุสถานะฟันเทียม (ทั้งปาก/บางส่วน) หรือคิวส่งต่อ รพ.ดอนพุด', requiredNote: 'แนะนำ' },
    ],
  },
  {
    id: 'sql_village_target_all',
    title: 'ดึงทะเบียนหญิงตั้งครรภ์ (ANC) เพื่อติดตามตรวจช่องปาก',
    category: 'targets',
    categoryLabel: 'ทะเบียนกลุ่มเป้าหมาย',
    description:
      'ค้นหาหญิงตั้งครรภ์ที่ขึ้นทะเบียนฝากครรภ์อยู่ระหว่างตั้งครรภ์แต่ยังไม่มีประวัติตรวจสุขภาพช่องปากหรือขูดหินน้ำลาย (2330020)',
    targetUploadPage: 'หน้า กลุ่มเป้าหมาย > ปุ่ม "นำเข้า CSV / Excel"',
    hosxpSql: `SELECT
  CONCAT(LEFT(p.cid,1),'-',SUBSTR(p.cid,2,4),'-',SUBSTR(p.cid,6,5),'-xx-x') AS เลขบัตร_ย่อ,
  CONCAT(p.pname, p.fname, ' ', p.lname) AS ชื่อ_นามสกุล,
  'หญิงตั้งครรภ์' AS กลุ่มวัย,
  CONCAT('ม.', IFNULL(h.village_moo,'-'), ' ', IFNULL(v.village_name,'')) AS หมู่บ้าน,
  (SELECT hospitalcode FROM opdconfig LIMIT 1) AS รหัสหน่วยบริการ,
  'access_all_rights' AS รหัสตัวชี้วัด,
  IF(MAX(dt.vn) IS NOT NULL, 'ได้รับบริการแล้ว', 'ยังไม่ได้รับบริการ') AS สถานะ,
  '' AS วันนัดติดตาม,
  IFNULL(p.mobile_phone_number, '') AS เบอร์โทร,
  CONCAT('ANC ครรภ์ที่ ', IFNULL(pa.preg_no, '-')) AS หมายเหตุ
FROM person_anc pa
INNER JOIN person p ON p.person_id = pa.person_id
LEFT JOIN house h ON h.house_id = p.house_id
LEFT JOIN village v ON v.village_id = h.village_id
LEFT JOIN patient pt ON pt.cid = p.cid
LEFT JOIN dtmain dt ON dt.hn = pt.hn AND dt.icd10tm = '2330020'
WHERE pa.discharge = 'N'
GROUP BY pa.person_anc_id
ORDER BY h.village_moo, p.fname;`,
    jhcisSql: `SELECT
  CONCAT(LEFT(p.idcard,1),'-',SUBSTR(p.idcard,2,4),'-',SUBSTR(p.idcard,6,5),'-xx-x') AS เลขบัตร_ย่อ,
  CONCAT(IFNULL(ct.titlename,''), p.fname, ' ', p.lname) AS ชื่อ_นามสกุล,
  'หญิงตั้งครรภ์' AS กลุ่มวัย,
  CONCAT('ม.', IFNULL(h.villcode,'-')) AS หมู่บ้าน,
  p.pcucodeperson AS รหัสหน่วยบริการ,
  'access_all_rights' AS รหัสตัวชี้วัด,
  'ยังไม่ได้รับบริการ' AS สถานะ,
  '' AS วันนัดติดตาม,
  IFNULL(p.telephoneperson, '') AS เบอร์โทร,
  CONCAT('ANC ครรภ์ที่ ', IFNULL(anc.pregno, '-')) AS หมายเหตุ
FROM visitancpregnancy anc
INNER JOIN person p ON p.pid = anc.pid AND p.pcucodeperson = anc.pcucodeperson
LEFT JOIN ctitle ct ON ct.titlecode = p.prename
LEFT JOIN house h ON h.hcode = p.hcode AND h.pcucode = p.pcucodeperson
WHERE anc.datefinish IS NULL
ORDER BY h.villcode, p.fname;`,
    columns: [
      { name: 'กลุ่มวัย', meaning: 'กำหนดเป็น หญิงตั้งครรภ์', requiredNote: 'จำเป็น' },
      { name: 'สถานะ', meaning: 'ยังไม่ได้รับบริการ / ได้รับบริการแล้ว', requiredNote: 'จำเป็น' },
      { name: 'หมายเหตุ', meaning: 'เลขครรภ์ที่สำหรับตรวจเชื่อมโยงรหัส Error 42 (C-ANC-03)', requiredNote: 'แนะนำ' },
    ],
  },
];
