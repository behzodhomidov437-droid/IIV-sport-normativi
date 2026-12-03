export type Gender = 'male' | 'female';

export type ServiceCategory = 'special' | 'patrol' | 'staff';

export type ExerciseUnit = 'sec' | 'min_sec' | 'reps' | 'points';

export type ThresholdDirection = 'lower_is_better' | 'higher_is_better';

export type SpecialStatusType =
  | 'health_group'
  | 'temporary_exemption'
  | 'medical_privilege'
  | 'service_deferral';

export type SpecialPhysicalMode = 'adapted_health_group' | 'exempt_physical';

export type FinalGradeCode =
  | 'excellent'
  | 'good'
  | 'satisfactory'
  | 'unsatisfactory'
  | 'blocked';

export interface AgeGroupDefinition {
  code: string; // e.g., 'G1'..'G6'
  label: string; // e.g., '1-гуруҳ (25 ёшгача)'
  minAge: number;
  maxAge: number; // 99 for open-ended
}

export interface NormativeThreshold {
  id: string;
  label: string; // e.g., '≤ 12.6 сек' or '≥ 16 марта'
  boundValue: number;
  points: number;
}

export interface PhysicalNormativeRule {
  id: string;
  orderNumber: string; // '600-сон'
  orderDate: string; // '2025-10-10'
  annexNumber: string; // '1-илова', '2-илова', etc.
  ageGroupCode: string;
  gender: Gender;
  serviceCategory: ServiceCategory;
  exerciseName: string;
  unit: ExerciseUnit;
  direction: ThresholdDirection;
  maxPoints: number;
  minRequiredPoints: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  isComplete: boolean;
  thresholds: NormativeThreshold[];
}

export interface FinalControlPolicy {
  theoreticalMax: number; // 50
  physicalMax: number; // 30
  shootingMax: number; // 20
  theoreticalMin: number; // e.g., 28
  physicalMin: number; // e.g., 15
  shootingMin: number; // e.g., 10
  healthGroupPhysicalMin: number; // e.g., 12
  excellentMin: number; // 90
  goodMin: number; // 70
  satisfactoryMin: number; // 55
}

export interface NormativeVersion {
  id: string;
  versionLabel: string; // '1.0', '1.1', etc.
  orderNumber: string; // '600-сон'
  orderDate: string; // '2025-10-10'
  targetSubject: 'active_officer';
  effectiveFrom: string;
  effectiveTo: string | null;
  status: 'active' | 'archived';
  createdAt: string;
  createdBy: string;
  changeNote: string;
  ageGroups: AgeGroupDefinition[];
  physicalNormatives: PhysicalNormativeRule[];
  finalControlPolicy: FinalControlPolicy;
}

export interface OfficerProfile {
  id: string;
  serviceId: string; // Гувоҳнома / хизмат рақами
  fullName: string;
  rank: string;
  department: string;
  birthDate: string; // YYYY-MM-DD
  gender: Gender;
  serviceCategory: ServiceCategory;
  isActiveOfficer: true;
}

export interface SpecialStatusRecord {
  id: string;
  officerId: string;
  type: SpecialStatusType;
  physicalMode: SpecialPhysicalMode;
  documentNumber: string; // ТТК хулосаси ёки буйруқ рақами
  issuedBy: string;
  validFrom: string;
  validTo: string;
  notes: string;
  active: boolean;
}

export interface ExerciseEvaluationItem {
  ruleId: string;
  annexNumber: string;
  exerciseName: string;
  unit: ExerciseUnit;
  rawInput: string;
  numericValue: number | null;
  earnedPoints: number;
  maxPoints: number;
  minRequiredPoints: number;
  matchedThresholdLabel: string;
  passedMin: boolean;
}

export interface CompletenessCheckResult {
  isComplete: boolean;
  reasons: string[];
  matchedRulesCount: number;
  totalConfiguredMaxPoints: number;
  expectedMaxPoints: 30;
}

export interface PhysicalAssessmentRecord {
  id: string;
  officerId: string;
  assessmentDate: string;
  normativeVersionId: string;
  normativeVersionLabel: string;
  orderNumber: string;
  orderDate: string;
  ageAtAssessment: number;
  ageGroupCode: string;
  ageGroupLabel: string;
  gender: Gender;
  serviceCategory: ServiceCategory;
  exempted: boolean;
  specialStatusSnapshot: SpecialStatusRecord | null;
  exercises: ExerciseEvaluationItem[];
  totalScore: number; // Strictly <= 30
  maxPossibleScore: number; // 30 (or 0 if exempted)
  minRequiredScore: number;
  passedMinimum: boolean;
}

export interface ShootingAssessmentRecord {
  id: string;
  officerId: string;
  assessmentDate: string;
  weaponType: string; // 'ПМ (9 мм)' | 'АК-74 (5.45 мм)'
  exerciseCode: string; // '1-машқ' | '2-машқ'
  targetHits: number;
  rawTargetPoints: number;
  score: number; // 0..20
  maxScore: 20;
  minRequiredScore: number;
  passedMinimum: boolean;
  protocolNumber: string;
}

export interface TheoreticalAssessmentRecord {
  id: string;
  officerId: string;
  assessmentDate: string;
  testTicketNumber: string;
  correctAnswers: number;
  totalQuestions: number;
  score: number; // 0..50
  maxScore: 50;
  minRequiredScore: number;
  passedMinimum: boolean;
}

export interface FinalControlAssessment {
  id: string;
  createdAt: string;
  officerId: string;
  officerSnapshot: {
    fullName: string;
    rank: string;
    serviceId: string;
    department: string;
    birthDate: string;
    gender: Gender;
    serviceCategory: ServiceCategory;
  };
  assessmentDate: string;
  normativeVersionId: string;
  normativeVersionLabel: string;
  orderNumber: string;
  orderDate: string;
  policySnapshot: FinalControlPolicy;
  physicalRecord: PhysicalAssessmentRecord;
  shootingRecord?: ShootingAssessmentRecord | null;
  theoreticalRecord?: TheoreticalAssessmentRecord | null;
  totalRawScore: number;
  normalizedFinalScore: number; // 0..100
  gradeCode: FinalGradeCode;
  gradeLabel: string;
  minimumFailures: string[];
  allMinimumsPassed: boolean;
  normativeRulesSnapshot: PhysicalNormativeRule[];
}

export interface AppDatabaseState {
  normativeVersions: NormativeVersion[];
  officers: OfficerProfile[];
  specialStatuses: SpecialStatusRecord[];
  finalAssessments: FinalControlAssessment[];
}
