import {
  Activity,
  Baby,
  BellRing,
  CheckSquare,
  Database,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  HeartPulse,
  LayoutGrid,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { NavSectionId } from '../types/dental';

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  unacknowledgedAlertsCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavGroup {
  label: string;
  items: Array<{
    id: NavSectionId;
    title: string;
    icon: typeof LayoutGrid;
    badgeCount?: number;
  }>;
}

export function Sidebar({
  activeSection,
  onSelectSection,
  unacknowledgedAlertsCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navGroups: NavGroup[] = [
    {
      label: 'KPI กระทรวง / จังหวัด',
      items: [
        { id: 'overview', title: 'ภาพรวม', icon: LayoutGrid },
        { id: 'age_0_5', title: 'เด็ก 0–5 ปี', icon: Baby },
        { id: 'age_6_12', title: 'เด็ก 6–12 ปี', icon: GraduationCap },
        { id: 'elderly', title: 'ผู้สูงอายุ', icon: HeartPulse },
        { id: 'access', title: 'การเข้าถึงบริการ', icon: Activity },
        { id: 'targets', title: 'กลุ่มเป้าหมาย', icon: Users },
      ],
    },
    {
      label: 'สปสช. จ่ายตามผลงาน',
      items: [{ id: 'ppfs', title: 'PPFS ทันตกรรม', icon: FileSpreadsheet }],
    },
    {
      label: 'รายงานและระบบ',
      items: [
        {
          id: 'alerts',
          title: 'ศูนย์แจ้งเตือน',
          icon: BellRing,
          badgeCount: unacknowledgedAlertsCount,
        },
        { id: 'executive', title: 'สรุปผู้บริหาร (A4)', icon: FileText },
        { id: 'sql_library', title: 'คลังคำสั่ง SQL', icon: Database },
        { id: 'preflight', title: 'ตรวจก่อนใช้ & HDC', icon: CheckSquare },
        { id: 'admin', title: 'ผู้ดูแลระบบ (Admin)', icon: ShieldCheck },
      ],
    },
  ];

  const handleSelect = (id: NavSectionId) => {
    onSelectSection(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col bg-indigo-900 text-indigo-100 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-indigo-800/80 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12 text-white">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="M7 3c-2.2 0-4 1.8-4 4.2 0 2.3.9 4.5 1.8 6.8.9 2.3 1.5 4.8 2.2 6.4.4.9 1.6.9 2 0l1.4-3.7c.4-1 1.8-1 2.2 0l1.4 3.7c.4.9 1.6.9 2 0 .7-1.6 1.3-4.1 2.2-6.4.9-2.3 1.8-4.5 1.8-6.8C20 4.8 18.2 3 16 3c-1.5 0-2.8.8-4 2-1.2-1.2-2.5-2-4-2Z" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
                Dental Dashboard
              </div>
              <div className="text-xs text-indigo-200 truncate">
                คปสอ.ดอนพุด · จ.สระบุรี
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-indigo-200 hover:bg-indigo-800 hover:text-white lg:hidden"
            aria-label="ปิดเมนู"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-3 pb-2 text-xs font-medium text-indigo-300/90">
                {group.label}
              </div>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-white text-indigo-950 shadow-xs'
                            : 'text-indigo-100/90 hover:bg-indigo-800/70 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-indigo-700' : 'text-indigo-300'
                            }`}
                          />
                          <span className="truncate">{item.title}</span>
                        </span>
                        {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                          <span
                            className={`font-mono text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded-md ${
                              isActive
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-rose-500 text-white'
                            }`}
                          >
                            {item.badgeCount}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-indigo-800/80 px-4 py-3.5 text-xs text-indigo-200/90 space-y-1">
          <div className="font-medium text-white">เครือข่ายบริการ คปสอ.ดอนพุด</div>
          <div>รพ.ดอนพุด (10812) และ 4 หน่วยปฐมภูมิ</div>
        </div>
      </aside>
    </>
  );
}
