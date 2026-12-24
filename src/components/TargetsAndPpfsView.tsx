import {
  Calendar,
  Download,
  FileSpreadsheet,
  MapPin,
  Plus,
  Printer,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { DENTAL_KPI_DEFINITIONS, DONPHUT_FACILITIES } from '../data/donphutData';
import {
  AppointmentStatus,
  File43AuditItem,
  File43PersonErrorRecord,
  PpfsActivityItem,
  TargetPersonRecord,
} from '../types/dental';
import {
  downloadTargetsImportTemplateExcel,
  exportTargetListExcel,
} from '../utils/exportReport';
import { File43AuditPanel } from './File43AuditPanel';
import { PpfsErrorCodePersonPanel } from './PpfsErrorCodePersonPanel';
import {
  ErrorRangeFilter,
  PpfsFacilityErrorChart,
} from './PpfsFacilityErrorChart';

interface TargetsViewProps {
  targets: TargetPersonRecord[];
  selectedFacility: string;
  onImportTargets: (records: TargetPersonRecord[]) => void;
  onAddTargetPerson: (person: TargetPersonRecord) => void;
  onToggleReceived: (id: string) => void;
  onUpdateAppointment: (
    id: string,
    patch: { appointmentDate?: string; appointmentStatus?: AppointmentStatus },
  ) => void;
  onClearImported: () => void;
}

function isAppointmentThisWeek(dateStr?: string): boolean {
  if (!dateStr) return false;
  // Support ISO YYYY-MM-DD (or BE year like 2569-12-28 if normalized)
  const parts = dateStr.trim().split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return false;
  const year = parts[0] > 2400 ? parts[0] - 543 : parts[0];
  const target = new Date(year, parts[1] - 1, parts[2]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  return diffDays >= 0 && diffDays <= 7;
}

export function TargetsView({
  targets,
  selectedFacility,
  onImportTargets,
  onAddTargetPerson,
  onToggleReceived,
  onUpdateAppointment,
  onClearImported,
}: TargetsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'this_week' | 'scheduled' | 'missed' | 'received'
  >('all');
  const [kpiFilter, setKpiFilter] = useState<string>('all');
  const [villageFilter, setVillageFilter] = useState<string>('all');
  const [importMessage, setImportMessage] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [showOutreachSheet, setShowOutreachSheet] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCid, setNewCid] = useState('');
  const [newAgeGroup, setNewAgeGroup] =
    useState<TargetPersonRecord['ageGroup']>('0-5 ปี');
  const [newVillage, setNewVillage] = useState('ม.2 ต.ดอนพุด');
  const [newFacilityId, setNewFacilityId] = useState(
    selectedFacility === 'cup-all' ? '10812' : selectedFacility,
  );
  const [newKpiId, setNewKpiId] = useState('exam_0_5');
  const [newApptDate, setNewApptDate] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNote, setNewNote] = useState('');

  const facilityScopedTargets = useMemo(() => {
    return targets.filter((t) =>
      selectedFacility === 'cup-all' ? true : t.facilityId === selectedFacility,
    );
  }, [targets, selectedFacility]);

  const weeklyCount = useMemo(
    () =>
      facilityScopedTargets.filter(
        (t) => !t.received && isAppointmentThisWeek(t.appointmentDate),
      ).length,
    [facilityScopedTargets],
  );

  const villageSummaries = useMemo(() => {
    const map = new Map<string, { village: string; total: number; pending: number }>();
    for (const t of facilityScopedTargets) {
      const existing = map.get(t.village) ?? {
        village: t.village,
        total: 0,
        pending: 0,
      };
      existing.total += 1;
      if (!t.received) existing.pending += 1;
      map.set(t.village, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.pending - a.pending);
  }, [facilityScopedTargets]);

  const filtered = useMemo(() => {
    return facilityScopedTargets.filter((t) => {
      if (villageFilter !== 'all' && t.village !== villageFilter) return false;
      if (statusFilter === 'pending' && t.received) return false;
      if (statusFilter === 'received' && !t.received) return false;
      if (
        statusFilter === 'this_week' &&
        (t.received || !isAppointmentThisWeek(t.appointmentDate))
      ) {
        return false;
      }
      if (
        statusFilter === 'scheduled' &&
        (t.received || t.appointmentStatus !== 'scheduled')
      ) {
        return false;
      }
      if (
        statusFilter === 'missed' &&
        (t.received || t.appointmentStatus !== 'missed')
      ) {
        return false;
      }
      if (kpiFilter !== 'all' && t.kpiId !== kpiFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        return (
          t.fullName.toLowerCase().includes(q) ||
          t.village.toLowerCase().includes(q) ||
          t.cidMasked.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [facilityScopedTargets, villageFilter, statusFilter, kpiFilter, searchTerm]);

  const outreachGroups = useMemo(() => {
    const pendingList = filtered.filter((t) => !t.received);
    const map = new Map<string, TargetPersonRecord[]>();
    for (const item of pendingList) {
      const list = map.get(item.village) ?? [];
      list.push(item);
      map.set(item.village, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'th'));
  }, [filtered]);

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const apptDate = newApptDate.trim();
    const record: TargetPersonRecord = {
      id: `custom-${Date.now()}`,
      cidMasked: newCid.trim() || '1-1906-xxxxx-xx-x',
      fullName: newName.trim(),
      ageGroup: newAgeGroup,
      village: newVillage.trim() || 'อ.ดอนพุด',
      facilityId: newFacilityId,
      kpiId: newKpiId,
      received: false,
      appointmentDate: apptDate || undefined,
      appointmentStatus: apptDate ? 'scheduled' : 'unscheduled',
      phoneMasked: newPhone.trim() || undefined,
      note: newNote.trim() || 'เพิ่มรายชื่อติดตามในพื้นที่',
      source: 'imported',
    };
    onAddTargetPerson(record);
    setNewName('');
    setNewCid('');
    setNewApptDate('');
    setNewPhone('');
    setNewNote('');
    setShowAddForm(false);
    setImportMessage(`เพิ่มรายชื่อ "${record.fullName}" ลงทะเบียนติดตามเรียบร้อย`);
  };

  const handleFileImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);

      const parsed: TargetPersonRecord[] = rows.slice(0, 500).map((row, index) => {
        const rawName = String(
          row['ชื่อ_นามสกุล'] ??
            row['ชื่อ-สกุล'] ??
            row['name'] ??
            row['fullName'] ??
            `ผู้รับบริการ #${index + 1}`,
        );
        const rawCid = String(
          row['cid'] ?? row['เลขบัตร'] ?? row['เลขบัตร_ย่อ'] ?? 'x-xxxx-xxxxx-xx-x',
        );
        const rawVillage = String(
          row['ที่อยู่'] ?? row['หมู่บ้าน'] ?? row['village'] ?? 'อ.ดอนพุด',
        );
        const rawFacility = String(
          row['hospcode'] ?? row['รหัสหน่วย'] ?? row['รหัสหน่วยบริการ'] ?? '10812',
        );
        const matchedUnit = DONPHUT_FACILITIES.find(
          (f) => f.hospcode === rawFacility || f.id === rawFacility,
        );
        const rawKpi = String(row['รหัสตัวชี้วัด'] ?? row['kpiId'] ?? 'exam_0_5');
        const validKpi =
          DENTAL_KPI_DEFINITIONS.find((k) => k.id === rawKpi)?.id ?? 'exam_0_5';
        const rawStatus = String(row['สถานะ'] ?? row['received'] ?? '');
        const received =
          rawStatus === 'true' ||
          rawStatus === '1' ||
          rawStatus.includes('ได้รับแล้ว') ||
          rawStatus.includes('ได้รับบริการแล้ว');
        const apptDate = String(
          row['วันนัดติดตาม'] ?? row['appointmentDate'] ?? '',
        ).trim();
        const phoneMasked = String(
          row['เบอร์โทร'] ?? row['phoneMasked'] ?? '',
        ).trim();

        return {
          id: `imp-${Date.now()}-${index}`,
          cidMasked: rawCid,
          fullName: rawName,
          ageGroup:
            (String(row['กลุ่มวัย'] ?? '') as TargetPersonRecord['ageGroup']) ||
            '0-5 ปี',
          village: rawVillage,
          facilityId: matchedUnit?.id ?? '10812',
          kpiId: validKpi,
          received,
          appointmentDate: apptDate || undefined,
          appointmentStatus: received
            ? 'completed'
            : apptDate
              ? 'scheduled'
              : 'unscheduled',
          phoneMasked: phoneMasked || undefined,
          note: String(row['หมายเหตุ'] ?? row['note'] ?? 'นำเข้าจากไฟล์ภายใน'),
          source: 'imported',
        };
      });

      if (parsed.length === 0) {
        setImportMessage('ไม่พบข้อมูลแถวในไฟล์ที่เลือก');
        return;
      }

      onImportTargets(parsed);
      setVillageFilter('all');
      setImportMessage(
        `นำเข้ากลุ่มเป้าหมายจำนวน ${parsed.length} รายเรียบร้อย (เก็บเฉพาะในเบราว์เซอร์)`,
      );
    } catch {
      setImportMessage('ไม่สามารถอ่านไฟล์ได้ กรุณาใช้ไฟล์ .xlsx หรือ .csv ตามเทมเพลต');
    } finally {
      e.target.value = '';
    }
  };

  const pendingCount = filtered.filter((t) => !t.received).length;

  return (
    <div className="space-y-4">
      {/* ใบลงพื้นที่หมู่บ้านสำหรับพิมพ์ A4 */}
      {showOutreachSheet && (
        <section className="rounded-xl border border-indigo-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                ใบลงพื้นที่ติดตามกลุ่มเป้าหมายทันตสาธารณสุข คปสอ.ดอนพุด
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                เฉพาะผู้ที่ยังไม่ได้รับบริการ ({outreachGroups.reduce((s, g) => s + g[1].length, 0)} ราย จาก{' '}
                {outreachGroups.length} หมู่บ้าน) ·{' '}
                {villageFilter === 'all' ? 'ทุกหมู่บ้านในขอบเขต' : `พื้นที่ ${villageFilter}`}
              </p>
            </div>
            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <Printer className="h-3.5 w-3.5" />
                สั่งพิมพ์ใบลงพื้นที่
              </button>
              <button
                type="button"
                onClick={() => setShowOutreachSheet(false)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" />
                ปิดหน้าใบลงพื้นที่
              </button>
            </div>
          </div>

          {outreachGroups.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              ไม่มีรายชื่อค้างติดตามตามตัวกรองที่เลือกในขณะนี้
            </p>
          ) : (
            <div className="space-y-5">
              {outreachGroups.map(([village, people]) => (
                <div key={village} className="print-break-inside-avoid space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-300 pb-1">
                    <h3 className="text-sm font-bold text-slate-900">
                      พื้นที่: {village}
                    </h3>
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      จำนวนค้างติดตาม {people.length} ราย
                    </span>
                  </div>
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-300 bg-slate-50 text-slate-700">
                        <th className="w-10 px-2 py-2">ที่</th>
                        <th className="px-2 py-2">ชื่อ–นามสกุล</th>
                        <th className="px-2 py-2">กลุ่มวัย</th>
                        <th className="px-2 py-2">เบอร์ติดต่อ</th>
                        <th className="px-2 py-2">บริการที่ติดตาม / หมายเหตุ</th>
                        <th className="px-2 py-2">วันนัด</th>
                        <th className="w-28 px-2 py-2 text-center">ผลลงพื้นที่ / ลายเซ็น</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {people.map((p, idx) => {
                        const kpiTitle =
                          DENTAL_KPI_DEFINITIONS.find((k) => k.id === p.kpiId)?.title ??
                          p.kpiId;
                        return (
                          <tr key={p.id}>
                            <td className="px-2 py-2 font-mono tabular-nums">{idx + 1}</td>
                            <td className="px-2 py-2 font-medium text-slate-900">
                              {p.fullName}
                            </td>
                            <td className="px-2 py-2 whitespace-nowrap">{p.ageGroup}</td>
                            <td className="px-2 py-2 font-mono whitespace-nowrap">
                              {p.phoneMasked ?? '-'}
                            </td>
                            <td className="px-2 py-2 text-slate-700">
                              {kpiTitle}
                              {p.note ? ` · ${p.note}` : ''}
                            </td>
                            <td className="px-2 py-2 font-mono whitespace-nowrap">
                              {p.appointmentDate ?? 'ยังไม่นัด'}
                            </td>
                            <td className="px-2 py-2 border-l border-slate-200 text-center text-slate-400">
                              [ ] พบ / [ ] ไม่พบ
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className={`rounded-xl border border-slate-200 bg-white p-5 space-y-4 ${showOutreachSheet ? 'no-print' : ''}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              รายชื่อกลุ่มเป้าหมายแยกตามหมู่บ้านและนัดหมายติดตามรายบุคคล
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              MOPH HDC Open Data ไม่เปิดเผยข้อมูลรายบุคคล (PDPA) · เพิ่มรายชื่อเอง นำเข้าจาก HOSxP/JHCIS กรองคิวนัดสัปดาห์นี้ และพิมพ์ใบลงพื้นที่รายหมู่บ้านได้ทันที
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-800 hover:bg-indigo-100 transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มรายชื่อใหม่
            </button>
            <button
              type="button"
              onClick={() => setShowOutreachSheet((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                showOutreachSheet
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Printer className="h-3.5 w-3.5" />
              ใบลงพื้นที่หมู่บ้าน
            </button>
            <button
              type="button"
              onClick={downloadTargetsImportTemplateExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              เทมเพลต Excel
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap">
              <Upload className="h-3.5 w-3.5" />
              นำเข้า CSV / Excel
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileImport}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                exportTargetListExcel(
                  filtered,
                  DONPHUT_FACILITIES,
                  statusFilter === 'pending' ? 'ยังไม่ได้รับบริการ' : 'กลุ่มเป้าหมาย',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              ส่งออก Excel
            </button>
          </div>
        </div>

        {/* ฟอร์มเพิ่มรายชื่อใหม่ */}
        {showAddForm && (
          <form
            onSubmit={handleManualSubmit}
            className="no-print rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-indigo-900">
                เพิ่มรายชื่อกลุ่มเป้าหมายเข้าสู่ทะเบียนติดตาม (เก็บเฉพาะในเบราว์เซอร์)
              </h3>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                ปิด
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-[11px] font-medium text-slate-700">
                  ชื่อ–นามสกุล *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="เช่น ด.ช. กิตติพงษ์ แสงทอง"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700">
                  หมู่บ้าน / ตำบล *
                </label>
                <input
                  type="text"
                  required
                  value={newVillage}
                  onChange={(e) => setNewVillage(e.target.value)}
                  placeholder="เช่น ม.2 ต.ดอนพุด"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700">
                  หน่วยบริการรับผิดชอบ
                </label>
                <select
                  value={newFacilityId}
                  onChange={(e) => setNewFacilityId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {DONPHUT_FACILITIES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.shortName} ({f.hospcode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700">
                  กลุ่มวัย
                </label>
                <select
                  value={newAgeGroup}
                  onChange={(e) =>
                    setNewAgeGroup(e.target.value as TargetPersonRecord['ageGroup'])
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  <option value="0-5 ปี">0-5 ปี</option>
                  <option value="6-12 ปี">6-12 ปี</option>
                  <option value="ผู้สูงอายุ 60+">ผู้สูงอายุ 60+</option>
                  <option value="หญิงตั้งครรภ์">หญิงตั้งครรภ์</option>
                  <option value="ทั่วไป">ทั่วไป</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700">
                  ตัวชี้วัดที่ติดตาม
                </label>
                <select
                  value={newKpiId}
                  onChange={(e) => setNewKpiId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  {DENTAL_KPI_DEFINITIONS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700">
                  วันนัดติดตาม
                </label>
                <input
                  type="date"
                  value={newApptDate}
                  onChange={(e) => setNewApptDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700">
                  เบอร์โทรศัพท์ติดต่อ
                </label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="08x-xxx-xxxx"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700">
                  เลขบัตรย่อ / หมายเหตุ
                </label>
                <div className="mt-1 flex gap-1.5">
                  <input
                    type="text"
                    value={newCid}
                    onChange={(e) => setNewCid(e.target.value)}
                    placeholder="1-1906-..."
                    className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="หมายเหตุ"
                    className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                บันทึกรายชื่อ
              </button>
            </div>
          </form>
        )}

        {importMessage && (
          <div className="flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
            <span>{importMessage}</span>
            <button
              type="button"
              onClick={() => {
                setImportMessage(null);
                onClearImported();
              }}
              className="font-medium underline hover:text-indigo-950"
            >
              ล้างข้อมูลนำเข้า/เพิ่มเอง
            </button>
          </div>
        )}

        {/* สรุปรายหมู่บ้าน (Village Chips/Selector) */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <MapPin className="h-3.5 w-3.5 text-indigo-600" />
            กรองตามหมู่บ้าน / ตำบลในเขตบริการ
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setVillageFilter('all')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                villageFilter === 'all'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              ทุกหมู่บ้าน ({facilityScopedTargets.length})
            </button>
            {villageSummaries.map((v) => (
              <button
                key={v.village}
                type="button"
                onClick={() => setVillageFilter(v.village)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  villageFilter === v.village
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {v.village} · ค้าง{' '}
                <span className="font-mono tabular-nums font-semibold">{v.pending}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ค้นหาชื่อ-สกุล, หมู่บ้าน, หรือเลขบัตร..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                ['all', 'ทั้งหมด'],
                ['pending', 'ยังไม่ได้รับ'],
                ['this_week', `คิวนัดสัปดาห์นี้ (${weeklyCount})`],
                ['scheduled', 'นัดหมายแล้ว'],
                ['missed', 'ผิดนัด'],
                ['received', 'ได้รับแล้ว'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={kpiFilter}
            onChange={(e) => setKpiFilter(e.target.value)}
            aria-label="กรองตามตัวชี้วัด"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">ทุกตัวชี้วัด</option>
            {DENTAL_KPI_DEFINITIONS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.title}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-500 font-mono tabular-nums">
          แสดง {filtered.length} รายการ · ยังไม่ได้รับบริการ {pendingCount} ราย
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-3 py-2.5">ชื่อ–นามสกุล / เบอร์ติดต่อ</th>
                <th className="px-3 py-2.5">หมู่บ้าน · หน่วย</th>
                <th className="px-3 py-2.5">วันนัดติดตาม</th>
                <th className="px-3 py-2.5">สถานะนัดหมาย</th>
                <th className="px-3 py-2.5">สถานะบริการ</th>
                <th className="no-print px-3 py-2.5 text-right">ปรับสถานะ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                    ไม่พบรายชื่อที่ตรงกับเงื่อนไขการค้นหา
                  </td>
                </tr>
              ) : (
                filtered.map((person) => {
                  const unit = DONPHUT_FACILITIES.find(
                    (f) => f.id === person.facilityId,
                  );
                  const apptStatus = person.appointmentStatus ?? 'unscheduled';
                  return (
                    <tr key={person.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900">{person.fullName}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {person.cidMasked} · {person.ageGroup}
                          {person.phoneMasked ? ` · ${person.phoneMasked}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-700">
                        <div className="font-medium text-slate-800">{person.village}</div>
                        <div className="text-slate-500">
                          {unit?.shortName ?? person.facilityId}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        <div className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <input
                            type="date"
                            aria-label={`วันนัด ${person.fullName}`}
                            value={person.appointmentDate ?? ''}
                            onChange={(e) =>
                              onUpdateAppointment(person.id, {
                                appointmentDate: e.target.value,
                                appointmentStatus: e.target.value
                                  ? 'scheduled'
                                  : 'unscheduled',
                              })
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px] text-slate-700"
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        <select
                          value={apptStatus}
                          aria-label={`สถานะนัด ${person.fullName}`}
                          onChange={(e) =>
                            onUpdateAppointment(person.id, {
                              appointmentStatus: e.target.value as AppointmentStatus,
                            })
                          }
                          className={`rounded border px-2 py-1 text-xs font-medium ${
                            apptStatus === 'missed'
                              ? 'border-rose-300 bg-rose-50 text-rose-700'
                              : apptStatus === 'completed'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                : apptStatus === 'scheduled'
                                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                                  : 'border-slate-300 bg-white text-slate-600'
                          }`}
                        >
                          <option value="unscheduled">ยังไม่นัดหมาย</option>
                          <option value="scheduled">นัดติดตามแล้ว</option>
                          <option value="missed">ผิดนัด (ต้องโทรซ้ำ)</option>
                          <option value="completed">มาตามนัดแล้ว</option>
                        </select>
                      </td>
                      <td className="px-3 py-2.5 text-xs font-semibold whitespace-nowrap">
                        <span
                          className={
                            person.received ? 'text-emerald-700' : 'text-rose-700'
                          }
                        >
                          {person.received ? 'ได้รับบริการแล้ว' : 'ยังไม่ได้รับบริการ'}
                        </span>
                      </td>
                      <td className="no-print px-3 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleReceived(person.id)}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {person.received ? 'ทำเครื่องหมายค้าง' : 'บันทึกบริการแล้ว'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

interface PpfsViewProps {
  activities: PpfsActivityItem[];
  selectedFacility: string;
  auditItems: File43AuditItem[];
  resolvedAuditIds: string[];
  onToggleAuditResolved: (id: string) => void;
  personErrorRecords: File43PersonErrorRecord[];
  resolvedPersonErrorIds: string[];
  onTogglePersonErrorResolved: (id: string) => void;
  hospcodes?: Record<string, string>;
  isUploadedAuditSource?: boolean;
  onUploadAuditItems?: (
    items: File43AuditItem[],
    personErrors?: File43PersonErrorRecord[],
  ) => void;
  onClearUploadedAudit?: () => void;
}

export function PpfsView({
  activities,
  selectedFacility,
  auditItems,
  resolvedAuditIds,
  onToggleAuditResolved,
  personErrorRecords,
  resolvedPersonErrorIds,
  onTogglePersonErrorResolved,
  hospcodes,
  isUploadedAuditSource,
  onUploadAuditItems,
  onClearUploadedAudit,
}: PpfsViewProps) {
  const [chartFacilityFilter, setChartFacilityFilter] = useState<string>(selectedFacility);
  const [errorRangeFilter, setErrorRangeFilter] = useState<ErrorRangeFilter>('all');
  const [selectedErrorCode, setSelectedErrorCode] = useState<string>('all');
  const [onlyPendingErrors, setOnlyPendingErrors] = useState<boolean>(true);
  const [revenueViewMode, setRevenueViewMode] = useState<'activity' | 'facility'>('activity');

  useEffect(() => {
    setChartFacilityFilter(selectedFacility);
  }, [selectedFacility]);

  const unitIds =
    selectedFacility === 'cup-all'
      ? DONPHUT_FACILITIES.map((f) => f.id)
      : [selectedFacility];

  const totals = useMemo(() => {
    let claimed = 0;
    let target = 0;
    let rejected = 0;
    let grossAmount = 0;
    let netClaimedBaht = 0;
    let rejectedLossBaht = 0;
    let remainingGapBaht = 0;
    let targetFullBaht = 0;
    for (const act of activities) {
      for (const uid of unitIds) {
        const c = act.facilityCounts[uid];
        if (c) {
          claimed += c.claimed;
          target += c.target;
          rejected += c.rejected;
          grossAmount += c.claimed * act.unitPriceBaht;
          const netCount = Math.max(0, c.claimed - c.rejected);
          netClaimedBaht += netCount * act.unitPriceBaht;
          rejectedLossBaht += c.rejected * act.unitPriceBaht;
          remainingGapBaht += Math.max(0, c.target - c.claimed) * act.unitPriceBaht;
          targetFullBaht += Math.max(c.target, c.claimed) * act.unitPriceBaht;
        }
      }
    }
    return {
      claimed,
      target,
      rejected,
      amount: grossAmount,
      netClaimedBaht,
      rejectedLossBaht,
      remainingGapBaht,
      totalOpportunityBaht: rejectedLossBaht + remainingGapBaht,
      targetFullBaht,
    };
  }, [activities, unitIds]);

  const revenueRows = useMemo(() => {
    if (revenueViewMode === 'activity') {
      return activities.map((act) => {
        let claimed = 0;
        let target = 0;
        let rejected = 0;
        for (const uid of unitIds) {
          const c = act.facilityCounts[uid];
          if (c) {
            claimed += c.claimed;
            target += c.target;
            rejected += c.rejected;
          }
        }
        const netClaimedBaht = Math.max(0, claimed - rejected) * act.unitPriceBaht;
        const rejectedLossBaht = rejected * act.unitPriceBaht;
        const remainingGapBaht = Math.max(0, target - claimed) * act.unitPriceBaht;
        const potentialBaht = Math.max(target, claimed) * act.unitPriceBaht;
        const realizationPct = potentialBaht > 0 ? (netClaimedBaht / potentialBaht) * 100 : 0;
        return {
          key: act.id,
          code: act.code,
          label: act.title,
          subLabel: `${act.targetGroup} · ${act.unitPriceBaht.toLocaleString()} ฿/ครั้ง`,
          netClaimedBaht,
          rejectedLossBaht,
          remainingGapBaht,
          totalMissedBaht: rejectedLossBaht + remainingGapBaht,
          potentialBaht,
          realizationPct,
        };
      });
    }

    return DONPHUT_FACILITIES.filter((f) => unitIds.includes(f.id)).map((unit) => {
      let netClaimedBaht = 0;
      let rejectedLossBaht = 0;
      let remainingGapBaht = 0;
      let potentialBaht = 0;
      for (const act of activities) {
        const c = act.facilityCounts[unit.id];
        if (!c) continue;
        netClaimedBaht += Math.max(0, c.claimed - c.rejected) * act.unitPriceBaht;
        rejectedLossBaht += c.rejected * act.unitPriceBaht;
        remainingGapBaht += Math.max(0, c.target - c.claimed) * act.unitPriceBaht;
        potentialBaht += Math.max(c.target, c.claimed) * act.unitPriceBaht;
      }
      const realizationPct = potentialBaht > 0 ? (netClaimedBaht / potentialBaht) * 100 : 0;
      return {
        key: unit.id,
        code: unit.hospcode,
        label: unit.shortName,
        subLabel: unit.tambon,
        netClaimedBaht,
        rejectedLossBaht,
        remainingGapBaht,
        totalMissedBaht: rejectedLossBaht + remainingGapBaht,
        potentialBaht,
        realizationPct,
      };
    });
  }, [revenueViewMode, activities, unitIds]);

  const netPct =
    totals.targetFullBaht > 0 ? (totals.netClaimedBaht / totals.targetFullBaht) * 100 : 0;
  const rejectedPct =
    totals.targetFullBaht > 0 ? (totals.rejectedLossBaht / totals.targetFullBaht) * 100 : 0;
  const gapPct =
    totals.targetFullBaht > 0 ? (totals.remainingGapBaht / totals.targetFullBaht) * 100 : 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">บริการเบิกจ่าย PPFS สะสม</div>
          <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {totals.claimed.toLocaleString()} ครั้ง
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            เป้าหมาย {totals.target.toLocaleString()} ครั้ง (
            {totals.target > 0 ? ((totals.claimed / totals.target) * 100).toFixed(1) : '0.0'}%)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">เบิกได้จริงสุทธิ (หักติด C)</div>
          <div className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {totals.netClaimedBaht.toLocaleString()} บาท
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            {netPct.toFixed(1)}% ของมูลค่าเป้าเต็ม {totals.targetFullBaht.toLocaleString()} ฿
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">เสียโอกาสจากติด C</div>
          <div className="mt-1 font-display text-2xl font-bold text-rose-700 tabular-nums">
            {totals.rejectedLossBaht.toLocaleString()} บาท
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            {totals.rejected.toLocaleString()} รายการรอแก้ 43 แฟ้ม
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">โอกาสเพิ่มจากยังไม่ครบเป้า</div>
          <div className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {totals.remainingGapBaht.toLocaleString()} บาท
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            รวมเสียโอกาสทั้งหมด {totals.totalOpportunityBaht.toLocaleString()} ฿
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            รายละเอียดบริการส่งเสริมป้องกันโรคช่องปาก (PPFS · สปสช.)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">รหัส</th>
                <th className="px-4 py-3">กิจกรรม PPFS ทันตกรรม</th>
                <th className="px-4 py-3">กลุ่มเป้าหมาย</th>
                <th className="px-4 py-3 text-right">อัตรา/ครั้ง</th>
                <th className="px-4 py-3 text-right">ผลงาน/เป้า</th>
                <th className="px-4 py-3 text-right">ติด C</th>
                <th className="px-4 py-3 text-right">มูลค่าประมาณการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activities.map((act) => {
                let claimed = 0;
                let target = 0;
                let rejected = 0;
                for (const uid of unitIds) {
                  const c = act.facilityCounts[uid];
                  if (c) {
                    claimed += c.claimed;
                    target += c.target;
                    rejected += c.rejected;
                  }
                }
                const pct = target > 0 ? (claimed / target) * 100 : 0;
                return (
                  <tr key={act.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {act.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{act.title}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {act.targetGroup}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {act.unitPriceBaht.toLocaleString()} ฿
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-slate-900">
                        {claimed.toLocaleString()}
                      </span>{' '}
                      / {target.toLocaleString()} ({pct.toFixed(1)}%)
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      <span className={rejected > 0 ? 'font-semibold text-rose-700' : 'text-slate-400'}>
                        {rejected}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {(claimed * act.unitPriceBaht).toLocaleString()} ฿
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ตารางสรุปเงิน PPFS ที่เบิกได้จริง vs ที่เสียโอกาส */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              สรุปเงิน PPFS ที่เบิกได้จริง vs ที่เสียโอกาส (บาท)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              เปรียบเทียบรายได้สุทธิที่เบิกได้จริงหลังหักติด C กับเงินที่เสียโอกาสจากติด C และส่วนที่ยังไม่ถึงเป้าหมาย
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs">
            <button
              type="button"
              onClick={() => setRevenueViewMode('activity')}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                revenueViewMode === 'activity'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              แยกตามกิจกรรม
            </button>
            <button
              type="button"
              onClick={() => setRevenueViewMode('facility')}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                revenueViewMode === 'facility'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              แยกตามหน่วยบริการ
            </button>
          </div>
        </div>

        {/* Visual Composition Bar */}
        <div className="border-b border-slate-100 px-5 py-3.5 bg-slate-50/50 space-y-2">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full bg-emerald-600"
              style={{ width: `${Math.min(100, netPct)}%` }}
              title={`เบิกได้จริงสุทธิ ${netPct.toFixed(1)}%`}
            />
            <div
              className="h-full bg-rose-600"
              style={{ width: `${Math.min(100, rejectedPct)}%` }}
              title={`เสียโอกาสจากติด C ${rejectedPct.toFixed(1)}%`}
            />
            <div
              className="h-full bg-amber-500"
              style={{ width: `${Math.min(100, gapPct)}%` }}
              title={`ยังไม่ถึงเป้าหมาย ${gapPct.toFixed(1)}%`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
              เบิกได้จริงสุทธิ {totals.netClaimedBaht.toLocaleString()} ฿ ({netPct.toFixed(1)}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" />
              ติด C รอแก้ไข {totals.rejectedLossBaht.toLocaleString()} ฿ ({rejectedPct.toFixed(1)}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
              ยังไม่ถึงเป้า {totals.remainingGapBaht.toLocaleString()} ฿ ({gapPct.toFixed(1)}%)
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="px-4 py-3">
                  {revenueViewMode === 'activity' ? 'กิจกรรม PPFS' : 'หน่วยบริการ'}
                </th>
                <th className="px-3 py-3 text-right">เบิกได้จริงสุทธิ (฿)</th>
                <th className="px-3 py-3 text-right">เสียโอกาสติด C (฿)</th>
                <th className="px-3 py-3 text-right">ยังไม่ถึงเป้า (฿)</th>
                <th className="px-3 py-3 text-right">เสียโอกาสรวม (฿)</th>
                <th className="px-3 py-3 text-right">มูลค่าเป้าเต็ม (฿)</th>
                <th className="px-4 py-3 text-right">อัตราเบิกได้จริง</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {revenueRows.map((row) => (
                <tr key={row.key} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.label}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {row.code} · {row.subLabel}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                    {row.netClaimedBaht.toLocaleString()}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    <span className={row.rejectedLossBaht > 0 ? 'font-semibold text-rose-700' : 'text-slate-400'}>
                      {row.rejectedLossBaht.toLocaleString()}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    <span className={row.remainingGapBaht > 0 ? 'font-medium text-amber-700' : 'text-slate-400'}>
                      {row.remainingGapBaht.toLocaleString()}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800 tabular-nums">
                    {row.totalMissedBaht.toLocaleString()}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-slate-600 tabular-nums">
                    {row.potentialBaht.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                    <span
                      className={
                        row.realizationPct >= 80
                          ? 'text-emerald-700'
                          : row.realizationPct >= 60
                            ? 'text-amber-700'
                            : 'text-rose-700'
                      }
                    >
                      {row.realizationPct.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                <td className="px-4 py-3">รวมทั้งหมดตามขอบเขตที่เลือก</td>
                <td className="px-3 py-3 text-right font-mono text-emerald-800 tabular-nums">
                  {totals.netClaimedBaht.toLocaleString()}
                </td>
                <td className="px-3 py-3 text-right font-mono text-rose-700 tabular-nums">
                  {totals.rejectedLossBaht.toLocaleString()}
                </td>
                <td className="px-3 py-3 text-right font-mono text-amber-700 tabular-nums">
                  {totals.remainingGapBaht.toLocaleString()}
                </td>
                <td className="px-3 py-3 text-right font-mono text-slate-900 tabular-nums">
                  {totals.totalOpportunityBaht.toLocaleString()}
                </td>
                <td className="px-3 py-3 text-right font-mono text-slate-700 tabular-nums">
                  {totals.targetFullBaht.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {netPct.toFixed(1)}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <PpfsFacilityErrorChart
        records={personErrorRecords}
        resolvedIds={resolvedPersonErrorIds}
        facilityFilter={chartFacilityFilter}
        onChangeFacilityFilter={setChartFacilityFilter}
        rangeFilter={errorRangeFilter}
        onChangeRangeFilter={setErrorRangeFilter}
        selectedErrorCode={selectedErrorCode}
        onChangeErrorCode={setSelectedErrorCode}
        onlyPending={onlyPendingErrors}
        onToggleOnlyPending={() => setOnlyPendingErrors((v) => !v)}
      />

      <PpfsErrorCodePersonPanel
        records={personErrorRecords}
        resolvedIds={resolvedPersonErrorIds}
        selectedFacility={chartFacilityFilter}
        onChangeFacility={setChartFacilityFilter}
        isUploadedSource={isUploadedAuditSource}
        onToggleResolved={onTogglePersonErrorResolved}
        rangeFilter={errorRangeFilter}
        selectedErrorCode={selectedErrorCode}
        onChangeErrorCode={setSelectedErrorCode}
      />

      <File43AuditPanel
        items={auditItems}
        resolvedIds={resolvedAuditIds}
        selectedFacility={chartFacilityFilter}
        onToggleResolved={onToggleAuditResolved}
        hospcodes={hospcodes}
        isUploadedSource={isUploadedAuditSource}
        onUploadAuditItems={onUploadAuditItems}
        onClearUploadedAudit={onClearUploadedAudit}
      />
    </div>
  );
}

