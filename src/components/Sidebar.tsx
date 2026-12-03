import {
  Archive,
  ClipboardCheck,
  FileSpreadsheet,
  HeartPulse,
  Shield,
  Users,
} from 'lucide-react';

export type WorkspaceTab =
  | 'final_control'
  | 'normatives'
  | 'officers'
  | 'special_statuses'
  | 'archive';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  incompleteCount: number;
  activeVersionLabel: string;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: typeof ClipboardCheck }[] = [
  { id: 'final_control', label: 'Якуний назорат', icon: ClipboardCheck },
  { id: 'normatives', label: 'Нормативлар базаси', icon: FileSpreadsheet },
  { id: 'officers', label: 'Ходимлар реестри', icon: Users },
  { id: 'special_statuses', label: 'Алоҳида ҳолатлар', icon: HeartPulse },
  { id: 'archive', label: 'Натижалар архиви', icon: Archive },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  incompleteCount,
  activeVersionLabel,
}: SidebarProps) {
  return (
    <aside className="w-full lg:w-64 lg:shrink-0 bg-slate-900 text-slate-200 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-800">
      <div className="px-5 py-5 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-blue-700 flex items-center justify-center text-white shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold tracking-tight text-white truncate">
              IIV SPORT CONTROL
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              600-сон буйруқ · 10.10.2025
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-x-auto lg:overflow-x-visible flex lg:block gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`w-auto lg:w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.id === 'normatives' && incompleteCount > 0 && (
                <span className="font-mono tabular-nums text-[11px] font-semibold text-amber-300">
                  {incompleteCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="hidden lg:block px-5 py-4 border-t border-slate-800 text-xs text-slate-400 space-y-1.5">
        <div className="text-slate-300 font-medium">Ҳуқуқий доира</div>
        <p className="leading-relaxed">
          Фақат амалда хизмат қилаётган ИИВ ходимлари учун. Номзодлар қабули нормативлари қўлланилмайди.
        </p>
        <div className="pt-1 font-mono tabular-nums text-[11px] text-slate-500">
          Фаол жадвал: v{activeVersionLabel}
        </div>
      </div>
    </aside>
  );
}
