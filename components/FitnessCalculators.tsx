'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Calculator, Dumbbell, Flame, Scale } from 'lucide-react';
import {
  ACTIVITY_MULTIPLIERS,
  calculateBmi,
  calculateDailyCaloriesAndMacros,
  calculateOneRepMax,
  type ActivityLevel,
  type FitnessGoal,
  type GenderOption,
} from '@/lib/fitness-calculators';

interface FitnessCalculatorsProps {
  tenantName: string;
}

type CalculatorTab = 'bmi' | 'calories' | 'onerm';

export function FitnessCalculators({ tenantName }: FitnessCalculatorsProps) {
  const [activeTab, setActiveTab] = useState<CalculatorTab>('bmi');

  // Shared body metrics (metric default for Indian gym context, imperial option for BMI)
  const [unitMode, setUnitMode] = useState<'metric' | 'imperial'>('metric');
  const [weightKg, setWeightKg] = useState(72);
  const [heightCm, setHeightCm] = useState(175);
  const [weightLb, setWeightLb] = useState(159);
  const [heightFt, setHeightFt] = useState(5);
  const [heightIn, setHeightIn] = useState(9);

  // Calorie / Macro specific state
  const [gender, setGender] = useState<GenderOption>('male');
  const [ageYears, setAgeYears] = useState(28);
  const [activity, setActivity] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<FitnessGoal>('fat_loss');

  // 1RM specific state
  const [liftName, setLiftName] = useState('Barbell Back Squat');
  const [liftWeightKg, setLiftWeightKg] = useState(90);
  const [liftReps, setLiftReps] = useState(6);

  const effectiveWeightKg =
    unitMode === 'metric' ? weightKg : Math.round(weightLb * 0.453592 * 10) / 10;
  const effectiveHeightCm =
    unitMode === 'metric'
      ? heightCm
      : Math.round((heightFt * 12 + heightIn) * 2.54 * 10) / 10;

  const bmiResult = useMemo(
    () => calculateBmi({ weightKg: effectiveWeightKg, heightCm: effectiveHeightCm }),
    [effectiveWeightKg, effectiveHeightCm],
  );

  const calorieResult = useMemo(
    () =>
      calculateDailyCaloriesAndMacros({
        gender,
        ageYears,
        weightKg: effectiveWeightKg,
        heightCm: effectiveHeightCm,
        activity,
        goal,
      }),
    [gender, ageYears, effectiveWeightKg, effectiveHeightCm, activity, goal],
  );

  const oneRmResult = useMemo(
    () => calculateOneRepMax({ weightKg: liftWeightKg, reps: liftReps }),
    [liftWeightKg, liftReps],
  );

  const bmiMarkerPct = Math.min(96, Math.max(4, ((bmiResult.bmi - 15) / 20) * 100));
  const totalMacroKcal =
    calorieResult.proteinGrams * 4 +
    calorieResult.carbsGrams * 4 +
    calorieResult.fatGrams * 9;
  const proteinPct = Math.round(((calorieResult.proteinGrams * 4) / totalMacroKcal) * 100);
  const carbsPct = Math.round(((calorieResult.carbsGrams * 4) / totalMacroKcal) * 100);
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct);

  return (
    <div className="space-y-8">
      {/* Tool Selector Tabs */}
      <div
        role="tablist"
        aria-label="Fitness calculators"
        className="inline-flex flex-wrap items-center gap-1.5 rounded-[14px] bg-[#F4F4F5] p-1.5"
      >
        {(
          [
            { id: 'bmi', label: 'BMI & Ideal Weight', icon: Scale },
            { id: 'calories', label: 'Daily Calories & Macros', icon: Flame },
            { id: 'onerm', label: '1RM Strength & Load Zones', icon: Dumbbell },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex h-10 items-center gap-2 rounded-[10px] px-4 text-[14px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-[#2667FF] shadow-xs'
                  : 'text-[#24292F] hover:text-black'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: BMI & IDEAL WEIGHT */}
      {activeTab === 'bmi' && (
        <section
          aria-label="BMI and Ideal Weight Calculator"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          <div className="lg:col-span-7 mainline-surface rounded-[16px] p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[22px] font-semibold tracking-[-0.025em] text-black">
                  Body Mass Index (BMI)
                </h2>
                <p className="text-[13px] text-[#737373] mt-0.5">
                  Includes WHO global and South Asian / ICMR healthy thresholds.
                </p>
              </div>
              <div
                role="group"
                aria-label="Measurement units"
                className="inline-flex items-center gap-1 rounded-[10px] bg-[#F4F4F5] p-1"
              >
                {(['metric', 'imperial'] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => setUnitMode(unit)}
                    className={`rounded-[8px] px-3 py-1.5 text-[12px] font-medium transition-colors ${
                      unitMode === unit ? 'bg-white text-black shadow-xs' : 'text-[#737373]'
                    }`}
                  >
                    {unit === 'metric' ? 'kg / cm' : 'lb / ft'}
                  </button>
                ))}
              </div>
            </div>

            {unitMode === 'metric' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="bmi-weight-kg" className="text-[13px] font-medium text-[#24292F]">
                      Weight (kg)
                    </label>
                    <span className="font-mono text-[13px] font-semibold text-black tabular-nums">
                      {weightKg} kg
                    </span>
                  </div>
                  <input
                    id="bmi-weight-kg"
                    type="number"
                    min={25}
                    max={250}
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value) || 0)}
                    className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black tabular-nums focus:border-[#2667FF] focus:outline-none"
                  />
                  <input
                    type="range"
                    aria-label="Weight slider in kilograms"
                    min={35}
                    max={150}
                    value={Math.min(150, Math.max(35, weightKg))}
                    onChange={(e) => setWeightKg(Number(e.target.value))}
                    className="mt-2.5 w-full accent-[#2667FF]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="bmi-height-cm" className="text-[13px] font-medium text-[#24292F]">
                      Height (cm)
                    </label>
                    <span className="font-mono text-[13px] font-semibold text-black tabular-nums">
                      {heightCm} cm
                    </span>
                  </div>
                  <input
                    id="bmi-height-cm"
                    type="number"
                    min={120}
                    max={230}
                    value={heightCm}
                    onChange={(e) => setHeightCm(Number(e.target.value) || 0)}
                    className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black tabular-nums focus:border-[#2667FF] focus:outline-none"
                  />
                  <input
                    type="range"
                    aria-label="Height slider in centimeters"
                    min={140}
                    max={210}
                    value={Math.min(210, Math.max(140, heightCm))}
                    onChange={(e) => setHeightCm(Number(e.target.value))}
                    className="mt-2.5 w-full accent-[#2667FF]"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="bmi-weight-lb" className="block text-[13px] font-medium text-[#24292F] mb-1.5">
                    Weight (lb)
                  </label>
                  <input
                    id="bmi-weight-lb"
                    type="number"
                    min={65}
                    max={500}
                    value={weightLb}
                    onChange={(e) => setWeightLb(Number(e.target.value) || 0)}
                    className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black tabular-nums focus:border-[#2667FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="bmi-height-ft" className="block text-[13px] font-medium text-[#24292F] mb-1.5">
                    Height (ft)
                  </label>
                  <input
                    id="bmi-height-ft"
                    type="number"
                    min={4}
                    max={7}
                    value={heightFt}
                    onChange={(e) => setHeightFt(Number(e.target.value) || 0)}
                    className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black tabular-nums focus:border-[#2667FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="bmi-height-in" className="block text-[13px] font-medium text-[#24292F] mb-1.5">
                    Height (in)
                  </label>
                  <input
                    id="bmi-height-in"
                    type="number"
                    min={0}
                    max={11}
                    value={heightIn}
                    onChange={(e) => setHeightIn(Number(e.target.value) || 0)}
                    className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black tabular-nums focus:border-[#2667FF] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* BMI Visual Scale */}
            <div className="pt-2">
              <div className="flex items-center justify-between text-[12px] text-[#737373] mb-2">
                <span>Underweight (&lt;18.5)</span>
                <span>Healthy (18.5–24.9)</span>
                <span>Overweight (25–29.9)</span>
                <span>Obese (30+)</span>
              </div>
              <div className="relative h-2.5 w-full rounded-full overflow-hidden flex bg-[#E5E5E5]">
                <div className="w-[18%] bg-[#93C5FD]" />
                <div className="w-[32%] bg-[#22C55E]" />
                <div className="w-[25%] bg-[#F59E0B]" />
                <div className="w-[25%] bg-[#EF4444]" />
                <div
                  style={{ left: `${bmiMarkerPct}%` }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full bg-black border-2 border-white shadow-sm"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-4 text-[13px] leading-[1.55] text-[#262626]">{bmiResult.guidance}</p>
            </div>
          </div>

          <div className="lg:col-span-5 flex">
            <div className="mainline-featured-card w-full rounded-[16px] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-[12px] text-white/80">Estimated BMI Score</p>
                <div className="mt-2 flex items-baseline gap-3">
                  <p
                    data-testid="bmi-score-value"
                    className="font-display text-[44px] font-semibold leading-none tracking-[-0.03em] text-white tabular-nums"
                  >
                    {bmiResult.bmi.toFixed(1)}
                  </p>
                  <span className="text-[16px] font-medium text-white/95">
                    {bmiResult.category}
                  </span>
                </div>

                <div className="mt-6 space-y-3 border-t border-white/25 pt-5 text-[14px]">
                  <div className="flex items-center justify-between">
                    <span className="text-white/80">South Asian / ICMR band</span>
                    <span className="font-semibold text-white">{bmiResult.asianCategory}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white/80">Healthy weight range</span>
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {bmiResult.idealWeightMinKg}–{bmiResult.idealWeightMaxKg} kg
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 border-t border-white/25 pt-5">
                <p className="text-[12px] text-white/80">
                  BMI doesn&apos;t separate lean muscle from body fat. Get an InBody 570 scan during
                  your complimentary {tenantName} trial.
                </p>
                <Link
                  href="/locations#trial"
                  className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-[12px] bg-white px-4 text-[14px] font-medium text-[#0550AE] hover:bg-white/95 transition-colors"
                >
                  Book free InBody scan &amp; trial
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: DAILY CALORIES (BMR/TDEE) & MACROS */}
      {activeTab === 'calories' && (
        <section
          aria-label="Daily Calorie and Macro Calculator"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          <div className="lg:col-span-7 mainline-surface rounded-[16px] p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="font-display text-[22px] font-semibold tracking-[-0.025em] text-black">
                Daily Calories &amp; Macro Split
              </h2>
              <p className="text-[13px] text-[#737373] mt-0.5">
                Uses the Mifflin-St Jeor equation calibrated for strength &amp; body recomposition.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label htmlFor="cal-gender" className="block text-[13px] font-medium text-[#24292F] mb-1.5">
                  Sex
                </label>
                <select
                  id="cal-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as GenderOption)}
                  className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3 text-[14px] text-black focus:border-[#2667FF] focus:outline-none"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>

              <div>
                <label htmlFor="cal-age" className="block text-[13px] font-medium text-[#24292F] mb-1.5">
                  Age
                </label>
                <input
                  id="cal-age"
                  type="number"
                  min={15}
                  max={85}
                  value={ageYears}
                  onChange={(e) => setAgeYears(Number(e.target.value) || 0)}
                  className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3 text-[14px] text-black tabular-nums focus:border-[#2667FF] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="cal-weight" className="block text-[13px] font-medium text-[#24292F] mb-1.5">
                  Weight (kg)
                </label>
                <input
                  id="cal-weight"
                  type="number"
                  min={30}
                  max={250}
                  value={weightKg}
                  onChange={(e) => {
                    setUnitMode('metric');
                    setWeightKg(Number(e.target.value) || 0);
                  }}
                  className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3 text-[14px] text-black tabular-nums focus:border-[#2667FF] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="cal-height" className="block text-[13px] font-medium text-[#24292F] mb-1.5">
                  Height (cm)
                </label>
                <input
                  id="cal-height"
                  type="number"
                  min={120}
                  max={230}
                  value={heightCm}
                  onChange={(e) => {
                    setUnitMode('metric');
                    setHeightCm(Number(e.target.value) || 0);
                  }}
                  className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3 text-[14px] text-black tabular-nums focus:border-[#2667FF] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cal-activity" className="block text-[13px] font-medium text-[#24292F] mb-1.5">
                Weekly training &amp; activity level
              </label>
              <select
                id="cal-activity"
                value={activity}
                onChange={(e) => setActivity(e.target.value as ActivityLevel)}
                className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black focus:border-[#2667FF] focus:outline-none"
              >
                {(Object.keys(ACTIVITY_MULTIPLIERS) as ActivityLevel[]).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {ACTIVITY_MULTIPLIERS[lvl].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="text-[13px] font-medium text-[#24292F] mb-2">Primary goal</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['fat_loss', 'Fat Loss (-450 kcal)'],
                    ['maintain', 'Maintain Weight'],
                    ['muscle_gain', 'Lean Bulk (+300 kcal)'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setGoal(val)}
                    className={`min-h-[44px] rounded-[12px] px-3 py-2 text-[13px] font-medium transition-colors ${
                      goal === val
                        ? 'bg-[#2667FF] text-white'
                        : 'border border-black/15 bg-white text-[#24292F] hover:text-black'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Macro proportion bar */}
            <div className="pt-2">
              <div className="flex items-center justify-between text-[12px] text-[#737373] mb-1.5 tabular-nums">
                <span>Protein {proteinPct}%</span>
                <span>Carbs {carbsPct}%</span>
                <span>Fats {fatPct}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[#E5E5E5]">
                <div style={{ width: `${proteinPct}%` }} className="bg-[#2667FF]" />
                <div style={{ width: `${carbsPct}%` }} className="bg-[#0550AE]" />
                <div style={{ width: `${fatPct}%` }} className="bg-[#93C5FD]" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex">
            <div className="mainline-featured-card w-full rounded-[16px] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-[12px] text-white/80">Daily Target Intake</p>
                <p
                  data-testid="calorie-target-value"
                  className="font-display mt-2 text-[42px] font-semibold leading-none tracking-[-0.03em] text-white tabular-nums"
                >
                  {calorieResult.targetKcal.toLocaleString('en-IN')}{' '}
                  <span className="text-[18px] font-medium text-white/85">kcal</span>
                </p>
                <p className="mt-2 text-[13px] text-white/80 tabular-nums">
                  BMR {calorieResult.bmrKcal.toLocaleString('en-IN')} kcal · Maintenance TDEE{' '}
                  {calorieResult.tdeeKcal.toLocaleString('en-IN')} kcal
                </p>

                <div className="mt-6 grid grid-cols-3 gap-2.5 border-t border-white/25 pt-5">
                  <div className="rounded-[12px] bg-white/12 border border-white/20 p-3">
                    <p className="text-[11px] text-white/80">Protein</p>
                    <p className="font-mono mt-1 text-[20px] font-semibold text-white tabular-nums">
                      {calorieResult.proteinGrams}g
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-white/12 border border-white/20 p-3">
                    <p className="text-[11px] text-white/80">Carbs</p>
                    <p className="font-mono mt-1 text-[20px] font-semibold text-white tabular-nums">
                      {calorieResult.carbsGrams}g
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-white/12 border border-white/20 p-3">
                    <p className="text-[11px] text-white/80">Fats</p>
                    <p className="font-mono mt-1 text-[20px] font-semibold text-white tabular-nums">
                      {calorieResult.fatGrams}g
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-[13px] text-white/85 tabular-nums">
                  Recommended hydration: <strong>{calorieResult.waterLiters} L / day</strong>
                </p>
              </div>

              <div className="mt-6 border-t border-white/25 pt-5">
                <Link
                  href="/trainers"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[12px] bg-white px-4 text-[14px] font-medium text-[#0550AE] hover:bg-white/95 transition-colors"
                >
                  Work with a {tenantName} dietitian
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: 1RM STRENGTH & TRAINING ZONES */}
      {activeTab === 'onerm' && (
        <section
          aria-label="One Rep Max Strength Calculator"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          <div className="lg:col-span-6 mainline-surface rounded-[16px] p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="font-display text-[22px] font-semibold tracking-[-0.025em] text-black">
                1-Rep Max &amp; Working Loads
              </h2>
              <p className="text-[13px] text-[#737373] mt-0.5">
                Estimate your max strength safely without testing heavy singles using the Epley
                formula.
              </p>
            </div>

            <div>
              <label htmlFor="rm-lift" className="block text-[13px] font-medium text-[#24292F] mb-1.5">
                Compound lift
              </label>
              <select
                id="rm-lift"
                value={liftName}
                onChange={(e) => setLiftName(e.target.value)}
                className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black focus:border-[#2667FF] focus:outline-none"
              >
                <option value="Barbell Back Squat">Barbell Back Squat</option>
                <option value="Barbell Bench Press">Barbell Bench Press</option>
                <option value="Conventional Deadlift">Conventional Deadlift</option>
                <option value="Standing Overhead Press">Standing Overhead Press</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="rm-weight" className="block text-[13px] font-medium text-[#24292F] mb-1.5">
                  Weight lifted (kg)
                </label>
                <input
                  id="rm-weight"
                  type="number"
                  min={5}
                  max={450}
                  step={2.5}
                  value={liftWeightKg}
                  onChange={(e) => setLiftWeightKg(Number(e.target.value) || 0)}
                  className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black tabular-nums focus:border-[#2667FF] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="rm-reps" className="block text-[13px] font-medium text-[#24292F] mb-1.5">
                  Clean reps completed (1–15)
                </label>
                <input
                  id="rm-reps"
                  type="number"
                  min={1}
                  max={15}
                  value={liftReps}
                  onChange={(e) => setLiftReps(Number(e.target.value) || 1)}
                  className="w-full h-11 rounded-[12px] border border-black/15 bg-white px-3.5 text-[14px] text-black tabular-nums focus:border-[#2667FF] focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-[12px] bg-[#FAFAFA] border border-black/[0.08] p-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Calculator className="h-5 w-5 text-[#2667FF]" />
                <div>
                  <p className="text-[13px] font-medium text-black">{liftName}</p>
                  <p className="text-[12px] text-[#737373]">
                    Loads rounded to nearest 2.5 kg gym plate increment
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="mainline-featured-card w-full rounded-[16px] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-[12px] text-white/80">Estimated 1-Rep Max ({liftName})</p>
                <p
                  data-testid="onerm-value"
                  className="font-display mt-2 text-[44px] font-semibold leading-none tracking-[-0.03em] text-white tabular-nums"
                >
                  {oneRmResult.estimated1RmKg}{' '}
                  <span className="text-[18px] font-medium text-white/85">kg</span>
                </p>

                <div className="mt-6 space-y-2 border-t border-white/25 pt-5">
                  {oneRmResult.zones.map((z) => (
                    <div
                      key={z.label}
                      className="flex items-center justify-between rounded-[12px] bg-white/10 border border-white/20 px-4 py-2.5 text-[13px]"
                    >
                      <div>
                        <p className="font-semibold text-white">{z.label}</p>
                        <p className="text-[12px] text-white/75">{z.repRange}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="font-semibold text-white">{z.loadKg} kg</p>
                        <p className="text-[11px] text-white/75">{z.pct}% 1RM</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <Link
                href="/trainers"
                className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-[12px] bg-white px-4 text-[14px] font-medium text-[#0550AE] hover:bg-white/95 transition-colors"
              >
                Book 1-on-1 strength coaching
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
