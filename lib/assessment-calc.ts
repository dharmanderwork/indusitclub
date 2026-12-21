import { MUSCULOSKELETAL_QUESTIONS } from './assessment-config';
import type { AssessmentStatus, MedicalClearanceStatus } from './assessment-config';

export interface ParqAnswers {
  q1HeartCondition: boolean;
  q2ChestPainActivity: boolean;
  q3ChestPainRest: boolean;
  q4DizzinessBalance: boolean;
  q5BoneJoint: boolean;
  q6PrescriptionDrugs: boolean;
  q7OtherReason: boolean;
}

export interface ParqEvaluationResult {
  yesCount: number;
  flaggedQuestions: number[];
  flaggedForReview: boolean;
  status: AssessmentStatus;
  medicalClearanceStatus: MedicalClearanceStatus;
  guidance: string;
}

function roundTo(val: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

export function calculateAgeFromDob(dobIso: string, refDateIso?: string): number {
  if (!dobIso) return 30;
  const dob = new Date(`${dobIso}T00:00:00Z`);
  if (Number.isNaN(dob.getTime())) return 30;
  const ref = refDateIso ? new Date(`${refDateIso}T00:00:00Z`) : new Date();
  if (Number.isNaN(ref.getTime())) return 30;
  let age = ref.getUTCFullYear() - dob.getUTCFullYear();
  const m = ref.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && ref.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return Math.max(0, Math.min(120, age));
}

export function isMinorAge(age: number): boolean {
  return age > 0 && age < 18;
}

export function calculateAssessmentBmi(weightKg: number, heightCm: number): number | null {
  if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || weightKg <= 0 || heightCm <= 0) {
    return null;
  }
  const heightM = heightCm / 100;
  return roundTo(weightKg / (heightM * heightM), 1);
}

// Mifflin-St Jeor formula (as annotated on page 6 of supplied PAR-Q & Body Composition PDF)
export function calculateMifflinBmr(params: {
  weightKg: number;
  heightCm: number;
  age: number;
  gender: string;
}): number | null {
  const { weightKg, heightCm, age, gender } = params;
  if (
    !Number.isFinite(weightKg) ||
    !Number.isFinite(heightCm) ||
    !Number.isFinite(age) ||
    weightKg <= 0 ||
    heightCm <= 0 ||
    age <= 0
  ) {
    return null;
  }
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const normalized = gender.trim().toLowerCase();
  const offset = normalized === 'female' ? -161 : 5;
  return Math.round(base + offset);
}

export function calculateWaistToHipRatio(waistCm: number, hipCm: number): number | null {
  if (!Number.isFinite(waistCm) || !Number.isFinite(hipCm) || waistCm <= 0 || hipCm <= 0) {
    return null;
  }
  return roundTo(waistCm / hipCm, 2);
}

export function calculateSkinfoldTotal(sites: Array<number | null | undefined>): number {
  return roundTo(
    sites.reduce<number>((sum, val) => {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        return sum + val;
      }
      return sum;
    }, 0),
    1,
  );
}

// Configurable Jackson-Pollock 3-site + Siri equation.
// Returns null when method is 'Manual / InBody Scan' so gyms can enter direct scan %.
export function estimateBodyFatJacksonPollock3(params: {
  gender: string;
  age: number;
  sumMm: number;
  method?: string;
}): number | null {
  if (params.method && params.method !== 'Jackson-Pollock 3-Site') {
    return null;
  }
  const { sumMm, age, gender } = params;
  if (!Number.isFinite(sumMm) || !Number.isFinite(age) || sumMm <= 0 || age <= 0) {
    return null;
  }
  const isFemale = gender.trim().toLowerCase() === 'female';
  const bodyDensity = isFemale
    ? 1.0994921 - 0.0009929 * sumMm + 0.0000023 * sumMm * sumMm - 0.0001392 * age
    : 1.10938 - 0.0008267 * sumMm + 0.0000016 * sumMm * sumMm - 0.0002574 * age;
  if (bodyDensity <= 0) return null;
  const pct = 495 / bodyDensity - 450;
  return roundTo(Math.max(3, Math.min(60, pct)), 1);
}

export function estimateSubmaxTargetHr(age: number): number | null {
  if (!Number.isFinite(age) || age <= 0 || age >= 220) return null;
  return Math.round((220 - age) * 0.85);
}

// Balke & Ware formula from supplied Physical-Fitness Assessment sheet (page 5).
export function calculateBalkeVo2Max(params: {
  gender: string;
  completionMinutes: number;
}): number | null {
  const { gender, completionMinutes } = params;
  if (!Number.isFinite(completionMinutes) || completionMinutes <= 0) return null;
  const isFemale = gender.trim().toLowerCase() === 'female';
  const vo2 = isFemale
    ? 1.38 * completionMinutes + 5.22
    : 1.444 * completionMinutes + 14.99;
  return roundTo(vo2, 1);
}

export function calculateMets(vo2Max: number | null | undefined): number | null {
  if (typeof vo2Max !== 'number' || !Number.isFinite(vo2Max) || vo2Max <= 0) return null;
  return roundTo(vo2Max / 3.5, 1);
}

// Rockport 1-Mile Fitness Walking Test formula from supplied sheet (page 4).
// Note: PDF formula uses weight in kg explicitly:
// Females: 132.853 - (0.1692 * kg) - (0.3877 * age) - (3.265 * walkMin) - (0.1565 * HR)
// Males:   139.168 - (0.1692 * kg) - (0.3877 * age) - (3.265 * walkMin) - (0.1565 * HR)
export function calculateRockportVo2Max(params: {
  gender: string;
  weightKg: number;
  age: number;
  walkMinutes: number;
  heartRateBpm: number;
}): number | null {
  const { gender, weightKg, age, walkMinutes, heartRateBpm } = params;
  if (
    !Number.isFinite(weightKg) ||
    !Number.isFinite(age) ||
    !Number.isFinite(walkMinutes) ||
    !Number.isFinite(heartRateBpm) ||
    weightKg <= 0 ||
    age <= 0 ||
    walkMinutes <= 0 ||
    heartRateBpm <= 0
  ) {
    return null;
  }
  const isFemale = gender.trim().toLowerCase() === 'female';
  const intercept = isFemale ? 132.853 : 139.168;
  const vo2 =
    intercept - 0.1692 * weightKg - 0.3877 * age - 3.265 * walkMinutes - 0.1565 * heartRateBpm;
  return roundTo(Math.max(5, vo2), 1);
}

// Separate performance rating classification helper (kept separate from raw VO2 value).
export function rateCardioPerformance(params: {
  gender: string;
  age: number;
  vo2Max: number | null | undefined;
}): string {
  const { gender, age, vo2Max } = params;
  if (typeof vo2Max !== 'number' || !Number.isFinite(vo2Max) || vo2Max <= 0) return 'Pending';
  const isFemale = gender.trim().toLowerCase() === 'female';
  const agePenalty = Math.max(0, Math.floor((age - 25) / 10) * 3);
  const adjusted = vo2Max + agePenalty;
  if (isFemale) {
    if (adjusted >= 44) return 'Superior';
    if (adjusted >= 39) return 'Excellent';
    if (adjusted >= 35) return 'Good';
    if (adjusted >= 31) return 'Fair';
    return 'Below Average';
  }
  if (adjusted >= 51) return 'Superior';
  if (adjusted >= 45) return 'Excellent';
  if (adjusted >= 41) return 'Good';
  if (adjusted >= 36) return 'Fair';
  return 'Below Average';
}

export interface McGillRatiosResult {
  flexionExtensionRatio: number | null;
  rightLeftBridgeRatio: number | null;
  sideBridgeRightExtensionRatio: number | null;
  sideBridgeLeftExtensionRatio: number | null;
}

export function calculateMcGillRatios(params: {
  flexorSec?: number | null;
  extensorSec?: number | null;
  rightBridgeSec?: number | null;
  leftBridgeSec?: number | null;
}): McGillRatiosResult {
  const f = params.flexorSec ?? 0;
  const e = params.extensorSec ?? 0;
  const r = params.rightBridgeSec ?? 0;
  const l = params.leftBridgeSec ?? 0;
  return {
    flexionExtensionRatio: f > 0 && e > 0 ? roundTo(f / e, 2) : null,
    rightLeftBridgeRatio: r > 0 && l > 0 ? roundTo(r / l, 2) : null,
    sideBridgeRightExtensionRatio: r > 0 && e > 0 ? roundTo(r / e, 2) : null,
    sideBridgeLeftExtensionRatio: l > 0 && e > 0 ? roundTo(l / e, 2) : null,
  };
}

export function evaluateParqSubmission(answers: ParqAnswers): ParqEvaluationResult {
  const orderedKeys: Array<{ key: keyof ParqAnswers; number: number }> = [
    { key: 'q1HeartCondition', number: 1 },
    { key: 'q2ChestPainActivity', number: 2 },
    { key: 'q3ChestPainRest', number: 3 },
    { key: 'q4DizzinessBalance', number: 4 },
    { key: 'q5BoneJoint', number: 5 },
    { key: 'q6PrescriptionDrugs', number: 6 },
    { key: 'q7OtherReason', number: 7 },
  ];
  const flaggedQuestions = orderedKeys
    .filter((item) => Boolean(answers[item.key]))
    .map((item) => item.number);
  const yesCount = flaggedQuestions.length;

  if (yesCount > 0) {
    return {
      yesCount,
      flaggedQuestions,
      flaggedForReview: true,
      status: 'Requires Medical Clearance',
      medicalClearanceStatus: 'Requires Medical Clearance',
      guidance:
        'Talk with your doctor before becoming much more physically active or completing a fitness appraisal. Mention the flagged question number(s) and follow your doctor’s advice.',
    };
  }

  return {
    yesCount: 0,
    flaggedQuestions: [],
    flaggedForReview: false,
    status: 'Under Review',
    medicalClearanceStatus: 'Pending',
    guidance:
      'All seven responses are NO. Begin slowly, build up gradually, and have your blood pressure checked before vigorous training. Trainer review is still required before marking cleared.',
  };
}

export function evaluateMusculoskeletalFlags(answers: Record<string, string>): {
  flaggedCount: number;
  flaggedNumbers: number[];
  recommendReferral: boolean;
} {
  const flaggedNumbers: number[] = [];
  for (const q of MUSCULOSKELETAL_QUESTIONS) {
    const val = answers[q.id];
    if (val && q.flaggedValues.includes(val)) {
      flaggedNumbers.push(q.number);
    }
  }
  return {
    flaggedCount: flaggedNumbers.length,
    flaggedNumbers,
    recommendReferral: flaggedNumbers.length > 0,
  };
}

export function calculateDelta(
  current: number | null | undefined,
  previous: number | null | undefined,
): number | null {
  if (
    typeof current !== 'number' ||
    typeof previous !== 'number' ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous)
  ) {
    return null;
  }
  return roundTo(current - previous, 2);
}

export function calculateNextReassessmentDate(assessmentDateIso: string, days = 90): string {
  const base = new Date(`${assessmentDateIso}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return '';
  base.setUTCDate(base.getUTCDate() + Math.max(1, Math.floor(days)));
  return base.toISOString().slice(0, 10);
}
