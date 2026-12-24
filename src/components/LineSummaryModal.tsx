import { Check, Copy, MessageSquareText, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  DentalKpiComputed,
  EvaluationRound,
  FacilityGapRanking,
  File43PersonErrorRecord,
  FiscalYear,
  PpfsActivityItem,
} from '../types/dental';

interface LineSummaryModalProps {
  open: boolean;
  onClose: () => void;
  fiscalYear: FiscalYear;
  round: EvaluationRound;
  scopeLabel: string;
  selectedFacility: string;
  dateStr: string;
  nowDate: Date;
  kpis: DentalKpiComputed[];
  rankings: FacilityGapRanking[];
  ppfs: PpfsActivityItem[];
  personErrorRecords: File43PersonErrorRecord[];
  resolvedPersonErrorIds: string[];
}

export function LineSummaryModal({
  open,
  onClose,
  fiscalYear,
  round,
  scopeLabel,
  selectedFacility,
  dateStr,
  nowDate,
  kpis,
  rankings,
  ppfs,
  personErrorRecords,
  resolvedPersonErrorIds,
}: LineSummaryModalProps) {
  const [includeOverview, setIncludeOverview] = useState(true);
  const [includeCountdown, setIncludeCountdown] = useState(true);
  const [includeGapUnits, setIncludeGapUnits] = useState(true);
  const [includeFile43, setIncludeFile43] = useState(true);
  const [includePpfs, setIncludePpfs] = useState(true);
  const [customMessage, setCustomMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const generatedMessage = useMemo(() => {
    const roundLabel = round === 'round1' ? 'รอบ 1 (มี.ค.)' : 'รอบ 2 (มิ.ย.)';
    const lines: string[] = [
      `สรุปงานทันตสาธารณสุข คปสอ.ดอนพุด`,
      `ปีงบ ${fiscalYear} | ${roundLabel} | ${scopeLabel}`,
      `ข้อมูล ณ ${dateStr}`,
      `------------------------------`,
    ];

    if (includeOverview) {
      const passed = kpis.filter((k) => k.status === 'passed').length;
      const avgPct =
        kpis.length > 0 ? kpis.reduce((s, k) => s + k.percentage, 0) / kpis.length : 0;
      const critical = [...kpis]
        .filter((k) => k.status !== 'passed')
        .sort((a, b) => b.targetPct - b.percentage - (a.targetPct - a.percentage))
        .slice(0, 3);
      lines.push(`ภาพรวมตัวชี้วัด: ผ่าน ${passed}/${kpis.length} ตัว (เฉลี่ย ${avgPct.toFixed(1)}%)`);
      if (critical.length > 0) {
        lines.push(`ตัวชี้วัดที่ต้องเร่งรัด:`);
        for (const k of critical) {
          const needed = Math.max(0, Math.ceil((k.targetPct / 100) * k.denominator) - k.numerator);
          lines.push(
            `- ${k.shortTitle}: ${k.percentage.toFixed(1)}% / เป้า ${k.targetPct}% (ขาด ${needed.toLocaleString()} ราย)`,
          );
        }
      } else {
        lines.push(`ตัวชี้วัดหลักทุกตัวผ่านเกณฑ์รอบนี้แล้ว`);
      }
      lines.push('');
    }

    if (includeCountdown) {
      const ceYear = Number(fiscalYear) - 543;
      const cutoffMonth = round === 'round1' ? 2 : 5;
      const cutoffDay = round === 'round1' ? 31 : 30;
      const cutoff = new Date(ceYear, cutoffMonth, cutoffDay, 23, 59, 59);
      const today = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
      const daysLeft = Math.ceil((cutoff.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const weeksLeft = Math.max(1, Math.ceil(Math.max(daysLeft, 1) / 7));
      const totalRemaining = kpis.reduce((sum, k) => {
        const needed = Math.ceil((k.targetPct / 100) * k.denominator);
        return sum + Math.max(0, needed - k.numerator);
      }, 0);
      const perWeek = totalRemaining > 0 ? Math.ceil(totalRemaining / weeksLeft) : 0;

      if (daysLeft >= 0) {
        lines.push(
          `นับถอยหลังวันตัดรอบ: เหลือ ${daysLeft.toLocaleString()} วัน (~${weeksLeft} สัปดาห์)`,
        );
        lines.push(
          `ต้องเก็บเพิ่มเฉลี่ย: ${perWeek.toLocaleString()} ราย/สัปดาห์ (ค้างรวม ${totalRemaining.toLocaleString()} ราย)`,
        );
      } else {
        lines.push(`สถานะวันตัดรอบ: เลยกำหนด ${Math.abs(daysLeft)} วัน (ค้าง ${totalRemaining.toLocaleString()} ราย)`);
      }
      lines.push('');
    }

    if (includeGapUnits && rankings.length > 0) {
      lines.push(`หน่วยบริการที่ต้องเร่งสนับสนุน (3 อันดับแรก):`);
      for (const u of rankings.slice(0, 3)) {
        const diffText =
          u.diffFromDistrictPct >= 0
            ? `+${u.diffFromDistrictPct.toFixed(1)}%`
            : `${u.diffFromDistrictPct.toFixed(1)}%`;
        lines.push(
          `${u.rank}. ${u.shortName} เฉลี่ย ${u.avgAchievementPct.toFixed(1)}% (${diffText} เทียบอำเภอ, ขาด ${u.totalMissingHeadcount.toLocaleString()} ราย)`,
        );
      }
      lines.push('');
    }

    if (includeFile43) {
      const totalMissing43 = kpis.reduce((s, k) => s + Math.max(0, k.missingInHdc), 0);
      const scopedErrors =
        selectedFacility === 'cup-all'
          ? personErrorRecords
          : personErrorRecords.filter((e) => e.facilityId === selectedFacility);
      const pendingErrors = scopedErrors.filter(
        (e) => !resolvedPersonErrorIds.includes(e.id),
      );
      const errorLossBaht = pendingErrors.reduce((s, e) => s + e.estimatedLossBaht, 0);
      lines.push(`คุณภาพข้อมูล 43 แฟ้ม:`);
      lines.push(`- ตกหล่น HOSxP สูงกว่า HDC: ${totalMissing43.toLocaleString()} รายการ`);
      lines.push(
        `- Error Code 01-50 ค้างแก้ไข: ${pendingErrors.length.toLocaleString()} รายการ (กระทบราว ${errorLossBaht.toLocaleString()} บาท)`,
      );
      lines.push('');
    }

    if (includePpfs) {
      const unitIds =
        selectedFacility === 'cup-all'
          ? ['10812', '04321', '04322', '04323', '04324']
          : [selectedFacility];
      let netClaimedBaht = 0;
      let rejectedBaht = 0;
      let gapBaht = 0;
      for (const act of ppfs) {
        for (const uid of unitIds) {
          const c = act.facilityCounts[uid];
          if (!c) continue;
          const netCount = Math.max(0, c.claimed - c.rejected);
          netClaimedBaht += netCount * act.unitPriceBaht;
          rejectedBaht += c.rejected * act.unitPriceBaht;
          gapBaht += Math.max(0, c.target - c.claimed) * act.unitPriceBaht;
        }
      }
      lines.push(`รายได้กองทุน PPFS ทันตกรรม:`);
      lines.push(`- เบิกได้จริงสุทธิ: ${netClaimedBaht.toLocaleString()} บาท`);
      lines.push(
        `- เสียโอกาสจากติด C: ${rejectedBaht.toLocaleString()} บาท | ยังไม่ถึงเป้า: ${gapBaht.toLocaleString()} บาท`,
      );
      lines.push('');
    }

    lines.push(`ฝากแต่ละหน่วยช่วยตรวจสอบและส่งออก 43 แฟ้มก่อนตัดรอบด้วยครับ`);
    return lines.join('\n').trim();
  }, [
    round,
    fiscalYear,
    scopeLabel,
    dateStr,
    includeOverview,
    includeCountdown,
    includeGapUnits,
    includeFile43,
    includePpfs,
    kpis,
    nowDate,
    rankings,
    selectedFacility,
    personErrorRecords,
    resolvedPersonErrorIds,
    ppfs,
  ]);

  useEffect(() => {
    if (open) {
      setCustomMessage(generatedMessage);
      setCopied(false);
    }
  }, [open, generatedMessage]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(customMessage);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = customMessage;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="line-summary-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <MessageSquareText className="h-5 w-5 text-emerald-700 shrink-0" />
            <div>
              <h2 id="line-summary-title" className="text-base font-semibold text-slate-900">
                ข้อความสรุปส่ง LINE กลุ่ม คปสอ.ดอนพุด
              </h2>
              <p className="text-xs text-slate-500">
                เลือกหัวข้อที่ต้องการ แล้วกดคัดลอกไปวางในห้องแชทกลุ่มได้ทันที
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              { label: 'ภาพรวมตัวชี้วัด', checked: includeOverview, set: setIncludeOverview },
              { label: 'นับถอยหลังวันตัดรอบ', checked: includeCountdown, set: setIncludeCountdown },
              { label: '3 หน่วยเสี่ยงสูงสุด', checked: includeGapUnits, set: setIncludeGapUnits },
              { label: 'ตกหล่น 43 แฟ้ม / Error', checked: includeFile43, set: setIncludeFile43 },
              { label: 'รายได้ PPFS', checked: includePpfs, set: setIncludePpfs },
            ].map((item) => (
              <label
                key={item.label}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium transition-colors ${
                  item.checked
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                {item.label}
              </label>
            ))}
          </div>

          <div>
            <label htmlFor="line-message-textarea" className="sr-only">
              ข้อความสรุปสำหรับ LINE กลุ่ม
            </label>
            <textarea
              id="line-message-textarea"
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              rows={13}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              {copied
                ? 'คัดลอกแล้ว สามารถเปิด LINE แล้วกดวาง (Paste) ได้ทันที'
                : 'แก้ไขข้อความเพิ่มเติมได้ก่อนกดคัดลอก'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ปิด
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 transition-colors"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'คัดลอกข้อความแล้ว' : 'คัดลอกส่ง LINE'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
