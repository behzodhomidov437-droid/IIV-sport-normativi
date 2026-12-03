import {
  AgeGroupDefinition,
  AppDatabaseState,
  FinalControlPolicy,
  Gender,
  NormativeThreshold,
  NormativeVersion,
  PhysicalNormativeRule,
  ServiceCategory,
} from '../types/assessment';

export const ORDER_600_AGE_GROUPS: AgeGroupDefinition[] = [
  { code: 'G1', label: '1-гуруҳ (25 ёшгача)', minAge: 18, maxAge: 25 },
  { code: 'G2', label: '2-гуруҳ (26–30 ёш)', minAge: 26, maxAge: 30 },
  { code: 'G3', label: '3-гуруҳ (31–35 ёш)', minAge: 31, maxAge: 35 },
  { code: 'G4', label: '4-гуруҳ (36–40 ёш)', minAge: 36, maxAge: 40 },
  { code: 'G5', label: '5-гуруҳ (41–45 ёш)', minAge: 41, maxAge: 45 },
  { code: 'G6', label: '6-гуруҳ (46 ёш ва ундан катта)', minAge: 46, maxAge: 70 },
];

export const DEFAULT_FINAL_POLICY: FinalControlPolicy = {
  theoreticalMax: 50,
  physicalMax: 30,
  shootingMax: 20,
  theoreticalMin: 28,
  physicalMin: 15,
  shootingMin: 10,
  healthGroupPhysicalMin: 12,
  excellentMin: 90,
  goodMin: 70,
  satisfactoryMin: 55,
};

function makeLowerThresholds(bounds: [number, number, number, number, number], unitLabel: string): NormativeThreshold[] {
  const pts = [10, 9, 8, 7, 5];
  return bounds.map((b, idx) => ({
    id: `t_${idx}_${b}`,
    label: `≤ ${b} ${unitLabel}`,
    boundValue: b,
    points: pts[idx],
  }));
}

function makeMinSecThresholds(secBounds: [number, number, number, number, number]): NormativeThreshold[] {
  const pts = [10, 9, 8, 7, 5];
  return secBounds.map((s, idx) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    const formatted = `${mins}:${secs < 10 ? `0${secs}` : secs}`;
    return {
      id: `t_${idx}_${s}`,
      label: `≤ ${formatted}`,
      boundValue: s,
      points: pts[idx],
    };
  });
}

function makeHigherThresholds(bounds: [number, number, number, number, number], unitLabel: string): NormativeThreshold[] {
  const pts = [10, 9, 8, 7, 5];
  return bounds.map((b, idx) => ({
    id: `t_${idx}_${b}`,
    label: `≥ ${b} ${unitLabel}`,
    boundValue: b,
    points: pts[idx],
  }));
}

function buildBaselineRules(
  versionTag: string,
  effectiveFrom: string,
  effectiveTo: string | null,
  leaveG6SpecialFemaleIncomplete: boolean
): PhysicalNormativeRule[] {
  const rules: PhysicalNormativeRule[] = [];
  const ageOffsets: Record<string, number> = {
    G1: 0,
    G2: 1,
    G3: 2,
    G4: 3,
    G5: 4,
    G6: 5,
  };
  const categories: ServiceCategory[] = ['special', 'patrol', 'staff'];
  const genders: Gender[] = ['male', 'female'];

  const annexByCategory: Record<ServiceCategory, string> = {
    special: '1-илова',
    patrol: '2-илова',
    staff: '3-илова',
  };

  for (const ageGroup of ORDER_600_AGE_GROUPS) {
    const off = ageOffsets[ageGroup.code] ?? 0;
    for (const gender of genders) {
      for (const cat of categories) {
        const catDelta = cat === 'special' ? 0 : cat === 'patrol' ? 1 : 2;
        const annexNumber = annexByCategory[cat];

        // 1. Тезлик машқи (100 м югуриш)
        const base100m = gender === 'male' ? 12.8 : 14.4;
        const shift100m = (off * 0.35) + (catDelta * 0.25);
        rules.push({
          id: `${versionTag}_${ageGroup.code}_${gender}_${cat}_sprint100`,
          orderNumber: '600-сон',
          orderDate: '2025-10-10',
          annexNumber,
          ageGroupCode: ageGroup.code,
          gender,
          serviceCategory: cat,
          exerciseName: '100 метрга югуриш',
          unit: 'sec',
          direction: 'lower_is_better',
          maxPoints: 10,
          minRequiredPoints: 5,
          effectiveFrom,
          effectiveTo,
          isComplete: true,
          thresholds: makeLowerThresholds(
            [
              Number((base100m + shift100m).toFixed(1)),
              Number((base100m + shift100m + 0.4).toFixed(1)),
              Number((base100m + shift100m + 0.8).toFixed(1)),
              Number((base100m + shift100m + 1.3).toFixed(1)),
              Number((base100m + shift100m + 1.9).toFixed(1)),
            ],
            'сек'
          ),
        });

        // 2. Куч машқи (Эркаклар: Турникда тортилиш; Аёллар: Қўлларни букиб ёзиш)
        if (gender === 'male') {
          const basePullup = Math.max(7, 15 - off - catDelta);
          rules.push({
            id: `${versionTag}_${ageGroup.code}_${gender}_${cat}_pullups`,
            orderNumber: '600-сон',
            orderDate: '2025-10-10',
            annexNumber,
            ageGroupCode: ageGroup.code,
            gender,
            serviceCategory: cat,
            exerciseName: 'Турникда тортилиш',
            unit: 'reps',
            direction: 'higher_is_better',
            maxPoints: 10,
            minRequiredPoints: 5,
            effectiveFrom,
            effectiveTo,
            isComplete: true,
            thresholds: makeHigherThresholds(
              [
                basePullup,
                Math.max(4, basePullup - 2),
                Math.max(3, basePullup - 4),
                Math.max(2, basePullup - 5),
                Math.max(1, basePullup - 7),
              ],
              'марта'
            ),
          });
        } else {
          const basePushup = Math.max(10, 24 - off * 2 - catDelta * 2);
          rules.push({
            id: `${versionTag}_${ageGroup.code}_${gender}_${cat}_pushups`,
            orderNumber: '600-сон',
            orderDate: '2025-10-10',
            annexNumber,
            ageGroupCode: ageGroup.code,
            gender,
            serviceCategory: cat,
            exerciseName: 'Қўлларни букиб-ёзиш (отжимание)',
            unit: 'reps',
            direction: 'higher_is_better',
            maxPoints: 10,
            minRequiredPoints: 5,
            effectiveFrom,
            effectiveTo,
            isComplete: true,
            thresholds: makeHigherThresholds(
              [
                basePushup,
                Math.max(8, basePushup - 3),
                Math.max(6, basePushup - 6),
                Math.max(5, basePushup - 8),
                Math.max(4, basePushup - 10),
              ],
              'марта'
            ),
          });
        }

        // 3. Чидамлилик ёки махсус жанговар машқ (3000м эркаклар 1-2 тоифа / 1000м аёллар ва 3-тоифа)
        // Intentionally demonstrate completeness gate on G6 + female + special if flag is true
        const isIncompleteDemoSlot =
          leaveG6SpecialFemaleIncomplete &&
          ageGroup.code === 'G6' &&
          gender === 'female' &&
          cat === 'special';

        if (!isIncompleteDemoSlot) {
          const isLong3000 = gender === 'male' && (cat === 'special' || cat === 'patrol') && off <= 3;
          const baseSec = isLong3000
            ? 705 + off * 22 + catDelta * 18 // ~11:45
            : (gender === 'male' ? 210 : 245) + off * 10 + catDelta * 8; // 1000m ~3:30 / 4:05

          rules.push({
            id: `${versionTag}_${ageGroup.code}_${gender}_${cat}_endurance`,
            orderNumber: '600-сон',
            orderDate: '2025-10-10',
            annexNumber,
            ageGroupCode: ageGroup.code,
            gender,
            serviceCategory: cat,
            exerciseName: isLong3000 ? '3000 метрга югуриш' : '1000 метрга югуриш',
            unit: 'min_sec',
            direction: 'lower_is_better',
            maxPoints: 10,
            minRequiredPoints: 5,
            effectiveFrom,
            effectiveTo,
            isComplete: true,
            thresholds: makeMinSecThresholds([
              baseSec,
              baseSec + 15,
              baseSec + 30,
              baseSec + 45,
              baseSec + 65,
            ]),
          });
        }
      }
    }
  }

  return rules;
}

export function createSeedDatabaseState(): AppDatabaseState {
  // Archived historical version v1.0 (10.10.2025 — 31.12.2025)
  const v10: NormativeVersion = {
    id: 'ver_600_1_0',
    versionLabel: '1.0',
    orderNumber: '600-сон',
    orderDate: '2025-10-10',
    targetSubject: 'active_officer',
    effectiveFrom: '2025-10-10',
    effectiveTo: '2025-12-31',
    status: 'archived',
    createdAt: '2025-10-10T09:00:00Z',
    createdBy: 'ИИВ Касбий тайёргарлик бошқармаси',
    changeNote: '600-сон буйруқ кучга кириши билан тасдиқланган дастлабки иловалар жадвали.',
    ageGroups: ORDER_600_AGE_GROUPS,
    physicalNormatives: buildBaselineRules('v10', '2025-10-10', '2025-12-31', false),
    finalControlPolicy: { ...DEFAULT_FINAL_POLICY },
  };

  // Current active version v1.1 (01.01.2026 дан амалда)
  const v11: NormativeVersion = {
    id: 'ver_600_1_1',
    versionLabel: '1.1',
    orderNumber: '600-сон',
    orderDate: '2025-10-10',
    targetSubject: 'active_officer',
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    status: 'active',
    createdAt: '2026-01-01T08:30:00Z',
    createdBy: 'ИИВ Касбий тайёргарлик бошқармаси',
    changeNote:
      'Илова чегаралари аниқлаштирилди; 6-гуруҳ аёл ходимлар (махсус бўлинма) 3-машқи қўшимча тасдиқлашда.',
    ageGroups: ORDER_600_AGE_GROUPS,
    physicalNormatives: buildBaselineRules('v11', '2026-01-01', null, true),
    finalControlPolicy: { ...DEFAULT_FINAL_POLICY },
  };

  return {
    normativeVersions: [v11, v10],
    officers: [
      {
        id: 'off_01',
        serviceId: 'ИИВ-04821',
        fullName: 'Каримов Сардор Бахтиёрович',
        rank: 'Капитан',
        department: 'Тезкор-қидирув хизмати',
        birthDate: '1994-05-14',
        gender: 'male',
        serviceCategory: 'special',
        isActiveOfficer: true,
      },
      {
        id: 'off_02',
        serviceId: 'ИИВ-07194',
        fullName: 'Раҳимова Нилуфар Анваровна',
        rank: 'Катта лейтенант',
        department: 'Ҳуқуқбузарликлар профилактикаси бошқармаси',
        birthDate: '1996-09-22',
        gender: 'female',
        serviceCategory: 'patrol',
        isActiveOfficer: true,
      },
      {
        id: 'off_03',
        serviceId: 'ИИВ-02310',
        fullName: 'Тошматов Отабек Шуҳратович',
        rank: 'Подполковник',
        department: 'Ташкилий-штаб бошқармаси',
        birthDate: '1982-02-08',
        gender: 'male',
        serviceCategory: 'staff',
        isActiveOfficer: true,
      },
      {
        id: 'off_04',
        serviceId: 'ИИВ-05503',
        fullName: 'Мирзаева Дилноза Рустамовна',
        rank: 'Майор',
        department: 'Махсус таъминот бўлинмаси',
        birthDate: '1978-04-19',
        gender: 'female',
        serviceCategory: 'special',
        isActiveOfficer: true,
      },
      {
        id: 'off_05',
        serviceId: 'ИИВ-09112',
        fullName: 'Умаров Жаҳонгир Алишерович',
        rank: 'Лейтенант',
        department: 'Патруль-пост хизмати батальони',
        birthDate: '2001-11-03',
        gender: 'male',
        serviceCategory: 'patrol',
        isActiveOfficer: true,
      },
    ],
    specialStatuses: [
      {
        id: 'spec_01',
        officerId: 'off_03',
        type: 'health_group',
        physicalMode: 'adapted_health_group',
        documentNumber: 'ТТК-142/2026',
        issuedBy: 'ИИВ Марказий госпитали ТТК',
        validFrom: '2026-01-15',
        validTo: '2026-12-31',
        notes: 'Юрак-қон томир тизими юкламаларини чеклаш; Соғломлаштириш гуруҳи меъёри қўлланилсин.',
        active: true,
      },
    ],
    finalAssessments: [
      {
        id: 'fa_hist_2025',
        createdAt: '2025-11-18T11:20:00Z',
        officerId: 'off_01',
        officerSnapshot: {
          fullName: 'Каримов Сардор Бахтиёрович',
          rank: 'Капитан',
          serviceId: 'ИИВ-04821',
          department: 'Тезкор-қидирув хизмати',
          birthDate: '1994-05-14',
          gender: 'male',
          serviceCategory: 'special',
        },
        assessmentDate: '2025-11-18',
        normativeVersionId: 'ver_600_1_0',
        normativeVersionLabel: '1.0',
        orderNumber: '600-сон',
        orderDate: '2025-10-10',
        policySnapshot: { ...DEFAULT_FINAL_POLICY },
        physicalRecord: {
          id: 'phys_hist_2025',
          officerId: 'off_01',
          assessmentDate: '2025-11-18',
          normativeVersionId: 'ver_600_1_0',
          normativeVersionLabel: '1.0',
          orderNumber: '600-сон',
          orderDate: '2025-10-10',
          ageAtAssessment: 31,
          ageGroupCode: 'G3',
          ageGroupLabel: '3-гуруҳ (31–35 ёш)',
          gender: 'male',
          serviceCategory: 'special',
          exempted: false,
          specialStatusSnapshot: null,
          exercises: [
            {
              ruleId: 'v10_G3_male_special_sprint100',
              annexNumber: '1-илова',
              exerciseName: '100 метрга югуриш',
              unit: 'sec',
              rawInput: '13.4',
              numericValue: 13.4,
              earnedPoints: 10,
              maxPoints: 10,
              minRequiredPoints: 5,
              matchedThresholdLabel: '≤ 13.5 сек',
              passedMin: true,
            },
            {
              ruleId: 'v10_G3_male_special_pullups',
              annexNumber: '1-илова',
              exerciseName: 'Турникда тортилиш',
              unit: 'reps',
              rawInput: '13',
              numericValue: 13,
              earnedPoints: 10,
              maxPoints: 10,
              minRequiredPoints: 5,
              matchedThresholdLabel: '≥ 13 марта',
              passedMin: true,
            },
            {
              ruleId: 'v10_G3_male_special_endurance',
              annexNumber: '1-илова',
              exerciseName: '3000 метрга югуриш',
              unit: 'min_sec',
              rawInput: '12:38',
              numericValue: 758,
              earnedPoints: 9,
              maxPoints: 10,
              minRequiredPoints: 5,
              matchedThresholdLabel: '≤ 12:44',
              passedMin: true,
            },
          ],
          totalScore: 29,
          maxPossibleScore: 30,
          minRequiredScore: 15,
          passedMinimum: true,
        },
        shootingRecord: {
          id: 'shoot_hist_2025',
          officerId: 'off_01',
          assessmentDate: '2025-11-18',
          weaponType: 'ПМ (9 мм)',
          exerciseCode: '1-машқ',
          targetHits: 3,
          rawTargetPoints: 27,
          score: 18,
          maxScore: 20,
          minRequiredScore: 10,
          passedMinimum: true,
          protocolNumber: 'ЎО-2025/11-41',
        },
        theoreticalRecord: {
          id: 'theo_hist_2025',
          officerId: 'off_01',
          assessmentDate: '2025-11-18',
          testTicketNumber: 'Т-600/884',
          correctAnswers: 23,
          totalQuestions: 25,
          score: 46,
          maxScore: 50,
          minRequiredScore: 28,
          passedMinimum: true,
        },
        totalRawScore: 93,
        normalizedFinalScore: 93,
        gradeCode: 'excellent',
        gradeLabel: 'Аъло',
        minimumFailures: [],
        allMinimumsPassed: true,
        normativeRulesSnapshot: [],
      },
    ],
  };
}
