import { WorkspaceTab } from './Sidebar';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onPrimaryAction: () => void;
}

const TAB_TITLES: Record<WorkspaceTab, string> = {
  final_control: 'Якуний назорат ва автоматик баҳолаш',
  normatives: 'Нормативлар базаси ва версиялар',
  officers: 'Амалдаги ходимлар реестри',
  special_statuses: 'Алоҳида ҳолатлар ва имтиёзлар',
  archive: 'Баҳолаш натижалари архиви',
};

const TAB_ACTIONS: Record<WorkspaceTab, string> = {
  final_control: 'Янги синовни бошлаш',
  normatives: 'Янги версия яратиш',
  officers: 'Ходим қўшиш',
  special_statuses: 'Алоҳида ҳолат қўшиш',
  archive: 'Янги баҳолаш ўтказиш',
};

export function TopBar({ activeTab, onPrimaryAction }: TopBarProps) {
  return (
    <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 shrink-0">
      <div className="flex items-center gap-2 text-sm min-w-0">
        <span className="font-display font-bold text-slate-900 whitespace-nowrap shrink-0">
          ИИВ Баҳолаш тизими
        </span>
        <span className="text-slate-300" aria-hidden="true">
          /
        </span>
        <span className="text-slate-600 truncate">{TAB_TITLES[activeTab]}</span>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onPrimaryAction}
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {TAB_ACTIONS[activeTab]}
        </button>
      </div>
    </header>
  );
}
