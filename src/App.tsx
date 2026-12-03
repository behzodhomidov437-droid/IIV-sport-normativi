/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AssessmentsArchivePanel } from './components/AssessmentsArchivePanel';
import { FinalControlPanel } from './components/FinalControlPanel';
import { NormativesAdminPanel } from './components/NormativesAdminPanel';
import { OfficersRegistryPanel } from './components/OfficersRegistryPanel';
import { Sidebar, WorkspaceTab } from './components/Sidebar';
import { SpecialStatusesPanel } from './components/SpecialStatusesPanel';
import { TopBar } from './components/TopBar';
import { validateNormativeCompleteness } from './engine/assessmentEngine';
import type {
  AppDatabaseState,
  FinalControlAssessment,
  FinalControlPolicy,
  Gender,
  NormativeVersion,
  OfficerProfile,
  PhysicalNormativeRule,
  ServiceCategory,
  SpecialStatusRecord,
} from './types/assessment';

export default function App() {
  const [db, setDb] = useState<AppDatabaseState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('final_control');
  const [selectedOfficerId, setSelectedOfficerId] = useState<string>('off_01');
  const [normativeJumpFilter, setNormativeJumpFilter] = useState<{
    ageGroupCode: string;
    gender: Gender;
    serviceCategory: ServiceCategory;
  } | null>(null);

  const [triggerNewVersionMode, setTriggerNewVersionMode] = useState(0);
  const [showAddOfficerForm, setShowAddOfficerForm] = useState(false);
  const [showAddSpecialForm, setShowAddSpecialForm] = useState(false);

  const fetchState = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/state');
      if (!res.ok) {
        throw new Error(`Сервер хатоси (${res.status})`);
      }
      const data = (await res.json()) as AppDatabaseState;
      setDb(data);
      if (data.officers.length > 0) {
        setSelectedOfficerId((prev) =>
          data.officers.some((o) => o.id === prev) ? prev : data.officers[0].id
        );
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Маълумотларни юклашда хатолик.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  const activeVersion = useMemo(() => {
    if (!db) return null;
    return db.normativeVersions.find((v) => v.status === 'active') ?? db.normativeVersions[0] ?? null;
  }, [db]);

  const incompleteCount = useMemo(() => {
    if (!activeVersion) return 0;
    let count = 0;
    for (const ag of activeVersion.ageGroups) {
      for (const g of ['male', 'female'] as Gender[]) {
        for (const cat of ['special', 'patrol', 'staff'] as ServiceCategory[]) {
          const { check } = validateNormativeCompleteness(
            activeVersion,
            ag.code,
            g,
            cat,
            activeVersion.effectiveFrom
          );
          if (!check.isComplete) count += 1;
        }
      }
    }
    return count;
  }, [activeVersion]);

  async function handlePublishNewVersion(payload: {
    versionLabel: string;
    orderNumber: string;
    orderDate: string;
    effectiveFrom: string;
    createdBy: string;
    changeNote: string;
    ageGroups: NormativeVersion['ageGroups'];
    physicalNormatives: PhysicalNormativeRule[];
    finalControlPolicy: FinalControlPolicy;
  }) {
    const res = await fetch('/api/normative-versions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Янги норматив версиясини сақлаб бўлмади.');
    }
    setDb(data.state);
  }

  async function handleCreateOfficer(payload: Omit<OfficerProfile, 'id' | 'isActiveOfficer'>) {
    const res = await fetch('/api/officers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Ходимни сақлашда хатолик.');
    }
    setDb(data.state);
    if (data.officer?.id) {
      setSelectedOfficerId(data.officer.id);
    }
  }

  async function handleCreateSpecialStatus(
    payload: Omit<SpecialStatusRecord, 'id' | 'active'>
  ) {
    const res = await fetch('/api/special-statuses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Алоҳида ҳолатни сақлашда хатолик.');
    }
    setDb(data.state);
  }

  async function handleToggleSpecialStatus(id: string, active: boolean) {
    const res = await fetch(`/api/special-statuses/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Ҳолатни янгилашда хатолик.');
    }
    setDb(data.state);
  }

  async function handleSaveAssessment(assessment: FinalControlAssessment) {
    const res = await fetch('/api/assessments/final', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(assessment),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Якуний назоратни сақлаб бўлмади.');
    }
    setDb(data.state);
  }

  function handlePrimaryTopAction() {
    switch (activeTab) {
      case 'final_control':
        setActiveTab('final_control');
        break;
      case 'normatives':
        setTriggerNewVersionMode((n) => n + 1);
        break;
      case 'officers':
        setShowAddOfficerForm(true);
        break;
      case 'special_statuses':
        setShowAddSpecialForm(true);
        break;
      case 'archive':
        setActiveTab('final_control');
        break;
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6 w-full max-w-md space-y-3">
          <div className="h-4 w-48 bg-slate-200 rounded animate-pulse" />
          <div className="h-3 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-3 w-3/4 bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError || !db || !activeVersion) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-red-200 rounded-lg p-6 max-w-md w-full space-y-3">
          <div className="font-display text-base font-bold text-red-900">
            Тизим маълумотларини юклашда хатолик
          </div>
          <p className="text-sm text-red-800">{loadError || 'Маълумотлар базаси топилмади.'}</p>
          <button
            type="button"
            onClick={() => void fetchState()}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
          >
            Қайта уриниш
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        incompleteCount={incompleteCount}
        activeVersionLabel={activeVersion.versionLabel}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar activeTab={activeTab} onPrimaryAction={handlePrimaryTopAction} />

        <main className="flex-1 p-5 lg:p-8 max-w-[1320px] w-full mx-auto">
          {activeTab === 'final_control' && (
            <FinalControlPanel
              officers={db.officers}
              assessments={db.finalAssessments}
              normativeVersions={db.normativeVersions}
              specialStatuses={db.specialStatuses}
              selectedOfficerId={selectedOfficerId}
              onSelectOfficerId={setSelectedOfficerId}
              onSaveAssessment={handleSaveAssessment}
              onJumpToIncompleteNormative={(filter) => {
                setNormativeJumpFilter(filter);
                setActiveTab('normatives');
              }}
            />
          )}

          {activeTab === 'normatives' && (
            <NormativesAdminPanel
              versions={db.normativeVersions}
              initialFilter={normativeJumpFilter}
              onPublishNewVersion={handlePublishNewVersion}
              triggerNewVersionMode={triggerNewVersionMode}
            />
          )}

          {activeTab === 'officers' && (
            <OfficersRegistryPanel
              officers={db.officers}
              activeVersion={activeVersion}
              specialStatuses={db.specialStatuses}
              onCreateOfficer={handleCreateOfficer}
              onStartAssessmentForOfficer={(officerId) => {
                setSelectedOfficerId(officerId);
                setActiveTab('final_control');
              }}
              showAddForm={showAddOfficerForm}
              setShowAddForm={setShowAddOfficerForm}
            />
          )}

          {activeTab === 'special_statuses' && (
            <SpecialStatusesPanel
              officers={db.officers}
              specialStatuses={db.specialStatuses}
              onCreateSpecialStatus={handleCreateSpecialStatus}
              onToggleSpecialStatus={handleToggleSpecialStatus}
              showAddForm={showAddSpecialForm}
              setShowAddForm={setShowAddSpecialForm}
            />
          )}

          {activeTab === 'archive' && (
            <AssessmentsArchivePanel
              officers={db.officers}
              assessments={db.finalAssessments}
              normativeVersions={db.normativeVersions}
            />
          )}
        </main>
      </div>
    </div>
  );
}
