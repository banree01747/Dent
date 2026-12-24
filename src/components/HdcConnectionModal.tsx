import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Lightbulb,
  RefreshCw,
  Settings,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { DENTAL_KPI_DEFINITIONS } from '../data/donphutData';
import { DashboardSettings, FiscalYear, HdcSyncRecord } from '../types/dental';
import { HdcConnectionMode } from '../utils/hdcClient';

interface HdcConnectionModalProps {
  open: boolean;
  onClose: () => void;
  settings: DashboardSettings;
  fiscalYear: FiscalYear;
  syncRecords: HdcSyncRecord[];
  isSyncing: boolean;
  lastSyncError: string | null;
  connectionMode?: HdcConnectionMode | null;
  onSyncHdc: () => void;
  onOpenPreflight: () => void;
  onOpenAdmin: () => void;
}

interface FixTip {
  title: string;
  detail: string;
  action?: 'preflight' | 'admin' | 'sync';
  actionLabel?: string;
}

function getKpiTitle(kpiId: string): string {
  return DENTAL_KPI_DEFINITIONS.find((k) => k.id === kpiId)?.shortTitle ?? kpiId;
}

export function HdcConnectionModal({
  open,
  onClose,
  settings,
  fiscalYear,
  syncRecords,
  isSyncing,
  lastSyncError,
  connectionMode,
  onSyncHdc,
  onOpenPreflight,
  onOpenAdmin,
}: HdcConnectionModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const summary = useMemo(() => {
    const total = syncRecords.length;
    const okCount = syncRecords.filter((r) => r.ok).length;
    const withDonphutCount = syncRecords.filter(
      (r) => r.ok && r.donphutRecordsCount > 0,
    ).length;
    const failedRecords = syncRecords.filter((r) => !r.ok);
    const emptyRecords = syncRecords.filter(
      (r) => r.ok && r.donphutRecordsCount === 0,
    );
    return {
      total,
      okCount,
      withDonphutCount,
      failedRecords,
      emptyRecords,
    };
  }, [syncRecords]);

  const recommendations = useMemo<FixTip[]>(() => {
    const tips: FixTip[] = [];
    const hasProxy404 = Boolean(lastSyncError && lastSyncError.includes('404'));
    const has400 = summary.failedRecords.some(
      (r) => r.status === 400 || (r.error ?? '').includes('ไม่พบตาราง'),
    );
    const has429 = summary.failedRecords.some(
      (r) =>
        r.status === 429 ||
        (r.error ?? '').toLowerCase().includes('cloudflare') ||
        (r.error ?? '').includes('จำกัดการเรียก'),
    );
    const hasNetwork =
      (Boolean(lastSyncError) && !hasProxy404) ||
      summary.failedRecords.some((r) => r.status >= 500 || r.status === 0);

    if (hasProxy404) {
      tips.push({
        title: 'พบ Proxy error 404 จากเซิร์ฟเวอร์กลาง (แนะนำกดซิงค์ HDC ใหม่)',
        detail:
          'หน้าเว็บที่เปิดอยู่อาจกำลังรันแบบ Static Preview ที่ไม่มี Backend Proxy — ระบบได้เพิ่มการเชื่อมต่อตรงเข้า MOPH Open Data จากเบราว์เซอร์อัตโนมัติแล้ว กรุณากด "ซิงค์ HDC ใหม่" ด้านล่างเพื่อดึงข้อมูลทันที',
        action: 'sync',
        actionLabel: 'ซิงค์ HDC ใหม่ทันที',
      });
    }

    if (syncRecords.length === 0 && !lastSyncError) {
      tips.push({
        title: 'ยังไม่ได้ทดสอบการเชื่อมต่อ HDC ในปีงบประมาณนี้',
        detail:
          'กดปุ่ม "ซิงค์ HDC ใหม่" ด้านล่างเพื่อดึงข้อมูลล่าสุดจาก MOPH HDC Open Data ของ จ.สระบุรี (19) อ.ดอนพุด (' +
          settings.districtCode +
          ')',
        action: 'sync',
        actionLabel: 'ซิงค์ HDC ทันที',
      });
    }

    if (settings.districtCode === '1906') {
      tips.push({
        title: 'รหัสอำเภอดอนพุดควรเป็น 1907 (ไม่ใช่ 1906)',
        detail:
          'รหัส 1906 คือ อ.บ้านหมอ หากตั้งรหัสเป็น 1906 ระบบจะไม่พบแถวข้อมูลของ อ.ดอนพุด กรุณาเปลี่ยนเป็น 1907 ในหน้าตั้งค่าหรือหน้าผู้ดูแลระบบ',
        action: 'admin',
        actionLabel: 'ไปแก้ในหน้าผู้ดูแลระบบ',
      });
    }

    if (has400) {
      tips.push({
        title: 'บางตารางตอบกลับ HTTP 400 (ไม่พบชื่อตารางบน MOPH Open Data)',
        detail:
          'ตารางที่ยืนยันใช้งานได้จริงบน MOPH Open Data คือ s_dental_caries_free และ s_dental_12 ส่วนตัวชี้วัดอื่นที่ MOPH ยังไม่เปิดชื่อตารางสาธารณะ สามารถเปลี่ยนชื่อตารางในหน้าตั้งค่า หรือกรอกตัวเลข/นำเข้าไฟล์ HOSxP ในหน้าผู้ดูแลระบบได้',
        action: 'admin',
        actionLabel: 'แก้ชื่อตาราง / กรอกข้อมูลเอง',
      });
    }

    if (has429) {
      tips.push({
        title: 'พบ Error HTTP 429 หรือหน้าตรวจสอบ Cloudflare ชั่วคราว',
        detail:
          'เซิร์ฟเวอร์ MOPH Open Data จำกัดความถี่ในการเรียก API กรุณารอ 10–15 วินาทีแล้วกด "ซิงค์ HDC ใหม่" อีกครั้ง ระบบจะหน่วงเวลาเรียกทีละตารางและใช้แคชช่วยลดการชนลิมิตให้โดยอัตโนมัติ',
        action: 'sync',
        actionLabel: 'ลองซิงค์ใหม่อีกครั้ง',
      });
    }

    if (hasNetwork) {
      tips.push({
        title: 'ไม่สามารถติดต่อเซิร์ฟเวอร์ MOPH Open Data ได้ (Timeout / CORS / 5xx)',
        detail:
          'อาจเกิดจากเซิร์ฟเวอร์กระทรวงฯ ปิดปรับปรุงชั่วคราวหรือเครือข่ายจำกัดการเชื่อมต่อ ระหว่างนี้แดชบอร์ดจะแสดงข้อมูลแคชและฐานอ้างอิง คปสอ.ดอนพุด แทนโดยอัตโนมัติ สามารถลองซิงค์ใหม่ภายหลังได้',
        action: 'sync',
        actionLabel: 'ลองเชื่อมต่อใหม่',
      });
    }

    if (summary.emptyRecords.length > 0 && summary.failedRecords.length === 0) {
      tips.push({
        title: 'เชื่อมต่อ API สำเร็จ แต่บางตารางไม่พบแถวของ อ.ดอนพุด',
        detail:
          `พบ ${summary.emptyRecords.length} ตารางที่เชื่อมต่อได้ปกติแต่ไม่มีข้อมูลปีงบ ${fiscalYear} ตรงกับรหัสอำเภอ ${settings.districtCode} หรือรหัสหน่วยบริการ (hospcode) — กรุณาตรวจสอบรหัสหน่วยบริการ 5 หลักในหน้าตั้งค่า หรือรอการส่งแฟ้ม 43 รอบล่าสุด`,
        action: 'preflight',
        actionLabel: 'ตรวจสอบรหัสหน่วยบริการ',
      });
    }

    if (tips.length === 0 && summary.withDonphutCount > 0) {
      tips.push({
        title: 'การเชื่อมต่อ HDC ใช้งานได้ปกติ',
        detail: `พบข้อมูล อ.ดอนพุด แล้ว ${summary.withDonphutCount} จาก ${summary.total} ตาราง ในปีงบประมาณ ${fiscalYear} สามารถเทียบสองฐานกับ HOSxP/JHCIS หรือส่งออกรายงานได้ทันที`,
      });
    }

    return tips;
  }, [summary, syncRecords.length, lastSyncError, settings.districtCode, fiscalYear]);

  if (!open) return null;

  const statusMeta = isSyncing
    ? {
        label: 'กำลังเชื่อมต่อข้อมูล MOPH HDC...',
        icon: <RefreshCw className="h-4 w-4 animate-spin text-indigo-600 shrink-0" />,
      }
    : settings.lastSyncStatus === 'connected'
      ? {
          label: 'เชื่อมต่อ HDC สำเร็จ',
          icon: <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />,
        }
      : settings.lastSyncStatus === 'partial'
        ? {
            label: 'เชื่อมต่อบางส่วน (พบข้อมูลบางตาราง หรือบางตารางไม่พบข้อมูล อ.ดอนพุด)',
            icon: <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />,
          }
        : settings.lastSyncStatus === 'fallback'
          ? {
              label: 'เชื่อมต่อ HDC ไม่ได้ (ใช้ข้อมูลสำรอง/แคช)',
              icon: <WifiOff className="h-4 w-4 text-rose-600 shrink-0" />,
            }
          : {
              label: 'ยังไม่ได้ซิงค์ (แสดงข้อมูลฐานอ้างอิง)',
              icon: <Database className="h-4 w-4 text-slate-600 shrink-0" />,
            };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="hdc-connection-modal-title"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2
              id="hdc-connection-modal-title"
              className="flex items-center gap-2 text-base font-bold text-slate-900"
            >
              {statusMeta.icon}
              <span>รายละเอียดการเชื่อมต่อ MOPH HDC Open Data</span>
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {statusMeta.label}
              {settings.lastSyncAt && !isSyncing
                ? ` · อัปเดตล่าสุด ${new Date(settings.lastSyncAt).toLocaleString('th-TH', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })} น.`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Connection Metadata Grid */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500">ปลายทาง API & ช่องทางเชื่อมต่อ</div>
              <div className="mt-0.5 truncate font-mono text-xs font-medium text-slate-800">
                https://opendata.moph.go.th/api/report_data
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                ช่องทาง:{' '}
                <span className="font-medium text-slate-700">
                  {connectionMode === 'direct_browser'
                    ? 'Direct Browser API (เชื่อมต่อตรง)'
                    : connectionMode === 'proxy'
                      ? 'Backend Proxy (/api/hdc)'
                      : 'อัตโนมัติ (Proxy พร้อม Direct Fallback)'}
                </span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500">ขอบเขตพื้นที่ & ปีงบประมาณ</div>
              <div className="mt-0.5 font-mono text-xs font-medium text-slate-800 tabular-nums">
                จ.สระบุรี ({settings.provinceCode}) · อ.ดอนพุด ({settings.districtCode}) · ปีงบ {fiscalYear}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                รพ./รพ.สต. ที่จับคู่: {Object.values(settings.hospcodes).join(', ')}
              </div>
            </div>
          </div>

          {/* Summary Counters */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 px-3 py-2">
              <div className="text-[11px] text-slate-500">ตารางทั้งหมด</div>
              <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                {summary.total}
              </div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 px-3 py-2">
              <div className="text-[11px] text-emerald-700">พบข้อมูล อ.ดอนพุด</div>
              <div className="mt-0.5 font-mono text-base font-bold text-emerald-700 tabular-nums">
                {summary.withDonphutCount}
              </div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2">
              <div className="text-[11px] text-amber-700">ต่อได้แต่ว่าง</div>
              <div className="mt-0.5 font-mono text-base font-bold text-amber-700 tabular-nums">
                {summary.emptyRecords.length}
              </div>
            </div>
            <div className="rounded-lg border border-rose-200 bg-rose-50/50 px-3 py-2">
              <div className="text-[11px] text-rose-700">พบ Error</div>
              <div className="mt-0.5 font-mono text-base font-bold text-rose-700 tabular-nums">
                {summary.failedRecords.length}
              </div>
            </div>
          </div>

          {/* Global Network / Proxy Error */}
          {lastSyncError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800">
              <div className="font-semibold">รายละเอียดข้อผิดพลาดในการเชื่อมต่อล่าสุด</div>
              <div className="mt-1 font-mono">{lastSyncError}</div>
            </div>
          )}

          {/* Recommendations */}
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 px-4 py-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
              <Lightbulb className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>คำแนะนำและแนวทางแก้ไข</span>
            </div>
            <ul className="space-y-2">
              {recommendations.map((tip, idx) => (
                <li
                  key={idx}
                  className="rounded-md border border-indigo-100 bg-white px-3 py-2.5 text-xs"
                >
                  <div className="font-semibold text-slate-900">{tip.title}</div>
                  <p className="mt-0.5 leading-relaxed text-slate-600">{tip.detail}</p>
                  {tip.action && tip.actionLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        if (tip.action === 'sync') {
                          onSyncHdc();
                        } else if (tip.action === 'preflight') {
                          onClose();
                          onOpenPreflight();
                        } else if (tip.action === 'admin') {
                          onClose();
                          onOpenAdmin();
                        }
                      }}
                      disabled={tip.action === 'sync' && isSyncing}
                      className="mt-1.5 font-semibold text-indigo-700 underline hover:text-indigo-900 disabled:opacity-50"
                    >
                      {tip.actionLabel}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Per-Table Status & Errors */}
          {syncRecords.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-800">
                ผลการเชื่อมต่อรายตาราง ({syncRecords.length} ตาราง)
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                      <th className="px-3 py-2">ตัวชี้วัด / ตาราง</th>
                      <th className="px-2.5 py-2 text-right whitespace-nowrap">จังหวัด / ดอนพุด</th>
                      <th className="px-3 py-2">สถานะ / รายละเอียด Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {syncRecords.map((rec) => (
                      <tr key={rec.kpiId} className="align-top">
                        <td className="px-3 py-2">
                          <div className="font-medium text-slate-900">
                            {getKpiTitle(rec.kpiId)}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {rec.tableName}
                          </div>
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums whitespace-nowrap text-slate-700">
                          {rec.totalProvinceRecords} /{' '}
                          <span
                            className={
                              rec.donphutRecordsCount > 0
                                ? 'font-semibold text-emerald-700'
                                : 'text-slate-400'
                            }
                          >
                            {rec.donphutRecordsCount}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          {rec.ok ? (
                            <span
                              className={
                                rec.donphutRecordsCount > 0
                                  ? 'text-emerald-700 font-medium'
                                  : 'text-amber-700 font-medium'
                              }
                            >
                              {rec.donphutRecordsCount > 0
                                ? `สำเร็จ (HTTP ${rec.status})`
                                : `ต่อได้แต่ไม่พบแถว อ.ดอนพุด (HTTP ${rec.status})`}
                            </span>
                          ) : (
                            <span className="text-rose-700">
                              <strong className="font-mono">HTTP {rec.status}:</strong>{' '}
                              {rec.error || 'เกิดข้อผิดพลาดไม่ทราบสาเหตุ'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/80 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPreflight();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Settings className="h-3.5 w-3.5" />
              ตั้งค่าการเชื่อมต่อ HDC
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAdmin();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              ผู้ดูแลระบบ
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSyncHdc}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'กำลังซิงค์...' : 'ซิงค์ HDC ใหม่'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              ปิด
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
