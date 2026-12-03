import * as XLSX from 'xlsx';
import {
  GENDER_LABELS,
  SERVICE_CATEGORY_LABELS,
  SPECIAL_STATUS_LABELS,
} from '../engine/assessmentEngine';
import type {
  FinalControlAssessment,
  OfficerProfile,
} from '../types/assessment';

export interface SummaryStats {
  totalOfficers: number;
  submittedCount: number;
  pendingCount: number;
  excellentCount: number;
  goodCount: number;
  satisfactoryCount: number;
  unsatisfactoryCount: number;
  exemptedCount: number;
  averagePhysicalScore: number;
  averageFinalPercent: number;
  allSubmitted: boolean;
}

export function getLatestAssessmentByOfficer(
  officers: OfficerProfile[],
  assessments: FinalControlAssessment[]
): Map<string, FinalControlAssessment> {
  const map = new Map<string, FinalControlAssessment>();
  // Sort assessments newest first (by assessmentDate then createdAt)
  const sorted = [...assessments].sort((a, b) => {
    const dateCmp = b.assessmentDate.localeCompare(a.assessmentDate);
    if (dateCmp !== 0) return dateCmp;
    return b.createdAt.localeCompare(a.createdAt);
  });

  const officerIds = new Set(officers.map((o) => o.id));
  for (const item of sorted) {
    if (officerIds.has(item.officerId) && !map.has(item.officerId)) {
      map.set(item.officerId, item);
    }
  }
  return map;
}

export function computeSummaryStats(
  officers: OfficerProfile[],
  assessments: FinalControlAssessment[]
): SummaryStats {
  const latestMap = getLatestAssessmentByOfficer(officers, assessments);
  let excellentCount = 0;
  let goodCount = 0;
  let satisfactoryCount = 0;
  let unsatisfactoryCount = 0;
  let exemptedCount = 0;
  let physicalSum = 0;
  let physicalEvaluatedCount = 0;
  let percentSum = 0;

  for (const officer of officers) {
    const rec = latestMap.get(officer.id);
    if (!rec) continue;

    if (rec.physicalRecord.exempted) {
      exemptedCount += 1;
    } else {
      physicalSum += rec.physicalRecord.totalScore;
      physicalEvaluatedCount += 1;
    }

    percentSum += rec.normalizedFinalScore;

    switch (rec.gradeCode) {
      case 'excellent':
        excellentCount += 1;
        break;
      case 'good':
        goodCount += 1;
        break;
      case 'satisfactory':
        satisfactoryCount += 1;
        break;
      case 'unsatisfactory':
        unsatisfactoryCount += 1;
        break;
    }
  }

  const submittedCount = latestMap.size;
  const totalOfficers = officers.length;

  return {
    totalOfficers,
    submittedCount,
    pendingCount: Math.max(0, totalOfficers - submittedCount),
    excellentCount,
    goodCount,
    satisfactoryCount,
    unsatisfactoryCount,
    exemptedCount,
    averagePhysicalScore:
      physicalEvaluatedCount > 0
        ? Number((physicalSum / physicalEvaluatedCount).toFixed(1))
        : 0,
    averageFinalPercent:
      submittedCount > 0 ? Number((percentSum / submittedCount).toFixed(1)) : 0,
    allSubmitted: totalOfficers > 0 && submittedCount === totalOfficers,
  };
}

function formatExerciseSummary(
  assessment: FinalControlAssessment | undefined,
  index: number
): string {
  if (!assessment) return '—';
  if (assessment.physicalRecord.exempted) {
    return index === 0 ? 'Озод этилган' : '—';
  }
  const ex = assessment.physicalRecord.exercises[index];
  if (!ex) return '—';
  return `${ex.exerciseName}: ${ex.rawInput || '—'} (${ex.earnedPoints}/${ex.maxPoints})`;
}

function autoFitColumns(rows: Record<string, unknown>[]): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length;
    for (const row of rows) {
      const val = row[key];
      const str = val === null || val === undefined ? '' : String(val);
      if (str.length > maxLen) maxLen = str.length;
    }
    return { wch: Math.min(48, Math.max(12, maxLen + 3)) };
  });
}

export function exportSummaryToExcel(params: {
  officers: OfficerProfile[];
  assessments: FinalControlAssessment[];
  versionLabel?: string;
}): string {
  const { officers, assessments, versionLabel } = params;
  const latestMap = getLatestAssessmentByOfficer(officers, assessments);
  const stats = computeSummaryStats(officers, assessments);
  const todayStr = new Date().toISOString().slice(0, 10);

  // Sheet 1: Consolidated Officer Summary (Умумий ведомост)
  const summaryRows = officers.map((officer, idx) => {
    const rec = latestMap.get(officer.id);
    const specialText = rec?.physicalRecord.specialStatusSnapshot
      ? `${SPECIAL_STATUS_LABELS[rec.physicalRecord.specialStatusSnapshot.type]} (${rec.physicalRecord.specialStatusSnapshot.documentNumber})`
      : 'Умумий тартиб';

    return {
      '№': idx + 1,
      'Гувоҳнома №': officer.serviceId,
      'Унвони': officer.rank,
      'Ф.И.О.': officer.fullName,
      'Бўлинма': officer.department,
      'Туғилган сана': officer.birthDate,
      'Жинси': GENDER_LABELS[officer.gender],
      'Хизмат тоифаси': SERVICE_CATEGORY_LABELS[officer.serviceCategory],
      'Ҳолати': rec ? 'Топширган' : 'Топширмаган',
      'Текширув санаси': rec ? rec.assessmentDate : '—',
      'Ёш гуруҳи': rec ? rec.physicalRecord.ageGroupLabel : '—',
      '1-машқ': formatExerciseSummary(rec, 0),
      '2-машқ': formatExerciseSummary(rec, 1),
      '3-машқ': formatExerciseSummary(rec, 2),
      'Жисмоний балл (макс. 30)': rec
        ? rec.physicalRecord.exempted
          ? 'Озод'
          : rec.physicalRecord.totalScore
        : '—',
      'Натижа (%)': rec ? rec.normalizedFinalScore : '—',
      'Якуний баҳо': rec ? rec.gradeLabel : 'Топширмаган',
      'Минимал талаб': rec
        ? rec.allMinimumsPassed
          ? 'Бажарилди'
          : 'Бажарилмади'
        : '—',
      'Алоҳида ҳолат': rec ? specialText : '—',
      'Буйруқ / Версия': rec
        ? `${rec.orderNumber} (v${rec.normativeVersionLabel})`
        : '—',
    };
  });

  // Sheet 2: Aggregate Statistics (Йиғма таҳлил)
  const statsRows = [
    { 'Кўрсаткич': 'Ҳуқуқий асос', 'Қиймат': 'ИИВ вазирининг 2025 йил 10 октябрдаги 600-сон буйруғи' },
    { 'Кўрсаткич': 'Норматив версияси', 'Қиймат': versionLabel ? `v${versionLabel}` : 'Барча версиялар' },
    { 'Кўрсаткич': 'Ведомост санаси', 'Қиймат': todayStr },
    { 'Кўрсаткич': 'Жами рўйхатдаги ходимлар сони', 'Қиймат': stats.totalOfficers },
    { 'Кўрсаткич': 'Норматив топширган ходимлар', 'Қиймат': stats.submittedCount },
    { 'Кўрсаткич': 'Ҳали топширмаган ходимлар', 'Қиймат': stats.pendingCount },
    { 'Кўрсаткич': '«Аъло» (90–100%)', 'Қиймат': stats.excellentCount },
    { 'Кўрсаткич': '«Яхши» (70–89%)', 'Қиймат': stats.goodCount },
    { 'Кўрсаткич': '«Қониқарли» (55–69%)', 'Қиймат': stats.satisfactoryCount },
    { 'Кўрсаткич': '«Қониқарсиз» / минимал талаб бажарилмади', 'Қиймат': stats.unsatisfactoryCount },
    { 'Кўрсаткич': 'Озод этилган ходимлар', 'Қиймат': stats.exemptedCount },
    { 'Кўрсаткич': 'Ўртача жисмоний тайёргарлик балли (30 дан)', 'Қиймат': stats.averagePhysicalScore },
    { 'Кўрсаткич': 'Ўртача умумий натижа (%)', 'Қиймат': stats.averageFinalPercent },
  ];

  // Sheet 3: All Individual Protocols (Барча баённомалар)
  const protocolRows = assessments.map((item, idx) => ({
    '№': idx + 1,
    'Баённома ID': item.id,
    'Текширув санаси': item.assessmentDate,
    'Гувоҳнома №': item.officerSnapshot.serviceId,
    'Унвони': item.officerSnapshot.rank,
    'Ф.И.О.': item.officerSnapshot.fullName,
    'Бўлинма': item.officerSnapshot.department,
    'Ёш гуруҳи': item.physicalRecord.ageGroupLabel,
    'Жисмоний балл': item.physicalRecord.exempted
      ? 'Озод'
      : `${item.physicalRecord.totalScore} / 30`,
    'Натижа (%)': item.normalizedFinalScore,
    'Якуний баҳо': item.gradeLabel,
    'Буйруқ / Версия': `${item.orderNumber} (v${item.normativeVersionLabel})`,
  }));

  const workbook = XLSX.utils.book_new();

  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  summarySheet['!cols'] = autoFitColumns(summaryRows);
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Умумий ведомост');

  const statsSheet = XLSX.utils.json_to_sheet(statsRows);
  statsSheet['!cols'] = autoFitColumns(statsRows);
  XLSX.utils.book_append_sheet(workbook, statsSheet, 'Йиғма таҳлил');

  if (protocolRows.length > 0) {
    const protocolSheet = XLSX.utils.json_to_sheet(protocolRows);
    protocolSheet['!cols'] = autoFitColumns(protocolRows);
    XLSX.utils.book_append_sheet(workbook, protocolSheet, 'Барча баённомалар');
  }

  const fileName = `IIV_600_Umumiy_Natijalar_${todayStr}.xlsx`;
  XLSX.writeFile(workbook, fileName);
  return fileName;
}
