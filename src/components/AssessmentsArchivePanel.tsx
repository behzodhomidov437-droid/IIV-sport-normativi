import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
} from 'lucide-react';
import { SERVICE_CATEGORY_LABELS } from '../engine/assessmentEngine';
import type {
  FinalControlAssessment,
  NormativeVersion,
  OfficerProfile,
} from '../types/assessment';
import {
  computeSummaryStats,
  exportSummaryToExcel,
  getLatestAssessmentByOfficer,
} from '../utils/exportExcel';

interface AssessmentsArchivePanelProps {
  officers: OfficerProfile[];
  assessments: FinalControlAssessment[];
  normativeVersions: NormativeVersion[];
}

export function AssessmentsArchivePanel({
  officers,
  assessments,
  normativeVersions,
}: AssessmentsArchivePanelProps) {
  const [versionFilter, setVersionFilter] = useState<string>('all');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'summary' | 'protocols'>('summary');
  const [expandedId, setExpandedId] = useState<string | null>(assessments[0]?.id ?? null);
  const [exportedFile, setExportedFile] = useState<string | null>(null);

  const versionFiltered = useMemo(() => {
    if (versionFilter === 'all') return assessments;
    return assessments.filter((a) => a.normativeVersionId === versionFilter);
  }, [assessments, versionFilter]);

  const filtered = useMemo(() => {
    return versionFiltered.filter((a) => {
      if (gradeFilter !== 'all' && a.gradeCode !== gradeFilter) return false;
      return true;
    });
  }, [versionFiltered, gradeFilter]);

  const summaryStats = useMemo(
    () => computeSummaryStats(officers, versionFiltered),
    [officers, versionFiltered]
  );

  const latestByOfficer = useMemo(
    () => getLatestAssessmentByOfficer(officers, versionFiltered),
    [officers, versionFiltered]
  );

  const summaryRows = useMemo(() => {
    return officers.filter((officer) => {
      if (gradeFilter === 'all') return true;
      const rec = latestByOfficer.get(officer.id);
      if (!rec) return false;
      return rec.gradeCode === gradeFilter;
    });
  }, [officers, latestByOfficer, gradeFilter]);

  const selectedVersionObj = useMemo(
    () => normativeVersions.find((v) => v.id === versionFilter),
    [normativeVersions, versionFilter]
  );

  function handleExportExcel() {
    const fileName = exportSummaryToExcel({
      officers,
      assessments: versionFiltered,
      versionLabel: selectedVersionObj?.versionLabel,
    });
    setExportedFile(fileName);
  }

  function getGradeColor(code: FinalControlAssessment['gradeCode']): string {
    switch (code) {
      case 'excellent':
        return 'text-emerald-700';
      case 'good':
        return 'text-sky-700';
      case 'satisfactory':
        return 'text-amber-700';
      default:
        return 'text-red-700';
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Умумий ведомост ва натижалар архиви
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Барча ходимларнинг норматив топшириш ҳолати ва умумий натижаларни Excel (.xlsx) форматида юклаб олиш
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportExcel}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Умумий Excel (.xlsx) юклаб олиш</span>
        </button>
      </div>

      {exportedFile && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              Умумий ведомост Excel файли тайёрланди ва юкланди:{' '}
              <strong className="font-mono">{exportedFile}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setExportedFile(null)}
            className="text-emerald-800 hover:underline font-medium cursor-pointer"
          >
            Ёпиш
          </button>
        </div>
      )}

      {/* Consolidated Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <div className="text-xs text-slate-500">Топшириш қамрови</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">
            {summaryStats.submittedCount} / {summaryStats.totalOfficers}
          </div>
          <div className="text-xs flex items-center gap-1.5 pt-0.5">
            {summaryStats.allSubmitted ? (
              <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Барча ходимлар топширди
              </span>
            ) : (
              <span className="text-amber-700 font-medium inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {summaryStats.pendingCount} нафар ходим кутилмоқда
              </span>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <div className="text-xs text-slate-500">Ўртача жисмоний балл</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">
            {summaryStats.averagePhysicalScore}
            <span className="text-sm font-normal text-slate-500"> / 30</span>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            Ўртача натижа: {summaryStats.averageFinalPercent}%
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <div className="text-xs text-slate-500">Юқори кўрсаткичлар</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">
            {summaryStats.excellentCount + summaryStats.goodCount}
            <span className="text-sm font-normal text-slate-500"> нафар</span>
          </div>
          <div className="text-xs text-slate-600 font-mono tabular-nums">
            Аъло: {summaryStats.excellentCount} · Яхши: {summaryStats.goodCount}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <div className="text-xs text-slate-500">Бошқа ва озод ҳолатлар</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">
            {summaryStats.satisfactoryCount + summaryStats.unsatisfactoryCount}
            <span className="text-sm font-normal text-slate-500"> нафар</span>
          </div>
          <div className="text-xs text-slate-600 font-mono tabular-nums">
            Қон: {summaryStats.satisfactoryCount} · Қон-сиз: {summaryStats.unsatisfactoryCount} · Озод:{' '}
            {summaryStats.exemptedCount}
          </div>
        </div>
      </div>

      {/* Filters & View Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('summary')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'summary'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Умумий ведомост ({officers.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('protocols')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'protocols'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Барча баённомалар ({versionFiltered.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600">Версия:</label>
            <select
              value={versionFilter}
              onChange={(e) => setVersionFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <option value="all">Барча версиялар</option>
              {normativeVersions.map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.versionLabel} ({v.effectiveFrom}
                  {v.effectiveTo ? ` — ${v.effectiveTo}` : ' дан'})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
          {(
            [
              ['all', 'Барча баҳолар'],
              ['excellent', 'Аъло (90–100)'],
              ['good', 'Яхши (70–89)'],
              ['satisfactory', 'Қониқарли'],
              ['unsatisfactory', 'Қониқарсиз'],
            ] as const
          ).map(([code, label]) => (
            <button
              key={code}
              type="button"
              onClick={() => setGradeFilter(code)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gradeFilter === code
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Mode 1: Consolidated Officer Summary Table (mirrors Excel Sheet 1) */}
      {viewMode === 'summary' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">№</th>
                  <th className="py-3 px-4">Ходим / Гувоҳнома</th>
                  <th className="py-3 px-4">Бўлинма</th>
                  <th className="py-3 px-4">Текширув санаси</th>
                  <th className="py-3 px-4">Машқлар натижаси</th>
                  <th className="py-3 px-4 text-right">Жисмоний балл</th>
                  <th className="py-3 px-4 text-right">Якуний баҳо</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {summaryRows.map((officer, idx) => {
                  const rec = latestByOfficer.get(officer.id);
                  return (
                    <tr key={officer.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{officer.fullName}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          {officer.rank} · {officer.serviceId}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        <div>{officer.department}</div>
                        <div className="text-slate-500 mt-0.5">
                          {rec ? rec.physicalRecord.ageGroupLabel : SERVICE_CATEGORY_LABELS[officer.serviceCategory]}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                        {rec ? (
                          <div>
                            <div>{rec.assessmentDate}</div>
                            <div className="text-slate-500">
                              {rec.orderNumber} (v{rec.normativeVersionLabel})
                            </div>
                          </div>
                        ) : (
                          <span className="text-amber-700 font-sans font-medium">Топширмаган</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {!rec ? (
                          '—'
                        ) : rec.physicalRecord.exempted ? (
                          <span className="text-amber-800 font-medium">
                            Жисмоний синовдан озод этилган
                          </span>
                        ) : (
                          <div className="space-y-0.5 font-mono tabular-nums">
                            {rec.physicalRecord.exercises.map((ex) => (
                              <div key={ex.ruleId} className="truncate max-w-xs">
                                {ex.exerciseName}: {ex.rawInput || '—'} ({ex.earnedPoints}/
                                {ex.maxPoints})
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                        {!rec
                          ? '—'
                          : rec.physicalRecord.exempted
                          ? 'Озод'
                          : `${rec.physicalRecord.totalScore} / 30`}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {rec ? (
                          <div>
                            <div className="font-mono tabular-nums font-bold text-slate-900">
                              {rec.normalizedFinalScore}%
                            </div>
                            <div className={`text-xs font-semibold ${getGradeColor(rec.gradeCode)}`}>
                              {rec.gradeLabel}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-amber-700 font-medium">Кутилмоқда</span>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {summaryRows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                      Танланган фильтр бўйича маълумот топилмади.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mode 2: Individual Protocol Archive */}
      {viewMode === 'protocols' && (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {filtered.map((item) => {
            const isOpen = expandedId === item.id;
            const boundVersion = normativeVersions.find((v) => v.id === item.normativeVersionId);

            return (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : item.id)}
                  className="w-full text-left px-5 py-4 hover:bg-slate-50/70 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium text-slate-900">
                        {item.officerSnapshot.fullName}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-mono text-slate-600">
                        {item.officerSnapshot.rank} · {item.officerSnapshot.serviceId}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-mono tabular-nums">{item.assessmentDate}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                        <Lock className="w-3 h-3 text-slate-400" />
                        {item.orderNumber} (v{item.normativeVersionLabel})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.physicalRecord.ageGroupLabel}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 shrink-0">
                    <div className="text-right font-mono tabular-nums text-xs text-slate-600 space-y-0.5">
                      <div>
                        {item.theoreticalRecord && (
                          <>
                            Наз:{' '}
                            <span className="text-slate-900 font-semibold">
                              {item.theoreticalRecord.score}
                            </span>
                            /50
                            {' · '}
                          </>
                        )}
                        Жис:{' '}
                        <span className="text-slate-900 font-semibold">
                          {item.physicalRecord.exempted ? 'Озод' : item.physicalRecord.totalScore}
                        </span>
                        {!item.physicalRecord.exempted && '/30'}
                        {item.shootingRecord && (
                          <>
                            {' · '}
                            Ўқ:{' '}
                            <span className="text-slate-900 font-semibold">
                              {item.shootingRecord.score}
                            </span>
                            /20
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right min-w-[110px]">
                      <div className="font-mono tabular-nums text-lg font-bold text-slate-900">
                        {item.normalizedFinalScore} / 100
                      </div>
                      <div className={`text-xs font-semibold ${getGradeColor(item.gradeCode)}`}>
                        {item.gradeLabel}
                      </div>
                    </div>

                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-2 bg-slate-50/60 border-t border-slate-100 space-y-4">
                    <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                      <div>
                        <span className="font-medium text-slate-800">Асос норматив версияси:</span>{' '}
                        {item.orderNumber} ({item.orderDate}), Версия{' '}
                        <span className="font-mono">v{item.normativeVersionLabel}</span>
                        {boundVersion && (
                          <span className="text-slate-500">
                            {' '}
                            · Амал қилиш даври: {boundVersion.effectiveFrom}
                            {boundVersion.effectiveTo ? ` — ${boundVersion.effectiveTo}` : ' дан'}
                            {boundVersion.status === 'archived' ? ' (Архивланган)' : ' (Фаол)'}
                          </span>
                        )}
                      </div>
                      <div>{SERVICE_CATEGORY_LABELS[item.officerSnapshot.serviceCategory]}</div>
                    </div>

                    {!item.allMinimumsPassed && item.minimumFailures.length > 0 && (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 space-y-1">
                        <div className="font-semibold">Минимал талаблар бузилиши қайд этилган:</div>
                        {item.minimumFailures.map((err, i) => (
                          <div key={i}>• {err}</div>
                        ))}
                      </div>
                    )}

                    <div
                      className={`grid grid-cols-1 gap-4 ${
                        item.theoreticalRecord && item.shootingRecord
                          ? 'lg:grid-cols-3'
                          : item.theoreticalRecord || item.shootingRecord
                          ? 'lg:grid-cols-2'
                          : 'lg:grid-cols-1'
                      }`}
                    >
                      {item.theoreticalRecord && (
                        <div className="bg-white border border-slate-200 rounded-md p-4 space-y-2">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <span className="text-xs font-semibold text-slate-900">
                              Назарий тайёргарлик (алоҳида баённома)
                            </span>
                            <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                              {item.theoreticalRecord.score} / 50
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 space-y-1 font-mono tabular-nums">
                            <div>Билет №: {item.theoreticalRecord.testTicketNumber}</div>
                            <div>
                              Тўғри жавоблар: {item.theoreticalRecord.correctAnswers} /{' '}
                              {item.theoreticalRecord.totalQuestions}
                            </div>
                            <div>
                              Минимал талаб (≥{item.theoreticalRecord.minRequiredScore}):{' '}
                              <span
                                className={
                                  item.theoreticalRecord.passedMinimum
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-red-700 font-semibold'
                                }
                              >
                                {item.theoreticalRecord.passedMinimum ? 'Бажарилди' : 'Бажарилмади'}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="bg-white border border-slate-200 rounded-md p-4 space-y-2">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                          <span className="text-xs font-semibold text-slate-900">
                            Жисмоний тайёргарлик (алоҳида баённома)
                          </span>
                          <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                            {item.physicalRecord.exempted
                              ? 'Озод'
                              : `${item.physicalRecord.totalScore} / 30`}
                          </span>
                        </div>
                        {item.physicalRecord.exempted ? (
                          <div className="text-xs text-amber-800 space-y-1">
                            <div className="font-medium">
                              Имтиёз / озод этиш асосида баҳоланмади
                            </div>
                            {item.physicalRecord.specialStatusSnapshot && (
                              <div className="font-mono text-slate-600">
                                Ҳужжат: {item.physicalRecord.specialStatusSnapshot.documentNumber}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1.5 text-xs">
                            {item.physicalRecord.exercises.map((ex) => (
                              <div
                                key={ex.ruleId}
                                className="flex items-center justify-between gap-2 text-slate-700"
                              >
                                <span className="truncate">{ex.exerciseName}</span>
                                <span className="font-mono tabular-nums shrink-0">
                                  {ex.rawInput} →{' '}
                                  <strong className="text-slate-900">{ex.earnedPoints}</strong>/
                                  {ex.maxPoints}
                                </span>
                              </div>
                            ))}
                            <div className="pt-1 border-t border-slate-100 font-mono tabular-nums text-slate-600">
                              Мин. талаб (≥{item.physicalRecord.minRequiredScore}):{' '}
                              <span
                                className={
                                  item.physicalRecord.passedMinimum
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-red-700 font-semibold'
                                }
                              >
                                {item.physicalRecord.passedMinimum ? 'Бажарилди' : 'Бажарилмади'}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      {item.shootingRecord && (
                        <div className="bg-white border border-slate-200 rounded-md p-4 space-y-2">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <span className="text-xs font-semibold text-slate-900">
                              Ўқ отиш тайёргарлиги (алоҳида баённома)
                            </span>
                            <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                              {item.shootingRecord.score} / 20
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 space-y-1 font-mono tabular-nums">
                            <div>Баённома №: {item.shootingRecord.protocolNumber}</div>
                            <div>
                              Қурол / машқ: {item.shootingRecord.weaponType} ·{' '}
                              {item.shootingRecord.exerciseCode}
                            </div>
                            <div>
                              Нишон очкоси: {item.shootingRecord.rawTargetPoints} (
                              {item.shootingRecord.targetHits} та тегиш)
                            </div>
                            <div>
                              Минимал талаб (≥{item.shootingRecord.minRequiredScore}):{' '}
                              <span
                                className={
                                  item.shootingRecord.passedMinimum
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-red-700 font-semibold'
                                }
                              >
                                {item.shootingRecord.passedMinimum ? 'Бажарилди' : 'Бажарилмади'}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <FileText className="w-6 h-6 text-slate-300" />
              <span>Танланган фильтрлар бўйича сақланган баённомалар топилмади.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
