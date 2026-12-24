import { ArrowRight, Check, Copy, Database, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SQL_QUERY_TEMPLATES } from '../data/sqlTemplates';
import { NavSectionId, SqlCategory } from '../types/dental';

interface SqlLibraryViewProps {
  onNavigateToSection: (section: NavSectionId, openReconcile?: boolean) => void;
}

type DbEngine = 'hosxp' | 'jhcis';

const CATEGORY_TABS: Array<{ id: 'all' | SqlCategory; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'file43_ppfs', label: 'ตรวจ 43 แฟ้ม / PPFS' },
  { id: 'age_0_5', label: 'เด็ก 0–5 ปี' },
  { id: 'age_6_12', label: 'เด็ก 6–12 ปี' },
  { id: 'elderly', label: 'ผู้สูงอายุ / ฟันเทียม' },
  { id: 'targets', label: 'ทะเบียนกลุ่มเป้าหมาย' },
];

export function SqlLibraryView({ onNavigateToSection }: SqlLibraryViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | SqlCategory>('all');
  const [dbEngine, setDbEngine] = useState<DbEngine>('hosxp');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredTemplates = useMemo(() => {
    if (selectedCategory === 'all') return SQL_QUERY_TEMPLATES;
    return SQL_QUERY_TEMPLATES.filter((t) => t.category === selectedCategory);
  }, [selectedCategory]);

  const handleCopySql = async (id: string, sqlText: string) => {
    try {
      await navigator.clipboard.writeText(sqlText);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      // Fallback for restricted iframe clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = sqlText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    }
  };

  const handleJump = (templateId: string) => {
    if (templateId === 'sql_audit_43_ppfs') {
      onNavigateToSection('ppfs');
    } else if (templateId === 'sql_hosxp_reconcile_summary') {
      onNavigateToSection('overview', true);
    } else {
      onNavigateToSection('targets');
    }
  };

  return (
    <div className="space-y-5">
      {/* Control Toolbar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Database className="h-4 w-4 text-indigo-600 shrink-0" />
              คลังคำสั่ง SQL Query สำหรับดึงข้อมูล HOSxP และ JHCIS
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              คัดลอกคำสั่ง SQL ไปรันใน HOSxP หรือ JHCIS แล้วส่งออกเป็นไฟล์ Excel (.xlsx) หรือ CSV เพื่อนำกลับมาตรวจสอบในแดชบอร์ดได้ตรงคอลัมน์ทันที
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0">
            <button
              type="button"
              onClick={() => setDbEngine('hosxp')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                dbEngine === 'hosxp'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              HOSxP (รพ.ดอนพุด)
            </button>
            <button
              type="button"
              onClick={() => setDbEngine('jhcis')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                dbEngine === 'jhcis'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              JHCIS (รพ.สต.)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategory(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedCategory === tab.id
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
            <span>ไฟล์ Excel/CSV ที่นำเข้าจะถูกตรวจเฉพาะในเบราว์เซอร์ ไม่ส่งข้อมูลผู้ป่วยขึ้นเซิร์ฟเวอร์</span>
          </div>
        </div>
      </section>

      {/* Query Cards */}
      <div className="space-y-4">
        {filteredTemplates.map((tpl) => {
          const activeSql = dbEngine === 'hosxp' ? tpl.hosxpSql : tpl.jhcisSql;
          const isCopied = copiedId === tpl.id;

          return (
            <article
              key={tpl.id}
              className="rounded-xl border border-slate-200 bg-white overflow-hidden"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-indigo-700">
                      {tpl.categoryLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono uppercase text-slate-600">
                      {dbEngine}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {tpl.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleJump(tpl.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    ไปยังหน้านำเข้าไฟล์
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopySql(tpl.id, activeSql)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      isCopied
                        ? 'bg-emerald-600 text-white'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        คัดลอกแล้ว
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        คัดลอก SQL ({dbEngine === 'hosxp' ? 'HOSxP' : 'JHCIS'})
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 lg:divide-x lg:divide-slate-200">
                {/* SQL Code Block */}
                <div className="lg:col-span-7 bg-slate-950 p-4 overflow-x-auto">
                  <pre className="font-mono text-[12px] leading-relaxed text-slate-100 whitespace-pre">
                    <code>{activeSql}</code>
                  </pre>
                </div>

                {/* Column Documentation Table */}
                <div className="lg:col-span-5 p-4 space-y-2.5 bg-slate-50/50">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      คำอธิบายคอลัมน์ผลลัพธ์
                    </span>
                    <span className="text-[11px] text-slate-500">
                      ปลายทาง: {tpl.targetUploadPage.split('>')[0].trim()}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                          <th className="py-1.5 pr-2">คอลัมน์</th>
                          <th className="py-1.5 pr-2">ความหมาย</th>
                          <th className="py-1.5 text-right">สถานะ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70">
                        {tpl.columns.map((col) => (
                          <tr key={col.name}>
                            <td className="py-1.5 pr-2 font-mono text-[11px] font-semibold text-indigo-800 whitespace-nowrap">
                              {col.name}
                            </td>
                            <td className="py-1.5 pr-2 text-[11px] text-slate-700">
                              {col.meaning}
                            </td>
                            <td className="py-1.5 text-right text-[11px] text-slate-500 whitespace-nowrap">
                              {col.requiredNote}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
