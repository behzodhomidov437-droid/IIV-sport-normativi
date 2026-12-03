import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Download, Lock, ShieldAlert } from 'lucide-react';
import {
  calculateAgeOnDate,
  evaluateFinalControl,
  evaluatePhysicalAssessment,
  GENDER_LABELS,
  getActiveSpecialStatus,
  resolveAgeGroup,
  resolveNormativeVersionForDate,
  SERVICE_CATEGORY_LABELS,
  SPECIAL_STATUS_LABELS,
} from '../engine/assessmentEngine';
import { computeSummaryStats, exportSummaryToExcel } from '../utils/exportExcel';
import type {
  FinalControlAssessment,
  Gender,
  NormativeVersion,
  OfficerProfile,
  ServiceCategory,
  SpecialStatusRecord,
} from '../types/assessment';

interface FinalControlPanelProps {
  officers: OfficerProfile[];
  assessments: FinalControlAssessment[];
  normativeVersions: NormativeVersion[];
  specialStatuses: SpecialStatusRecord[];
  selectedOfficerId: string;
  onSelectOfficerId: (id: string) => void;
  onSaveAssessment: (assessment: FinalControlAssessment) => Promise<void>;
  onJumpToIncompleteNormative: (filter: {
    ageGroupCode: string;
    gender: Gender;
    serviceCategory: ServiceCategory;
  }) => void;
}

export function FinalControlPanel({
  officers,
  assessments,
  normativeVersions,
  specialStatuses,
  selectedOfficerId,
  onSelectOfficerId,
  onSaveAssessment,
  onJumpToIncompleteNormative,
}: FinalControlPanelProps) {
  const [assessmentDate, setAssessmentDate] = useState<string>('2026-11-24');
  const [rawInputs, setRawInputs] = useState<Record<string, string>>({});

  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedOfficer = useMemo(
    () => officers.find((o) => o.id === selectedOfficerId) ?? officers[0] ?? null,
    [officers, selectedOfficerId]
  );

  const resolvedVersion = useMemo(
    () => resolveNormativeVersionForDate(normativeVersions, assessmentDate),
    [normativeVersions, assessmentDate]
  );

  const activeSpecialStatus = useMemo(() => {
    if (!selectedOfficer) return null;
    return getActiveSpecialStatus(specialStatuses, selectedOfficer.id, assessmentDate);
  }, [specialStatuses, selectedOfficer, assessmentDate]);

  const age = useMemo(() => {
    if (!selectedOfficer) return 0;
    return calculateAgeOnDate(selectedOfficer.birthDate, assessmentDate);
  }, [selectedOfficer, assessmentDate]);

  const ageGroup = useMemo(() => {
    if (!resolvedVersion) return null;
    return resolveAgeGroup(resolvedVersion.ageGroups, age);
  }, [resolvedVersion, age]);

  const physicalEval = useMemo(() => {
    if (!selectedOfficer) return null;
    return evaluatePhysicalAssessment({
      officer: selectedOfficer,
      assessmentDate,
      version: resolvedVersion,
      rawInputs,
      specialStatus: activeSpecialStatus,
    });
  }, [selectedOfficer, assessmentDate, resolvedVersion, rawInputs, activeSpecialStatus]);

  // Pre-fill reasonable empty inputs when officer/rules change so user sees structure cleanly
  useEffect(() => {
    if (!physicalEval?.rules) return;
    setRawInputs((prev) => {
      const next = { ...prev };
      for (const r of physicalEval.rules) {
        if (next[r.id] === undefined) {
          next[r.id] = '';
        }
      }
      return next;
    });
  }, [physicalEval?.rules]);

  const policy = resolvedVersion?.finalControlPolicy;

  const finalVerdict = useMemo(() => {
    if (!policy) return null;
    return evaluateFinalControl({
      policy,
      physicalRecord: physicalEval?.record ?? null,
    });
  }, [policy, physicalEval]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaveFeedback(null);
    if (!selectedOfficer || !resolvedVersion || !physicalEval?.record || !finalVerdict) {
      setSaveFeedback({
        type: 'err',
        text: 'Баҳолаш маълумотлари тўлиқ эмас ёки нормативлар блокланган.',
      });
      return;
    }

    const payload: FinalControlAssessment = {
      id: `fa_${Date.now()}`,
      createdAt: new Date().toISOString(),
      officerId: selectedOfficer.id,
      officerSnapshot: {
        fullName: selectedOfficer.fullName,
        rank: selectedOfficer.rank,
        serviceId: selectedOfficer.serviceId,
        department: selectedOfficer.department,
        birthDate: selectedOfficer.birthDate,
        gender: selectedOfficer.gender,
        serviceCategory: selectedOfficer.serviceCategory,
      },
      assessmentDate,
      normativeVersionId: resolvedVersion.id,
      normativeVersionLabel: resolvedVersion.versionLabel,
      orderNumber: resolvedVersion.orderNumber,
      orderDate: resolvedVersion.orderDate,
      policySnapshot: resolvedVersion.finalControlPolicy,
      physicalRecord: physicalEval.record,
      totalRawScore: finalVerdict.totalRawScore,
      normalizedFinalScore: finalVerdict.normalizedFinalScore,
      gradeCode: finalVerdict.gradeCode,
      gradeLabel: finalVerdict.gradeLabel,
      minimumFailures: finalVerdict.minimumFailures,
      allMinimumsPassed: finalVerdict.allMinimumsPassed,
      normativeRulesSnapshot: physicalEval.rules,
    };

    setSaving(true);
    try {
      await onSaveAssessment(payload);
      setSaveFeedback({
        type: 'ok',
        text: `Якуний назорат баённомаси v${resolvedVersion.versionLabel} нормативи билан сақланди.`,
      });
    } catch (err) {
      setSaveFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Сақлашда хатолик юз берди.',
      });
    } finally {
      setSaving(false);
    }
  }

  function getVerdictBadgeStyle(code: string): string {
    switch (code) {
      case 'excellent':
        return 'bg-emerald-50 border-emerald-300 text-emerald-900';
      case 'good':
        return 'bg-sky-50 border-sky-300 text-sky-900';
      case 'satisfactory':
        return 'bg-amber-50 border-amber-300 text-amber-900';
      default:
        return 'bg-red-50 border-red-300 text-red-900';
    }
  }

  if (!selectedOfficer) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
        Баҳолаш ўтказиш учун аввал «Ходимлар реестри»да амалдаги ходимни қўшинг.
      </div>
    );
  }

  const isBlocked = !physicalEval?.completeness.isComplete || !physicalEval.record;

  const submissionStats = useMemo(
    () => computeSummaryStats(officers, assessments),
    [officers, assessments]
  );

  function handleQuickExcelExport() {
    const fileName = exportSummaryToExcel({
      officers,
      assessments,
      versionLabel: resolvedVersion?.versionLabel,
    });
    setSaveFeedback({
      type: 'ok',
      text: `Умумий Excel ведомост юклаб олинди: ${fileName}`,
    });
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Якуний назорат ва автоматик баҳолаш
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            600-сон буйруқ (10.10.2025) · Жисмоний тайёргарлик (макс. 30 балл) · 70–89% «яхши», 90–100% «аъло»
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="text-xs text-slate-600 font-mono tabular-nums">
            Топширганлар:{' '}
            <strong className="text-slate-900">
              {submissionStats.submittedCount} / {submissionStats.totalOfficers}
            </strong>
            {submissionStats.allSubmitted && (
              <span className="ml-1.5 text-emerald-700 font-sans font-semibold">
                · Барчаси топширди
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleQuickExcelExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Умумий Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 8 Columns: Parameters + 3 Separate Assessment Modules */}
        <div className="xl:col-span-8 space-y-6">
          {/* 1. Officer & Date Context */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="font-display text-base font-bold text-slate-900">
                1. Ходим ва текширув параметрлари
              </h2>
              {resolvedVersion ? (
                <span className="text-xs font-mono text-slate-600">
                  {resolvedVersion.orderNumber} ({resolvedVersion.orderDate}) · Версия v
                  {resolvedVersion.versionLabel}
                </span>
              ) : (
                <span className="text-xs font-medium text-red-700">
                  Фаол норматив версияси топилмади
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Амалдаги ИИВ ходими
                </label>
                <select
                  value={selectedOfficer.id}
                  onChange={(e) => {
                    onSelectOfficerId(e.target.value);
                    setSaveFeedback(null);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {officers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.fullName} — {o.rank} ({o.serviceId})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Текширув ўтказилаётган сана
                </label>
                <input
                  type="date"
                  value={assessmentDate}
                  onChange={(e) => {
                    setAssessmentDate(e.target.value);
                    setSaveFeedback(null);
                  }}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
              <div>
                <div className="text-slate-500">Туғилган сана · Ёши</div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                  {selectedOfficer.birthDate} ({age} ёш)
                </div>
              </div>
              <div>
                <div className="text-slate-500">Ёш гуруҳи</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {ageGroup ? ageGroup.label : 'Аниқланмади'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Жинси</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {GENDER_LABELS[selectedOfficer.gender]}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Хизмат йўналиши</div>
                <div className="font-semibold text-slate-900 mt-0.5 truncate">
                  {SERVICE_CATEGORY_LABELS[selectedOfficer.serviceCategory]}
                </div>
              </div>
            </div>

            {activeSpecialStatus && (
              <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-md text-xs text-amber-950 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    Алоҳида ҳолат амалда: {SPECIAL_STATUS_LABELS[activeSpecialStatus.type]}
                  </span>
                </div>
                <div className="text-amber-900">
                  Ҳужжат: <span className="font-mono">{activeSpecialStatus.documentNumber}</span> (
                  {activeSpecialStatus.issuedBy}) · Муддати:{' '}
                  <span className="font-mono tabular-nums">
                    {activeSpecialStatus.validFrom} — {activeSpecialStatus.validTo}
                  </span>
                </div>
                {activeSpecialStatus.notes && (
                  <div className="text-amber-800">{activeSpecialStatus.notes}</div>
                )}
              </div>
            )}
          </section>

          {/* 2. Physical Training Module (Max 30) */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  2. Жисмоний тайёргарлик (алоҳида блок · макс. 30 балл)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Натижалар расмий норматив чегаралари билан солиштирилиб, автоматик ҳисобланади
                </p>
              </div>
              <div className="font-mono tabular-nums text-lg font-bold text-slate-900">
                {physicalEval?.record?.exempted
                  ? 'Озод этилган'
                  : `${physicalEval?.record?.totalScore ?? 0} / 30 балл`}
              </div>
            </div>

            {/* Completeness Guard Block */}
            {isBlocked && physicalEval && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-md space-y-3">
                <div className="flex items-start gap-2.5 text-red-900">
                  <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold text-sm">
                      Нормативлар тўлиқ киритилмаган — автоматик баҳолаш ишга туширилмади
                    </div>
                    <ul className="text-xs text-red-800 space-y-1 list-disc pl-4">
                      {physicalEval.completeness.reasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {ageGroup && (
                  <button
                    type="button"
                    onClick={() =>
                      onJumpToIncompleteNormative({
                        ageGroupCode: ageGroup.code,
                        gender: selectedOfficer.gender,
                        serviceCategory: selectedOfficer.serviceCategory,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors cursor-pointer"
                  >
                    <span>Нормативлар базасида тўлдириш</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Exempted State */}
            {!isBlocked && physicalEval?.record?.exempted && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-md text-sm text-slate-700">
                Ходим ушбу санада тиббий ёки хизмат асосига кўра жисмоний тайёргарлик синовларидан{' '}
                <strong className="text-slate-900">расмий равишда озод этилган</strong>. Жисмоний блок
                алоҳида озод мақоми билан сақланади.
              </div>
            )}

            {/* Complete Active Physical Exercises Table */}
            {!isBlocked && physicalEval?.record && !physicalEval.record.exempted && (
              <div className="divide-y divide-slate-100">
                {physicalEval.rules.map((rule) => {
                  const evalItem = physicalEval.record!.exercises.find((e) => e.ruleId === rule.id);
                  const unitHint =
                    rule.unit === 'sec'
                      ? 'сония (мас: 13.2)'
                      : rule.unit === 'min_sec'
                      ? 'мм:сс (мас: 12:15)'
                      : rule.unit === 'reps'
                      ? 'марта (мас: 14)'
                      : 'балл';

                  return (
                    <div
                      key={rule.id}
                      className="py-3.5 first:pt-0 last:pb-0 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                    >
                      <div className="md:col-span-5">
                        <div className="font-medium text-sm text-slate-900">{rule.exerciseName}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {rule.annexNumber} · Макс: {rule.maxPoints} балл · Мин: {evalItem?.minRequiredPoints ?? rule.minRequiredPoints} балл
                        </div>
                      </div>

                      <div className="md:col-span-3">
                        <input
                          type="text"
                          value={rawInputs[rule.id] ?? ''}
                          onChange={(e) =>
                            setRawInputs((prev) => ({
                              ...prev,
                              [rule.id]: e.target.value,
                            }))
                          }
                          placeholder={unitHint}
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                        />
                      </div>

                      <div className="md:col-span-4 flex items-center justify-between md:justify-end gap-4">
                        <div className="text-xs text-slate-500 text-right">
                          <div>{evalItem?.matchedThresholdLabel ?? 'Киритилмаган'}</div>
                          {evalItem && evalItem.numericValue !== null && !evalItem.passedMin && (
                            <div className="text-red-700 font-medium">Минимал чегарадан паст</div>
                          )}
                        </div>
                        <div className="font-mono tabular-nums text-base font-bold text-slate-900 min-w-[68px] text-right">
                          {evalItem?.earnedPoints ?? 0} / {rule.maxPoints}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Columns: Sticky Final Control Verdict Sheet */}
        <aside className="xl:col-span-4 xl:sticky xl:top-6 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">
              Якуний назорат хулосаси
            </h2>
            {resolvedVersion && (
              <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-500">
                <Lock className="w-3 h-3" />v{resolvedVersion.versionLabel}
              </span>
            )}
          </div>

          {finalVerdict && (
            <>
              <div
                className={`p-4 border rounded-md space-y-1 ${getVerdictBadgeStyle(
                  finalVerdict.gradeCode
                )}`}
              >
                <div className="text-xs font-medium opacity-80">Умумий якуний баҳо</div>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="font-display text-xl font-bold">{finalVerdict.gradeLabel}</div>
                  <div className="font-mono tabular-nums text-2xl font-bold">
                    {finalVerdict.normalizedFinalScore}
                    <span className="text-sm font-normal opacity-75"> / 100</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 text-sm">
                <div className="text-xs font-semibold text-slate-600">
                  Жисмоний тайёргарлик ва минимал талаб назорати
                </div>

                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <div>
                    <div className="text-slate-800 font-medium">Жисмоний тайёргарлик</div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {physicalEval?.record?.exempted
                        ? 'Имтиёз / Озод этилган'
                        : `Мин. талаб: ${physicalEval?.record?.minRequiredScore ?? policy?.physicalMin ?? 15} балл`}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-bold text-slate-900">
                      {isBlocked
                        ? 'Блокланган'
                        : physicalEval?.record?.exempted
                        ? 'Озод'
                        : `${physicalEval?.record?.totalScore ?? 0} / 30`}
                    </div>
                    {!isBlocked && (
                      <div
                        className={`text-xs ${
                          physicalEval?.record?.passedMinimum ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {physicalEval?.record?.passedMinimum ? 'Ўтди' : 'Ўтмади'}
                      </div>
                    )}
                  </div>
                </div>

                {!isBlocked &&
                  physicalEval?.record &&
                  !physicalEval.record.exempted &&
                  physicalEval.record.exercises.map((ex) => (
                    <div
                      key={ex.ruleId}
                      className="flex items-center justify-between py-1.5 border-b border-slate-100 text-xs"
                    >
                      <span className="text-slate-600 truncate pr-2">{ex.exerciseName}</span>
                      <span className="font-mono tabular-nums shrink-0">
                        <strong className="text-slate-900">{ex.earnedPoints}</strong> / {ex.maxPoints}
                        <span
                          className={`ml-2 ${ex.passedMin ? 'text-emerald-700' : 'text-red-700'}`}
                        >
                          {ex.passedMin ? 'Ўтди' : 'Ўтмади'}
                        </span>
                      </span>
                    </div>
                  ))}
              </div>

              {!finalVerdict.allMinimumsPassed && finalVerdict.minimumFailures.length > 0 && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 space-y-1">
                  <div className="font-semibold">Минимал талаб чеклови:</div>
                  {finalVerdict.minimumFailures.map((f, idx) => (
                    <div key={idx}>• {f}</div>
                  ))}
                </div>
              )}

              <div className="text-xs text-slate-500 space-y-1 pt-1">
                <div>Шкала (600-сон буйруқ):</div>
                <div className="font-mono tabular-nums">
                  90–100: «аъло» · 70–89: «яхши» · 55–69: «қониқарли»
                </div>
              </div>
            </>
          )}

          {saveFeedback && (
            <div
              className={`p-3 rounded-md border text-xs flex items-start gap-2 ${
                saveFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {saveFeedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              )}
              <span>{saveFeedback.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isBlocked || saving}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
          >
            {saving
              ? 'Сақланмоқда...'
              : isBlocked
              ? 'Баҳолаш блокланган (норматив тўлиқ эмас)'
              : 'Якуний назоратни расмийлаштириш'}
          </button>
        </aside>
      </div>
    </form>
  );
}
