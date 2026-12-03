import React, { useState } from 'react';
import { Plus, Power } from 'lucide-react';
import { SPECIAL_STATUS_LABELS } from '../engine/assessmentEngine';
import type {
  OfficerProfile,
  SpecialPhysicalMode,
  SpecialStatusRecord,
  SpecialStatusType,
} from '../types/assessment';

interface SpecialStatusesPanelProps {
  officers: OfficerProfile[];
  specialStatuses: SpecialStatusRecord[];
  onCreateSpecialStatus: (payload: Omit<SpecialStatusRecord, 'id' | 'active'>) => Promise<void>;
  onToggleSpecialStatus: (id: string, active: boolean) => Promise<void>;
  showAddForm: boolean;
  setShowAddForm: (v: boolean) => void;
}

const MODE_LABELS: Record<SpecialPhysicalMode, string> = {
  adapted_health_group: 'Соғломлаштириш гуруҳи (енгиллаштирилган талаб · мин. 12/30)',
  exempt_physical: 'Жисмоний синовдан озод қилиш (назарий + ўқ отиш сақланади)',
};

export function SpecialStatusesPanel({
  officers,
  specialStatuses,
  onCreateSpecialStatus,
  onToggleSpecialStatus,
  showAddForm,
  setShowAddForm,
}: SpecialStatusesPanelProps) {
  const [officerId, setOfficerId] = useState(officers[0]?.id ?? '');
  const [type, setType] = useState<SpecialStatusType>('health_group');
  const [physicalMode, setPhysicalMode] = useState<SpecialPhysicalMode>('adapted_health_group');
  const [documentNumber, setDocumentNumber] = useState('');
  const [issuedBy, setIssuedBy] = useState('ИИВ Марказий госпитали ТТК');
  const [validFrom, setValidFrom] = useState(new Date().toISOString().slice(0, 10));
  const [validTo, setValidTo] = useState('2026-12-31');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleTypeChange(nextType: SpecialStatusType) {
    setType(nextType);
    if (nextType === 'health_group') {
      setPhysicalMode('adapted_health_group');
    } else {
      setPhysicalMode('exempt_physical');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!officerId || !documentNumber.trim() || !validFrom || !validTo) {
      setErrorMsg('Ходим, ҳужжат рақами ва амал қилиш саналарини киритинг.');
      return;
    }
    if (validTo < validFrom) {
      setErrorMsg('Тугаш санаси бошланиш санасидан олдин бўлиши мумкин эмас.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateSpecialStatus({
        officerId,
        type,
        physicalMode,
        documentNumber: documentNumber.trim(),
        issuedBy: issuedBy.trim(),
        validFrom,
        validTo,
        notes: notes.trim(),
      });
      setDocumentNumber('');
      setNotes('');
      setShowAddForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Сақлашда хатолик юз берди.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Алоҳида ҳолатлар ва имтиёзлар модули
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            600-сон буйруқда назарда тутилган Соғломлаштириш гуруҳи, вақтинчалик озод қилиш ва тиббий имтиёзлар ҳисоби
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showAddForm ? 'Форма ёпиш' : 'Янги ҳолат расмийлаштириш'}</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2 className="font-display text-base font-bold text-slate-900">
              Имтиёз, озод қилиш ёки Соғломлаштириш гуруҳини қайд этиш
            </h2>
          </div>

          {errorMsg && (
            <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Ходим</label>
              <select
                value={officerId}
                onChange={(e) => setOfficerId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                {officers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.fullName} ({o.serviceId})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Алоҳида ҳолат тури
              </label>
              <select
                value={type}
                onChange={(e) => handleTypeChange(e.target.value as SpecialStatusType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                <option value="health_group">{SPECIAL_STATUS_LABELS.health_group}</option>
                <option value="temporary_exemption">
                  {SPECIAL_STATUS_LABELS.temporary_exemption}
                </option>
                <option value="medical_privilege">
                  {SPECIAL_STATUS_LABELS.medical_privilege}
                </option>
                <option value="service_deferral">{SPECIAL_STATUS_LABELS.service_deferral}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Жисмоний тайёргарликка таъсир тартиби
              </label>
              <select
                value={physicalMode}
                onChange={(e) => setPhysicalMode(e.target.value as SpecialPhysicalMode)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                <option value="adapted_health_group">{MODE_LABELS.adapted_health_group}</option>
                <option value="exempt_physical">{MODE_LABELS.exempt_physical}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Асос ҳужжат (ТТК хулосаси / буйруқ №)
              </label>
              <input
                type="text"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                placeholder="ТТК-208/2026"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Ҳужжатни берган орган / комиссия
              </label>
              <input
                type="text"
                value={issuedBy}
                onChange={(e) => setIssuedBy(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Бошланиш санаси
                </label>
                <input
                  type="date"
                  value={validFrom}
                  onChange={(e) => setValidFrom(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Тугаш санаси
                </label>
                <input
                  type="date"
                  value={validTo}
                  onChange={(e) => setValidTo(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Тиббий ёки хизмат изоҳи
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ТТК хулосасидаги чекловлар ёки имтиёз тартиби..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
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
              {submitting ? 'Сақланмоқда...' : 'Алоҳида ҳолатни сақлаш'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Ходим</th>
                <th className="py-3 px-4">Ҳолат тури ва тартиби</th>
                <th className="py-3 px-4">Асос ҳужжат</th>
                <th className="py-3 px-4">Амал қилиш муддати</th>
                <th className="py-3 px-4">Изоҳ</th>
                <th className="py-3 px-4 text-right">Ҳолати</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {specialStatuses.map((item) => {
                const officer = officers.find((o) => o.id === item.officerId);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {officer ? officer.fullName : item.officerId}
                      </div>
                      {officer && (
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          {officer.rank} · {officer.serviceId}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {SPECIAL_STATUS_LABELS[item.type]}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {MODE_LABELS[item.physicalMode]}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono tabular-nums text-slate-900">
                        {item.documentNumber}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{item.issuedBy}</div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                      {item.validFrom} — {item.validTo}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                      {item.notes || '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleSpecialStatus(item.id, !item.active)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          item.active
                            ? 'text-emerald-800 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                            : 'text-slate-600 bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Power className="w-3 h-3" />
                        <span>{item.active ? 'Фаол' : 'Тўхтатилган'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}

              {specialStatuses.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    Ҳозирча алоҳида ҳолатлар ва имтиёзлар қайд этилмаган.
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
