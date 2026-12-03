import React, { useMemo, useState } from 'react';
import { Plus, Search, UserCheck } from 'lucide-react';
import {
  calculateAgeOnDate,
  GENDER_LABELS,
  getActiveSpecialStatus,
  resolveAgeGroup,
  SERVICE_CATEGORY_LABELS,
  SPECIAL_STATUS_LABELS,
} from '../engine/assessmentEngine';
import type {
  Gender,
  NormativeVersion,
  OfficerProfile,
  ServiceCategory,
  SpecialStatusRecord,
} from '../types/assessment';

interface OfficersRegistryPanelProps {
  officers: OfficerProfile[];
  activeVersion: NormativeVersion;
  specialStatuses: SpecialStatusRecord[];
  onCreateOfficer: (payload: Omit<OfficerProfile, 'id' | 'isActiveOfficer'>) => Promise<void>;
  onStartAssessmentForOfficer: (officerId: string) => void;
  showAddForm: boolean;
  setShowAddForm: (v: boolean) => void;
}

export function OfficersRegistryPanel({
  officers,
  activeVersion,
  specialStatuses,
  onCreateOfficer,
  onStartAssessmentForOfficer,
  showAddForm,
  setShowAddForm,
}: OfficersRegistryPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ServiceCategory>('all');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [rank, setRank] = useState('Капитан');
  const [department, setDepartment] = useState('');
  const [birthDate, setBirthDate] = useState('1995-03-15');
  const [gender, setGender] = useState<Gender>('male');
  const [serviceCategory, setServiceCategory] = useState<ServiceCategory>('patrol');

  const todayStr = new Date().toISOString().slice(0, 10);

  const filteredOfficers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return officers.filter((o) => {
      if (categoryFilter !== 'all' && o.serviceCategory !== categoryFilter) return false;
      if (!q) return true;
      return (
        o.fullName.toLowerCase().includes(q) ||
        o.serviceId.toLowerCase().includes(q) ||
        o.department.toLowerCase().includes(q) ||
        o.rank.toLowerCase().includes(q)
      );
    });
  }, [officers, searchQuery, categoryFilter]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!fullName.trim() || !serviceId.trim() || !department.trim() || !birthDate) {
      setErrorMsg('Барча мажбурий майдонларни тўлдиринг.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateOfficer({
        fullName: fullName.trim(),
        serviceId: serviceId.trim(),
        rank: rank.trim(),
        department: department.trim(),
        birthDate,
        gender,
        serviceCategory,
      });
      setFullName('');
      setServiceId('');
      setDepartment('');
      setShowAddForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ходимни сақлашда хатолик юз берди.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Амалдаги ИИВ ходимлари реестри
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            600-сон буйруқ фақат амалда хизмат қилаётган ходимларга татбиқ этилади · Ёш гуруҳи туғилган санадан автоматик аниқланади
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showAddForm ? 'Форма ёпиш' : 'Янги ходим рўйхатга олиш'}</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-base font-bold text-slate-900">
              Амалдаги ходимни реестрга киритиш
            </h2>
            <span className="text-xs text-slate-500">
              Хизмат мақоми: Амалдаги ИИВ ходими (номзод эмас)
            </span>
          </div>

          {errorMsg && (
            <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Ф.И.О. (тўлиқ)
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Масалан: Алимов Бекзод Шуҳратович"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Хизмат гувоҳномаси рақами
              </label>
              <input
                type="text"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                placeholder="ИИВ-08420"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Махсус унвони
              </label>
              <input
                type="text"
                value={rank}
                onChange={(e) => setRank(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Бўлинма / бошқарма номи
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Тезкор-қидирув хизмати"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Туғилган санаси
              </label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Жинси
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                <option value="male">Эркак ходим</option>
                <option value="female">Аёл ходим</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Хизмат йўналиши / тоифаси (600-сон буйруқ иловаси бўйича)
            </label>
            <select
              value={serviceCategory}
              onChange={(e) => setServiceCategory(e.target.value as ServiceCategory)}
              className="w-full md:w-1/2 px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <option value="special">{SERVICE_CATEGORY_LABELS.special}</option>
              <option value="patrol">{SERVICE_CATEGORY_LABELS.patrol}</option>
              <option value="staff">{SERVICE_CATEGORY_LABELS.staff}</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              Бекор қилиш
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md cursor-pointer"
            >
              {submitting ? 'Сақланмоқда...' : 'Реестрга сақлаш'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ф.И.О., гувоҳнома рақами ёки бўлинма бўйича қидириш..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            {(['all', 'special', 'patrol', 'staff'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'all'
                  ? 'Барчаси'
                  : cat === 'special'
                  ? '1-тоифа'
                  : cat === 'patrol'
                  ? '2-тоифа'
                  : '3-тоифа'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Ходим / Гувоҳнома</th>
                <th className="py-3 px-4">Бўлинма ва йўналиш</th>
                <th className="py-3 px-4">Туғилган сана · Ёш</th>
                <th className="py-3 px-4">Ёш гуруҳи · Жинси</th>
                <th className="py-3 px-4">Алоҳида ҳолат</th>
                <th className="py-3 px-4 text-right">Амал</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredOfficers.map((officer) => {
                const age = calculateAgeOnDate(officer.birthDate, todayStr);
                const ageGroup = resolveAgeGroup(activeVersion.ageGroups, age);
                const activeSpecial = getActiveSpecialStatus(specialStatuses, officer.id, todayStr);

                return (
                  <tr key={officer.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{officer.fullName}</div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        {officer.rank} · {officer.serviceId}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800">{officer.department}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {SERVICE_CATEGORY_LABELS[officer.serviceCategory]}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      <div>{officer.birthDate}</div>
                      <div className="text-xs text-slate-500">{age} ёш</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-900 font-medium">
                        {ageGroup ? ageGroup.label : 'Аниқланмаган'}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {GENDER_LABELS[officer.gender]}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {activeSpecial ? (
                        <div className="text-xs">
                          <div className="font-medium text-amber-800">
                            {SPECIAL_STATUS_LABELS[activeSpecial.type]}
                          </div>
                          <div className="font-mono tabular-nums text-slate-500 mt-0.5">
                            {activeSpecial.documentNumber}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">Умумий тартиб</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onStartAssessmentForOfficer(officer.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 border border-blue-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Баҳолаш</span>
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredOfficers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    Қидирув мезонларига мос амалдаги ходим топилмади.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
