import {
  AgeGroupDefinition,
  CompletenessCheckResult,
  ExerciseEvaluationItem,
  FinalControlPolicy,
  FinalGradeCode,
  Gender,
  NormativeVersion,
  OfficerProfile,
  PhysicalAssessmentRecord,
  PhysicalNormativeRule,
  ServiceCategory,
  ShootingAssessmentRecord,
  SpecialStatusRecord,
  TheoreticalAssessmentRecord,
} from '../types/assessment';

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  special: '1-тоифа · Махсус ва тезкор бўлинмалар',
  patrol: '2-тоифа · ППХ, ЙҲХХ ва профилактика хизматлари',
  staff: '3-тоифа · Бошқарув, штаб ва таъминот хизматлари',
};

export const GENDER_LABELS: Record<Gender, string> = {
  male: 'Эркак ходим',
  female: 'Аёл ходим',
};

export const SPECIAL_STATUS_LABELS: Record<SpecialStatusRecord['type'], string> = {
  health_group: 'Соғломлаштириш гуруҳи (ТТК)',
  temporary_exemption: 'Вақтинчалик озод қилиш',
  medical_privilege: 'Махсус тиббий имтиёз',
  service_deferral: 'Хизмат сафари / кейинга қолдириш',
};

export function calculateAgeOnDate(birthDateStr: string, assessmentDateStr: string): number {
  if (!birthDateStr || !assessmentDateStr) return 0;
  const birth = new Date(`${birthDateStr}T00:00:00`);
  const assess = new Date(`${assessmentDateStr}T00:00:00`);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(assess.getTime())) return 0;

  let age = assess.getFullYear() - birth.getFullYear();
  const monthDiff = assess.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && assess.getDate() < birth.getDate())) {
    age -= 1;
  }
  return Math.max(0, age);
}

export function resolveNormativeVersionForDate(
  versions: NormativeVersion[],
  assessmentDate: string,
  explicitVersionId?: string
): NormativeVersion | null {
  if (explicitVersionId) {
    const found = versions.find((v) => v.id === explicitVersionId);
    if (found) return found;
  }

  // Match version whose effectiveFrom <= assessmentDate and (effectiveTo is null or assessmentDate <= effectiveTo)
  const matching = versions
    .filter((v) => {
      const afterStart = v.effectiveFrom <= assessmentDate;
      const beforeEnd = !v.effectiveTo || assessmentDate <= v.effectiveTo;
      return afterStart && beforeEnd;
    })
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));

  if (matching.length > 0) return matching[0];

  // Fallback to active version only if assessmentDate falls within active bounds
  return versions.find((v) => v.status === 'active') ?? null;
}

export function resolveAgeGroup(
  ageGroups: AgeGroupDefinition[],
  age: number
): AgeGroupDefinition | null {
  return ageGroups.find((g) => age >= g.minAge && age <= g.maxAge) ?? null;
}

export function getActiveSpecialStatus(
  statuses: SpecialStatusRecord[],
  officerId: string,
  assessmentDate: string
): SpecialStatusRecord | null {
  return (
    statuses.find(
      (s) =>
        s.active &&
        s.officerId === officerId &&
        s.validFrom <= assessmentDate &&
        assessmentDate <= s.validTo
    ) ?? null
  );
}

export function parseExerciseRawInput(raw: string, unit: PhysicalNormativeRule['unit']): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;

  if (unit === 'min_sec') {
    if (trimmed.includes(':')) {
      const parts = trimmed.split(':');
      if (parts.length !== 2) return null;
      const mins = Number(parts[0]);
      const secs = Number(parts[1]);
      if (Number.isNaN(mins) || Number.isNaN(secs) || mins < 0 || secs < 0 || secs >= 60) {
        return null;
      }
      return mins * 60 + secs;
    }
    const asNum = Number(trimmed);
    return Number.isNaN(asNum) || asNum < 0 ? null : asNum;
  }

  const num = Number(trimmed);
  return Number.isNaN(num) || num < 0 ? null : num;
}

export function formatSecondsToMinSec(seconds: number): string {
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = Math.round(seconds - mins * 60);
  const secStr = secs < 10 ? `0${secs}` : `${secs}`;
  return `${mins}:${secStr}`;
}

export function validateNormativeCompleteness(
  version: NormativeVersion | null,
  ageGroupCode: string | null,
  gender: Gender,
  serviceCategory: ServiceCategory,
  assessmentDate: string
): { check: CompletenessCheckResult; rules: PhysicalNormativeRule[] } {
  const reasons: string[] = [];

  if (!version) {
    return {
      check: {
        isComplete: false,
        reasons: ['Танланган сана учун фаол норматив версияси топилмади.'],
        matchedRulesCount: 0,
        totalConfiguredMaxPoints: 0,
        expectedMaxPoints: 30,
      },
      rules: [],
    };
  }

  if (version.orderNumber !== '600-сон' || version.orderDate !== '2025-10-10') {
    reasons.push('Ҳуқуқий асос 2025 йил 10 октябрдаги 600-сон буйруқ талабига мос эмас.');
  }

  if (assessmentDate < version.effectiveFrom || (version.effectiveTo && assessmentDate > version.effectiveTo)) {
    reasons.push(
      `Текширув санаси (${assessmentDate}) ушбу норматив версиясининг амал қилиш муддатига (${version.effectiveFrom}${version.effectiveTo ? ` — ${version.effectiveTo}` : ' дан'}) кирмайди.`
    );
  }

  if (!ageGroupCode) {
    reasons.push('Ходимнинг текширув санасидаги ёши бўйича ёш гуруҳи аниқланмади.');
    return {
      check: {
        isComplete: false,
        reasons,
        matchedRulesCount: 0,
        totalConfiguredMaxPoints: 0,
        expectedMaxPoints: 30,
      },
      rules: [],
    };
  }

  const rules = version.physicalNormatives.filter(
    (r) =>
      r.ageGroupCode === ageGroupCode &&
      r.gender === gender &&
      r.serviceCategory === serviceCategory
  );

  if (rules.length === 0) {
    reasons.push(
      `${ageGroupCode} ёш гуруҳи, ${GENDER_LABELS[gender]} ва ${SERVICE_CATEGORY_LABELS[serviceCategory]} учун машқ нормативлари киритилмаган.`
    );
  }

  let totalMaxPoints = 0;
  for (const rule of rules) {
    totalMaxPoints += rule.maxPoints;
    if (!rule.isComplete) {
      reasons.push(`«${rule.exerciseName}» нормативи тўлиқ тасдиқланмаган / тугалланмаган.`);
    }
    if (!rule.orderNumber || !rule.orderDate || !rule.annexNumber || !rule.effectiveFrom) {
      reasons.push(`«${rule.exerciseName}» машқида буйруқ реквизитлари (илова ёки муддат) тўлиқ эмас.`);
    }
    if (!rule.thresholds || rule.thresholds.length === 0) {
      reasons.push(`«${rule.exerciseName}» машқи учун баҳолаш чегаралари киритилмаган.`);
    }
  }

  if (rules.length > 0 && totalMaxPoints !== 30) {
    reasons.push(
      `Жисмоний тайёргарлик машқларининг максимал баллари йиғиндиси 30 балл бўлиши шарт (ҳозирда: ${totalMaxPoints} балл).`
    );
  }

  return {
    check: {
      isComplete: reasons.length === 0,
      reasons,
      matchedRulesCount: rules.length,
      totalConfiguredMaxPoints: totalMaxPoints,
      expectedMaxPoints: 30,
    },
    rules,
  };
}

export function evaluateExerciseScore(
  rule: PhysicalNormativeRule,
  rawInput: string,
  isHealthGroup = false
): ExerciseEvaluationItem {
  const numericValue = parseExerciseRawInput(rawInput, rule.unit);
  if (numericValue === null || rule.thresholds.length === 0) {
    return {
      ruleId: rule.id,
      annexNumber: rule.annexNumber,
      exerciseName: rule.exerciseName,
      unit: rule.unit,
      rawInput,
      numericValue: null,
      earnedPoints: 0,
      maxPoints: rule.maxPoints,
      minRequiredPoints: rule.minRequiredPoints,
      matchedThresholdLabel: 'Натижа киритилмаган',
      passedMin: false,
    };
  }

  // Sort thresholds from highest points to lowest points
  const sorted = [...rule.thresholds].sort((a, b) => b.points - a.points);
  let matched = null as (typeof sorted)[number] | null;

  for (const tier of sorted) {
    if (rule.direction === 'lower_is_better') {
      if (numericValue <= tier.boundValue) {
        matched = tier;
        break;
      }
    } else {
      if (numericValue >= tier.boundValue) {
        matched = tier;
        break;
      }
    }
  }

  let earnedPoints = matched ? Math.min(rule.maxPoints, matched.points) : 0;
  // For Соғломлаштириш гуруҳи, order permits adapted minimum threshold (lowered by 1 point per exercise, min 3)
  const effectiveMin = isHealthGroup ? Math.max(3, rule.minRequiredPoints - 1) : rule.minRequiredPoints;

  return {
    ruleId: rule.id,
    annexNumber: rule.annexNumber,
    exerciseName: rule.exerciseName,
    unit: rule.unit,
    rawInput,
    numericValue,
    earnedPoints,
    maxPoints: rule.maxPoints,
    minRequiredPoints: effectiveMin,
    matchedThresholdLabel: matched ? matched.label : 'Меъёр чегарасидан паст (0 балл)',
    passedMin: earnedPoints >= effectiveMin,
  };
}

export function evaluatePhysicalAssessment(params: {
  officer: OfficerProfile;
  assessmentDate: string;
  version: NormativeVersion | null;
  rawInputs: Record<string, string>;
  specialStatus: SpecialStatusRecord | null;
}): {
  completeness: CompletenessCheckResult;
  rules: PhysicalNormativeRule[];
  record: PhysicalAssessmentRecord | null;
} {
  const { officer, assessmentDate, version, rawInputs, specialStatus } = params;
  const age = calculateAgeOnDate(officer.birthDate, assessmentDate);
  const ageGroup = version ? resolveAgeGroup(version.ageGroups, age) : null;

  const { check, rules } = validateNormativeCompleteness(
    version,
    ageGroup?.code ?? null,
    officer.gender,
    officer.serviceCategory,
    assessmentDate
  );

  // If full physical exemption applies, allow record creation with exempted flag
  if (specialStatus && specialStatus.physicalMode === 'exempt_physical' && version && ageGroup) {
    return {
      completeness: {
        isComplete: true,
        reasons: [],
        matchedRulesCount: rules.length,
        totalConfiguredMaxPoints: 30,
        expectedMaxPoints: 30,
      },
      rules,
      record: {
        id: `phys_${Date.now()}`,
        officerId: officer.id,
        assessmentDate,
        normativeVersionId: version.id,
        normativeVersionLabel: version.versionLabel,
        orderNumber: version.orderNumber,
        orderDate: version.orderDate,
        ageAtAssessment: age,
        ageGroupCode: ageGroup.code,
        ageGroupLabel: ageGroup.label,
        gender: officer.gender,
        serviceCategory: officer.serviceCategory,
        exempted: true,
        specialStatusSnapshot: specialStatus,
        exercises: [],
        totalScore: 0,
        maxPossibleScore: 0,
        minRequiredScore: 0,
        passedMinimum: true,
      },
    };
  }

  // Strictly block automatic calculation if normatives are incomplete!
  if (!check.isComplete || !version || !ageGroup) {
    return {
      completeness: check,
      rules,
      record: null,
    };
  }

  const isHealthGroup = specialStatus?.physicalMode === 'adapted_health_group';
  const evaluations = rules.map((rule) =>
    evaluateExerciseScore(rule, rawInputs[rule.id] ?? '', isHealthGroup)
  );

  const rawSum = evaluations.reduce((acc, item) => acc + item.earnedPoints, 0);
  // Strict cap at 30 points per Order 600
  const totalScore = Math.min(30, rawSum);
  const minRequiredScore = isHealthGroup
    ? version.finalControlPolicy.healthGroupPhysicalMin
    : version.finalControlPolicy.physicalMin;
  const allExercisesPassed = evaluations.every((e) => e.passedMin);

  return {
    completeness: check,
    rules,
    record: {
      id: `phys_${Date.now()}`,
      officerId: officer.id,
      assessmentDate,
      normativeVersionId: version.id,
      normativeVersionLabel: version.versionLabel,
      orderNumber: version.orderNumber,
      orderDate: version.orderDate,
      ageAtAssessment: age,
      ageGroupCode: ageGroup.code,
      ageGroupLabel: ageGroup.label,
      gender: officer.gender,
      serviceCategory: officer.serviceCategory,
      exempted: false,
      specialStatusSnapshot: specialStatus,
      exercises: evaluations,
      totalScore,
      maxPossibleScore: 30,
      minRequiredScore,
      passedMinimum: totalScore >= minRequiredScore && allExercisesPassed,
    },
  };
}

export function evaluateFinalControl(params: {
  policy: FinalControlPolicy;
  physicalRecord: PhysicalAssessmentRecord | null;
  shootingRecord?: ShootingAssessmentRecord | null;
  theoreticalRecord?: TheoreticalAssessmentRecord | null;
}): {
  totalRawScore: number;
  normalizedFinalScore: number;
  gradeCode: FinalGradeCode;
  gradeLabel: string;
  minimumFailures: string[];
  allMinimumsPassed: boolean;
} {
  const { policy, physicalRecord, shootingRecord, theoreticalRecord } = params;

  if (!physicalRecord) {
    return {
      totalRawScore: 0,
      normalizedFinalScore: 0,
      gradeCode: 'blocked',
      gradeLabel: 'Блокланган (нормативлар тўлиқ эмас)',
      minimumFailures: ['Жисмоний тайёргарлик нормативлари тўлиқ киритилмаган.'],
      allMinimumsPassed: false,
    };
  }

  const minimumFailures: string[] = [];

  if (theoreticalRecord && !theoreticalRecord.passedMinimum) {
    minimumFailures.push(
      `Назарий тайёргарлик: ${theoreticalRecord.score} балл (минимал талаб — ${policy.theoreticalMin} балл)`
    );
  }

  if (!physicalRecord.exempted) {
    if (physicalRecord.totalScore < physicalRecord.minRequiredScore) {
      minimumFailures.push(
        `Жисмоний тайёргарлик: ${physicalRecord.totalScore} балл (минимал талаб — ${physicalRecord.minRequiredScore} балл)`
      );
    }
    const failedExercises = physicalRecord.exercises.filter((ex) => !ex.passedMin);
    if (failedExercises.length > 0) {
      minimumFailures.push(
        `Алоҳида машқ минимал талаби бажарилмади: ${failedExercises.map((f) => f.exerciseName).join(', ')}`
      );
    }
  }

  if (shootingRecord && !shootingRecord.passedMinimum) {
    minimumFailures.push(
      `Ўқ отиш тайёргарлиги: ${shootingRecord.score} балл (минимал талаб — ${policy.shootingMin} балл)`
    );
  }

  const theoScore = theoreticalRecord ? theoreticalRecord.score : 0;
  const shootScore = shootingRecord ? shootingRecord.score : 0;
  const physScore = physicalRecord.exempted ? 0 : physicalRecord.totalScore;

  const totalRawScore = theoScore + physScore + shootScore;

  let maxAvailable = 0;
  if (theoreticalRecord) maxAvailable += policy.theoreticalMax;
  if (!physicalRecord.exempted) maxAvailable += policy.physicalMax;
  if (shootingRecord) maxAvailable += policy.shootingMax;

  const isPhysicalOnlyExempted = physicalRecord.exempted && !theoreticalRecord && !shootingRecord;
  const normalizedFinalScore = isPhysicalOnlyExempted
    ? 100
    : maxAvailable > 0
    ? Math.min(100, Math.round((totalRawScore / maxAvailable) * 100))
    : 0;

  const allMinimumsPassed = minimumFailures.length === 0;

  let gradeCode: FinalGradeCode;
  let gradeLabel: string;

  if (isPhysicalOnlyExempted) {
    gradeCode = 'good';
    gradeLabel = 'Озод этилган (асос ҳужжат)';
  } else if (!allMinimumsPassed) {
    gradeCode = 'unsatisfactory';
    gradeLabel = 'Қониқарсиз (минимал талаб бажарилмади)';
  } else if (normalizedFinalScore >= policy.excellentMin) {
    gradeCode = 'excellent';
    gradeLabel = 'Аъло';
  } else if (normalizedFinalScore >= policy.goodMin) {
    gradeCode = 'good';
    gradeLabel = 'Яхши';
  } else if (normalizedFinalScore >= policy.satisfactoryMin) {
    gradeCode = 'satisfactory';
    gradeLabel = 'Қониқарли';
  } else {
    gradeCode = 'unsatisfactory';
    gradeLabel = 'Қониқарсиз';
  }

  return {
    totalRawScore,
    normalizedFinalScore,
    gradeCode,
    gradeLabel,
    minimumFailures,
    allMinimumsPassed,
  };
}
