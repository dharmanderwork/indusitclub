export type GenderOption = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'athlete';
export type FitnessGoal = 'fat_loss' | 'maintain' | 'muscle_gain';

export interface BmiResult {
  bmi: number;
  category: 'Underweight' | 'Normal' | 'Overweight' | 'Obese';
  asianCategory: 'Underweight' | 'Healthy' | 'Overweight' | 'Obese';
  idealWeightMinKg: number;
  idealWeightMaxKg: number;
  guidance: string;
}

export interface CalorieMacroResult {
  bmrKcal: number;
  tdeeKcal: number;
  targetKcal: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  waterLiters: number;
}

export interface OneRepMaxResult {
  estimated1RmKg: number;
  zones: {
    label: string;
    pct: number;
    loadKg: number;
    repRange: string;
  }[];
}

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, { label: string; factor: number }> = {
  sedentary: { label: 'Desk job · Little or no exercise', factor: 1.2 },
  light: { label: 'Light training · 1–3 days / week', factor: 1.375 },
  moderate: { label: 'Moderate training · 3–5 days / week', factor: 1.55 },
  active: { label: 'Hard strength/conditioning · 6–7 days / week', factor: 1.725 },
  athlete: { label: 'Two-a-day athletic training', factor: 1.9 },
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function calculateBmi(params: { weightKg: number; heightCm: number }): BmiResult {
  const weightKg = clamp(params.weightKg, 25, 250);
  const heightCm = clamp(params.heightCm, 120, 230);
  const heightM = heightCm / 100;
  const rawBmi = weightKg / (heightM * heightM);
  const bmi = Math.round(rawBmi * 10) / 10;

  let category: BmiResult['category'] = 'Normal';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi < 25) category = 'Normal';
  else if (bmi < 30) category = 'Overweight';
  else category = 'Obese';

  // Indian / South Asian clinical BMI thresholds (ICMR / WHO Asia-Pacific)
  let asianCategory: BmiResult['asianCategory'] = 'Healthy';
  if (bmi < 18.5) asianCategory = 'Underweight';
  else if (bmi < 23) asianCategory = 'Healthy';
  else if (bmi < 25) asianCategory = 'Overweight';
  else asianCategory = 'Obese';

  const idealWeightMinKg = Math.round(18.5 * heightM * heightM * 10) / 10;
  const idealWeightMaxKg = Math.round(24.9 * heightM * heightM * 10) / 10;

  const guidance =
    category === 'Underweight'
      ? 'Focus on progressive strength training and a steady +300 kcal surplus with high protein.'
      : category === 'Normal'
        ? 'Great baseline. Pair compound strength work with 1.6–2.0 g/kg protein to improve body composition.'
        : category === 'Overweight'
          ? 'Aim for a sustainable 350–450 kcal daily deficit with 3–4 weekly resistance sessions and daily steps.'
          : 'Start with joint-friendly strength conditioning, guided nutrition coaching, and an InBody baseline scan.';

  return {
    bmi,
    category,
    asianCategory,
    idealWeightMinKg,
    idealWeightMaxKg,
    guidance,
  };
}

export function calculateDailyCaloriesAndMacros(params: {
  gender: GenderOption;
  ageYears: number;
  weightKg: number;
  heightCm: number;
  activity: ActivityLevel;
  goal: FitnessGoal;
}): CalorieMacroResult {
  const age = clamp(params.ageYears, 15, 85);
  const weight = clamp(params.weightKg, 30, 250);
  const height = clamp(params.heightCm, 120, 230);

  // Mifflin-St Jeor equation
  const base = 10 * weight + 6.25 * height - 5 * age;
  const bmrKcal = Math.round(params.gender === 'male' ? base + 5 : base - 161);
  const factor = ACTIVITY_MULTIPLIERS[params.activity]?.factor ?? 1.55;
  const tdeeKcal = Math.round(bmrKcal * factor);

  const delta =
    params.goal === 'fat_loss' ? -450 : params.goal === 'muscle_gain' ? 300 : 0;
  const minFloor = params.gender === 'male' ? 1500 : 1200;
  const targetKcal = Math.max(minFloor, Math.round(tdeeKcal + delta));

  // Sports nutrition macro allocation
  const proteinPerKg =
    params.goal === 'fat_loss' ? 2.0 : params.goal === 'muscle_gain' ? 1.9 : 1.7;
  const proteinGrams = Math.round(weight * proteinPerKg);
  const fatKcal = Math.round(targetKcal * 0.25);
  const fatGrams = Math.round(fatKcal / 9);
  const remainingKcal = Math.max(200, targetKcal - proteinGrams * 4 - fatGrams * 9);
  const carbsGrams = Math.round(remainingKcal / 4);
  const waterLiters = Math.round((weight * 0.035 + 0.5) * 10) / 10;

  return {
    bmrKcal,
    tdeeKcal,
    targetKcal,
    proteinGrams,
    carbsGrams,
    fatGrams,
    waterLiters,
  };
}

export function calculateOneRepMax(params: {
  weightKg: number;
  reps: number;
}): OneRepMaxResult {
  const weightKg = clamp(params.weightKg, 5, 450);
  const reps = Math.round(clamp(params.reps, 1, 20));
  const estimated1RmKg =
    reps === 1 ? Math.round(weightKg) : Math.round(weightKg * (1 + reps / 30));

  return {
    estimated1RmKg,
    zones: [
      {
        label: 'Max Strength',
        pct: 90,
        loadKg: Math.round((estimated1RmKg * 0.9) / 2.5) * 2.5,
        repRange: '2–4 reps',
      },
      {
        label: 'Strength & Power',
        pct: 85,
        loadKg: Math.round((estimated1RmKg * 0.85) / 2.5) * 2.5,
        repRange: '4–6 reps',
      },
      {
        label: 'Hypertrophy',
        pct: 75,
        loadKg: Math.round((estimated1RmKg * 0.75) / 2.5) * 2.5,
        repRange: '8–12 reps',
      },
      {
        label: 'Muscular Endurance',
        pct: 65,
        loadKg: Math.round((estimated1RmKg * 0.65) / 2.5) * 2.5,
        repRange: '12–16 reps',
      },
    ],
  };
}
