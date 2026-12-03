import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Edit3, Lock, Plus, Save, Trash2 } from 'lucide-react';
import {
  GENDER_LABELS,
  SERVICE_CATEGORY_LABELS,
  validateNormativeCompleteness,
} from '../engine/assessmentEngine';
import type {
  ExerciseUnit,
  FinalControlPolicy,
  Gender,
  NormativeThreshold,
  NormativeVersion,
  PhysicalNormativeRule,
  ServiceCategory,
  ThresholdDirection,
} from '../types/assessment';

interface NormativesAdminPanelProps {
  versions: NormativeVersion[];
  initialFilter?: {
    ageGroupCode: string;
    gender: Gender;
    serviceCategory: ServiceCategory;
  } | null;
  onPublishNewVersion: (payload: {
    versionLabel: string;
    orderNumber: string;
    orderDate: string;
    effectiveFrom: string;
    createdBy: string;
    changeNote: string;
    ageGroups: NormativeVersion['ageGroups'];
    physicalNormatives: PhysicalNormativeRule[];
    finalControlPolicy: FinalControlPolicy;
  }) => Promise<void>;
  triggerNewVersionMode: number;
}

export function NormativesAdminPanel({
  versions,
  initialFilter,
  onPublishNewVersion,
  triggerNewVersionMode,
}: NormativesAdminPanelProps) {
  const activeVersion = useMemo(
    () => versions.find((v) => v.status === 'active') ?? versions[0],
    [versions]
  );

  const [selectedVersionId, setSelectedVersionId] = useState<string>(activeVersion?.id ?? '');
  const [filterAgeGroup, setFilterAgeGroup] = useState<string>(
    initialFilter?.ageGroupCode ?? 'G1'
  );
  const [filterGender, setFilterGender] = useState<Gender>(initialFilter?.gender ?? 'male');
  const [filterCategory, setFilterCategory] = useState<ServiceCategory>(
    initialFilter?.serviceCategory ?? 'special'
  );

  // Draft editing state (only edits into a NEW normative version, never mutating archived versions!)
  const [isDrafting, setIsDrafting] = useState(false);
  const [draftRules, setDraftRules] = useState<PhysicalNormativeRule[]>([]);
  const [draftPolicy, setDraftPolicy] = useState<FinalControlPolicy>(
    activeVersion.finalControlPolicy
  );
  const [newVersionLabel, setNewVersionLabel] = useState('');
  const [newEffectiveFrom, setNewEffectiveFrom] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [changeNote, setChangeNote] = useState('');
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);

  // New exercise add state
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [newExName, setNewExName] = useState('1000 метрга югуриш');
  const [newExAnnex, setNewExAnnex] = useState('1-илова');
  const [newExUnit, setNewExUnit] = useState<ExerciseUnit>('min_sec');
  const [newExDir, setNewExDir] = useState<ThresholdDirection>('lower_is_better');
  const [newExMaxPts, setNewExMaxPts] = useState(10);
  const [newExMinPts, setNewExMinPts] = useState(5);

  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (initialFilter) {
      setFilterAgeGroup(initialFilter.ageGroupCode);
      setFilterGender(initialFilter.gender);
      setFilterCategory(initialFilter.serviceCategory);
      setSelectedVersionId(activeVersion.id);
    }
  }, [initialFilter, activeVersion.id]);

  useEffect(() => {
    if (triggerNewVersionMode > 0) {
      startNewVersionDraft();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerNewVersionMode]);

  const viewedVersion = useMemo(
    () => versions.find((v) => v.id === selectedVersionId) ?? activeVersion,
    [versions, selectedVersionId, activeVersion]
  );

  function suggestNextVersionLabel(current: string): string {
    const parts = current.split('.').map(Number);
    if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
      return `${parts[0]}.${parts[1] + 1}`;
    }
    return `${current}.1`;
  }

  function startNewVersionDraft() {
    setFeedback(null);
    setSelectedVersionId(activeVersion.id);
    setDraftRules(JSON.parse(JSON.stringify(activeVersion.physicalNormatives)));
    setDraftPolicy({ ...activeVersion.finalControlPolicy });
    setNewVersionLabel(suggestNextVersionLabel(activeVersion.versionLabel));
    setNewEffectiveFrom(new Date().toISOString().slice(0, 10));
    setChangeNote('Расмий норматив жадвалига ўзгартириш киритилди.');
    setIsDrafting(true);
    setEditingRuleId(null);
  }

  const workingRules = isDrafting ? draftRules : viewedVersion.physicalNormatives;

  // Completeness matrix across all 6 age groups x 2 genders x 3 service categories
  const completenessMatrix = useMemo(() => {
    const versionForCheck: NormativeVersion = isDrafting
      ? {
          ...activeVersion,
          effectiveFrom: newEffectiveFrom,
          effectiveTo: null,
          physicalNormatives: draftRules,
          finalControlPolicy: draftPolicy,
        }
      : viewedVersion;

    const checkDate = isDrafting ? newEffectiveFrom : viewedVersion.effectiveFrom;
    const cells: {
      ageGroupCode: string;
      gender: Gender;
      serviceCategory: ServiceCategory;
      isComplete: boolean;
      totalMaxPoints: number;
      reasons: string[];
    }[] = [];

    for (const ag of versionForCheck.ageGroups) {
      for (const g of ['male', 'female'] as Gender[]) {
        for (const cat of ['special', 'patrol', 'staff'] as ServiceCategory[]) {
          const { check } = validateNormativeCompleteness(
            versionForCheck,
            ag.code,
            g,
            cat,
            checkDate
          );
          cells.push({
            ageGroupCode: ag.code,
            gender: g,
            serviceCategory: cat,
            isComplete: check.isComplete,
            totalMaxPoints: check.totalConfiguredMaxPoints,
            reasons: check.reasons,
          });
        }
      }
    }
    return cells;
  }, [isDrafting, activeVersion, viewedVersion, draftRules, draftPolicy, newEffectiveFrom]);

  const incompleteCells = completenessMatrix.filter((c) => !c.isComplete);

  const filteredRules = useMemo(() => {
    return workingRules.filter(
      (r) =>
        r.ageGroupCode === filterAgeGroup &&
        r.gender === filterGender &&
        r.serviceCategory === filterCategory
    );
  }, [workingRules, filterAgeGroup, filterGender, filterCategory]);

  const filteredTotalPoints = filteredRules.reduce((acc, r) => acc + r.maxPoints, 0);

  function updateRuleField(ruleId: string, updater: (r: PhysicalNormativeRule) => PhysicalNormativeRule) {
    setDraftRules((prev) => prev.map((r) => (r.id === ruleId ? updater(r) : r)));
  }

  function updateThreshold(
    ruleId: string,
    thresholdId: string,
    field: keyof NormativeThreshold,
    value: string | number
  ) {
    updateRuleField(ruleId, (r) => ({
      ...r,
      thresholds: r.thresholds.map((t) => (t.id === thresholdId ? { ...t, [field]: value } : t)),
    }));
  }

  function handleAddExercise(e: React.FormEvent) {
    e.preventDefault();
    if (!newExName.trim()) return;

    const defaultThresholds: NormativeThreshold[] =
      newExDir === 'lower_is_better'
        ? [
            { id: `nt_1_${Date.now()}`, label: '≤ 4:10', boundValue: 250, points: newExMaxPts },
            {
              id: `nt_2_${Date.now()}`,
              label: '≤ 4:25',
              boundValue: 265,
              points: Math.max(1, newExMaxPts - 1),
            },
            {
              id: `nt_3_${Date.now()}`,
              label: '≤ 4:40',
              boundValue: 280,
              points: Math.max(1, newExMaxPts - 2),
            },
            {
              id: `nt_4_${Date.now()}`,
              label: '≤ 4:55',
              boundValue: 295,
              points: Math.max(1, newExMaxPts - 3),
            },
            { id: `nt_5_${Date.now()}`, label: '≤ 5:15', boundValue: 315, points: newExMinPts },
          ]
        : [
            { id: `nt_1_${Date.now()}`, label: '≥ 20 марта', boundValue: 20, points: newExMaxPts },
            {
              id: `nt_2_${Date.now()}`,
              label: '≥ 17 марта',
              boundValue: 17,
              points: Math.max(1, newExMaxPts - 1),
            },
            {
              id: `nt_3_${Date.now()}`,
              label: '≥ 14 марта',
              boundValue: 14,
              points: Math.max(1, newExMaxPts - 2),
            },
            { id: `nt_4_${Date.now()}`, label: '≥ 10 марта', boundValue: 10, points: newExMinPts },
          ];

    const newRule: PhysicalNormativeRule = {
      id: `rule_${Date.now()}`,
      orderNumber: '600-сон',
      orderDate: '2025-10-10',
      annexNumber: newExAnnex,
      ageGroupCode: filterAgeGroup,
      gender: filterGender,
      serviceCategory: filterCategory,
      exerciseName: newExName.trim(),
      unit: newExUnit,
      direction: newExDir,
      maxPoints: newExMaxPts,
      minRequiredPoints: newExMinPts,
      effectiveFrom: newEffectiveFrom,
      effectiveTo: null,
      isComplete: true,
      thresholds: defaultThresholds,
    };

    setDraftRules((prev) => [...prev, newRule]);
    setShowAddExercise(false);
    setEditingRuleId(newRule.id);
  }

  function handleDeleteRule(ruleId: string) {
    setDraftRules((prev) => prev.filter((r) => r.id !== ruleId));
  }

  async function handlePublishVersion() {
    setFeedback(null);
    if (!newVersionLabel.trim() || !newEffectiveFrom) {
      setFeedback({
        type: 'err',
        text: 'Янги версия рақами ва кучга кириш санасини киритинг.',
      });
      return;
    }

    setPublishing(true);
    try {
      await onPublishNewVersion({
        versionLabel: newVersionLabel.trim(),
        orderNumber: '600-сон',
        orderDate: '2025-10-10',
        effectiveFrom: newEffectiveFrom,
        createdBy: 'ИИВ Нормативлар администратори',
        changeNote: changeNote.trim() || 'Расмий жадвал янгиланди.',
        ageGroups: activeVersion.ageGroups,
        physicalNormatives: draftRules,
        finalControlPolicy: draftPolicy,
      });
      setIsDrafting(false);
      setEditingRuleId(null);
      setFeedback({
        type: 'ok',
        text: `Янги норматив версияси v${newVersionLabel.trim()} тасдиқланди. Эски натижалар аввалги версияда ўзгаришсиз сақланди.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Версияни тасдиқлашда хатолик юз берди.',
      });
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Нормативлар базаси — Администратор панели
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            600-сон буйруқ (10.10.2025) · Расмий жадвал ўзгарганда янги версия яратилади, эски натижалар эски нормативда сақланади
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isDrafting ? (
            <button
              type="button"
              onClick={startNewVersionDraft}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Ўзгартириш киритиш (Янги версия)</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setIsDrafting(false);
                  setEditingRuleId(null);
                }}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                Лойиҳани бекор қилиш
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={handlePublishVersion}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-md cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{publishing ? 'Сақланмоқда...' : 'Янги версияни тасдиқлаш'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-md border text-xs flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Version Selector / Draft Metadata Header */}
      {isDrafting ? (
        <div className="bg-blue-50/60 border border-blue-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-blue-200 pb-2.5">
            <div className="font-display text-sm font-bold text-slate-900">
              Янги норматив версияси лойиҳаси (асос: v{activeVersion.versionLabel})
            </div>
            <span className="text-xs font-mono text-blue-800">
              600-сон буйруқ · 2025-10-10
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Янги версия рақами
              </label>
              <input
                type="text"
                value={newVersionLabel}
                onChange={(e) => setNewVersionLabel(e.target.value)}
                className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-md bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Амал қилиш бошланиши
              </label>
              <input
                type="date"
                value={newEffectiveFrom}
                onChange={(e) => setNewEffectiveFrom(e.target.value)}
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md bg-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ўзгартириш асоси / изоҳ
              </label>
              <input
                type="text"
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-blue-200/70">
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Назарий мин. (50 дан)
              </label>
              <input
                type="number"
                value={draftPolicy.theoreticalMin}
                onChange={(e) =>
                  setDraftPolicy((p) => ({ ...p, theoreticalMin: Number(e.target.value) || 0 }))
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Жисмоний мин. (30 дан)
              </label>
              <input
                type="number"
                value={draftPolicy.physicalMin}
                onChange={(e) =>
                  setDraftPolicy((p) => ({ ...p, physicalMin: Number(e.target.value) || 0 }))
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Ўқ отиш мин. (20 дан)
              </label>
              <input
                type="number"
                value={draftPolicy.shootingMin}
                onChange={(e) =>
                  setDraftPolicy((p) => ({ ...p, shootingMin: Number(e.target.value) || 0 }))
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Соғломлаштириш мин.
              </label>
              <input
                type="number"
                value={draftPolicy.healthGroupPhysicalMin}
                onChange={(e) =>
                  setDraftPolicy((p) => ({
                    ...p,
                    healthGroupPhysicalMin: Number(e.target.value) || 0,
                  }))
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md bg-white"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-slate-700">Версия тарихи:</label>
            <select
              value={viewedVersion.id}
              onChange={(e) => setSelectedVersionId(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.versionLabel} · {v.effectiveFrom}
                  {v.effectiveTo ? ` — ${v.effectiveTo}` : ' дан амалда'} (
                  {v.status === 'active' ? 'Фаол' : 'Архив'})
                </option>
              ))}
            </select>
            {viewedVersion.status === 'archived' && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                Архив версияси (эски натижалар учун ўзгармас)
              </span>
            )}
          </div>

          <div className="text-xs text-slate-600">
            <span className="font-medium text-slate-800">Изоҳ:</span> {viewedVersion.changeNote}
          </div>
        </div>
      )}

      {/* Completeness Alert / Matrix */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-slate-900">
            Нормативлар тўлиқлиги назорати (36 та ёш · жинс · тоифа матрицаси)
          </div>
          <div className="font-mono tabular-nums text-xs text-slate-600">
            Тўлиқ: {completenessMatrix.length - incompleteCells.length} / {completenessMatrix.length}
          </div>
        </div>

        {incompleteCells.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-red-700 font-medium">
              Тўлиқ киритилмаган гуруҳлар (баҳолаш блокланади):
            </span>
            {incompleteCells.map((cell) => (
              <button
                key={`${cell.ageGroupCode}_${cell.gender}_${cell.serviceCategory}`}
                type="button"
                onClick={() => {
                  setFilterAgeGroup(cell.ageGroupCode);
                  setFilterGender(cell.gender);
                  setFilterCategory(cell.serviceCategory);
                }}
                className="px-2.5 py-1 text-xs font-mono text-red-800 bg-red-50 border border-red-200 hover:bg-red-100 rounded transition-colors cursor-pointer"
              >
                {cell.ageGroupCode} · {cell.gender === 'male' ? 'Эркак' : 'Аёл'} ·{' '}
                {cell.serviceCategory === 'special'
                  ? '1-тоифа'
                  : cell.serviceCategory === 'patrol'
                  ? '2-тоифа'
                  : '3-тоифа'}{' '}
                ({cell.totalMaxPoints}/30)
              </button>
            ))}
          </div>
        ) : (
          <div className="text-xs text-emerald-700 font-medium">
            Барча 36 та гуруҳ бўйича нормативлар тўлиқ (30 балл) ва автоматик баҳолаш учун тайёр.
          </div>
        )}
      </div>

      {/* Filters & Rules Table */}
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Хизмат тоифаси
              </label>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value as ServiceCategory)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value="special">{SERVICE_CATEGORY_LABELS.special}</option>
                <option value="patrol">{SERVICE_CATEGORY_LABELS.patrol}</option>
                <option value="staff">{SERVICE_CATEGORY_LABELS.staff}</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Жинси</label>
              <select
                value={filterGender}
                onChange={(e) => setFilterGender(e.target.value as Gender)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value="male">{GENDER_LABELS.male}</option>
                <option value="female">{GENDER_LABELS.female}</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Ёш тоифаси
              </label>
              <select
                value={filterAgeGroup}
                onChange={(e) => setFilterAgeGroup(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
              >
                {viewedVersion.ageGroups.map((ag) => (
                  <option key={ag.code} value={ag.code}>
                    {ag.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] text-slate-500">Жами максимал балл</div>
              <div
                className={`font-mono tabular-nums text-sm font-bold ${
                  filteredTotalPoints === 30 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {filteredTotalPoints} / 30 балл
              </div>
            </div>

            {isDrafting && (
              <button
                type="button"
                onClick={() => setShowAddExercise(!showAddExercise)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Машқ қўшиш</span>
              </button>
            )}
          </div>
        </div>

        {isDrafting && showAddExercise && (
          <form
            onSubmit={handleAddExercise}
            className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Машқ номи</label>
              <input
                type="text"
                value={newExName}
                onChange={(e) => setNewExName(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Илова №</label>
              <input
                type="text"
                value={newExAnnex}
                onChange={(e) => setNewExAnnex(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ўлчов</label>
              <select
                value={newExUnit}
                onChange={(e) => {
                  const u = e.target.value as ExerciseUnit;
                  setNewExUnit(u);
                  setNewExDir(u === 'reps' || u === 'points' ? 'higher_is_better' : 'lower_is_better');
                }}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
              >
                <option value="sec">Сония</option>
                <option value="min_sec">Дақиқа:Сония</option>
                <option value="reps">Марта (сони)</option>
                <option value="points">Балл</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Макс / Мин</label>
              <div className="flex gap-1">
                <input
                  type="number"
                  value={newExMaxPts}
                  onChange={(e) => setNewExMaxPts(Number(e.target.value) || 10)}
                  className="w-1/2 px-2 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                />
                <input
                  type="number"
                  value={newExMinPts}
                  onChange={(e) => setNewExMinPts(Number(e.target.value) || 5)}
                  className="w-1/2 px-2 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                />
              </div>
            </div>
            <div>
              <button
                type="submit"
                className="w-full px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded cursor-pointer"
              >
                Қўшиш
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-200">
          {filteredRules.map((rule) => {
            const isEditingThis = isDrafting && editingRuleId === rule.id;

            return (
              <div key={rule.id} className="p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-display font-bold text-slate-900 text-base">
                        {rule.exerciseName}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-mono text-slate-600">
                        {rule.orderNumber} ({rule.orderDate}) · {rule.annexNumber}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                      Ёш тоифаси: {rule.ageGroupCode} · Жинси: {GENDER_LABELS[rule.gender]} · Амал
                      қилиш муддати: {isDrafting ? newEffectiveFrom : rule.effectiveFrom}
                      {rule.effectiveTo && !isDrafting ? ` — ${rule.effectiveTo}` : ' дан'}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-sm font-bold text-slate-900">
                        Макс: {rule.maxPoints} балл
                      </div>
                      <div className="text-xs text-slate-500">
                        Мин: {rule.minRequiredPoints} балл
                      </div>
                    </div>

                    {isDrafting && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingRuleId(isEditingThis ? null : rule.id)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                        >
                          {isEditingThis ? 'Ёпиш' : 'Таҳрирлаш'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(rule.id)}
                          className="p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                          title="Машқни ўчириш"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Thresholds Strip or Editor */}
                {isEditingThis ? (
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Машқ номи
                        </label>
                        <input
                          type="text"
                          value={rule.exerciseName}
                          onChange={(e) =>
                            updateRuleField(rule.id, (r) => ({
                              ...r,
                              exerciseName: e.target.value,
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Илова рақами
                        </label>
                        <input
                          type="text"
                          value={rule.annexNumber}
                          onChange={(e) =>
                            updateRuleField(rule.id, (r) => ({
                              ...r,
                              annexNumber: e.target.value,
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Макс. балл
                        </label>
                        <input
                          type="number"
                          value={rule.maxPoints}
                          onChange={(e) =>
                            updateRuleField(rule.id, (r) => ({
                              ...r,
                              maxPoints: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          Мин. балл
                        </label>
                        <input
                          type="number"
                          value={rule.minRequiredPoints}
                          onChange={(e) =>
                            updateRuleField(rule.id, (r) => ({
                              ...r,
                              minRequiredPoints: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-700">
                        Баҳолаш чегаралари (қиймат → балл)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                        {rule.thresholds.map((t) => (
                          <div
                            key={t.id}
                            className="bg-white border border-slate-200 rounded p-2 space-y-1.5"
                          >
                            <input
                              type="text"
                              value={t.label}
                              onChange={(e) =>
                                updateThreshold(rule.id, t.id, 'label', e.target.value)
                              }
                              className="w-full px-2 py-1 text-xs font-mono border border-slate-200 rounded"
                              placeholder="Матн"
                            />
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.1"
                                value={t.boundValue}
                                onChange={(e) =>
                                  updateThreshold(
                                    rule.id,
                                    t.id,
                                    'boundValue',
                                    Number(e.target.value) || 0
                                  )
                                }
                                className="w-1/2 px-1.5 py-1 text-xs font-mono border border-slate-200 rounded"
                                title="Чегара қиймати"
                              />
                              <input
                                type="number"
                                value={t.points}
                                onChange={(e) =>
                                  updateThreshold(
                                    rule.id,
                                    t.id,
                                    'points',
                                    Number(e.target.value) || 0
                                  )
                                }
                                className="w-1/2 px-1.5 py-1 text-xs font-mono font-bold border border-slate-200 rounded"
                                title="Балл"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {rule.thresholds.map((t) => (
                      <div
                        key={t.id}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded flex items-center justify-between text-xs font-mono tabular-nums"
                      >
                        <span className="text-slate-700">{t.label}</span>
                        <span className="font-bold text-slate-900">{t.points} б</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {filteredRules.length === 0 && (
            <div className="py-10 text-center text-sm text-slate-500">
              Танланган ёш гуруҳи, жинс ва тоифа учун машқлар киритилмаган.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
