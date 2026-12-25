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

  const [unitMode, setUnitMode] = useState<'metric' | 'imperial'>('metric');
  const [weightKg, setWeightKg] = useState(72);
  const [heightCm, setHeightCm] = useState(175);
  const [weightLb, setWeightLb] = useState(159);
  const [heightFt, setHeightFt] = useState(5);
  const [heightIn, setHeightIn] = useState(9);

  const [gender, setGender] = useState<GenderOption>('male');
  const [ageYears, setAgeYears] = useState(28);
  const [activity, setActivity] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<FitnessGoal>('fat_loss');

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
  const totalMacroKcal = Math.max(
    1,
    calorieResult.proteinGrams * 4 + calorieResult.carbsGrams * 4 + calorieResult.fatGrams * 9,
  );
  const proteinPct = Math.round(((calorieResult.proteinGrams * 4) / totalMacroKcal) * 100);
  const carbsPct = Math.round(((calorieResult.carbsGrams * 4) / totalMacroKcal) * 100);
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct);

  return (
    <div className="space-y-6">
      {/* Tool Selector Tabs */}
      <div
        role="tablist"
        aria-label="Fitness calculators"
        className="inline-flex flex-wrap items-center gap-1.5 rounded-[12px] bg-[#141418] border border-white/[0.09] p-1.5"
      >
        {(
          [
            { id: 'bmi', label: 'BMI & Ideal Weight', icon: Scale },
            { id: 'calories', label: 'Calories & Macros', icon: Flame },
            { id: 'onerm', label: '1RM Strength Zones', icon: Dumbbell },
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
              className={`inline-flex h-10 items-center gap-2 rounded-[8px] px-4 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#F5B800] text-[#09090B]'
                  : 'text-[#B3B3B8] hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: BMI */}
      {activeTab === 'bmi' && (
        <section
          aria-label="BMI and Ideal Weight Calculator"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
        >
          <div className="lg:col-span-7 site-card rounded-[14px] p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="site-display text-[28px] font-bold leading-none text-[#F5F5F4]">
                  Body Mass Index (BMI)
                </h3>
                <p className="text-[13px] text-[#8C8C94] mt-1">
                  Global WHO and South Asian / ICMR healthy ranges.
                </p>
              </div>
              <div
                role="group"
                aria-label="Measurement units"
                className="inline-flex items-center gap-1 rounded-[10px] bg-[#0D0D10] border border-white/[0.1] p-1"
              >
                {(['metric', 'imperial'] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => setUnitMode(unit)}
                    className={`rounded-[7px] px-3 py-1.5 text-[12px] font-medium transition-colors ${
                      unitMode === unit ? 'bg-[#F5B800] text-[#09090B]' : 'text-[#A3A3AA]'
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
                    <label htmlFor="bmi-weight-kg" className="text-[13px] font-medium text-[#D4D4D8]">
                      Weight (kg)
                    </label>
                    <span className="font-mono text-[13px] font-semibold text-[#F5B800] tabular-nums">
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
                    className="site-input tabular-nums"
                  />
                  <input
                    type="range"
                    aria-label="Weight slider in kilograms"
                    min={35}
                    max={150}
                    value={Math.min(150, Math.max(35, weightKg))}
                    onChange={(e) => setWeightKg(Number(e.target.value))}
                    className="mt-3 w-full site-range"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="bmi-height-cm" className="text-[13px] font-medium text-[#D4D4D8]">
                      Height (cm)
                    </label>
                    <span className="font-mono text-[13px] font-semibold text-[#F5B800] tabular-nums">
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
                    className="site-input tabular-nums"
                  />
                  <input
                    type="range"
                    aria-label="Height slider in centimeters"
                    min={140}
                    max={210}
                    value={Math.min(210, Math.max(140, heightCm))}
                    onChange={(e) => setHeightCm(Number(e.target.value))}
                    className="mt-3 w-full site-range"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="bmi-weight-lb" className="block text-[13px] font-medium text-[#D4D4D8] mb-1.5">
                    Weight (lb)
                  </label>
                  <input
                    id="bmi-weight-lb"
                    type="number"
                    min={65}
                    max={500}
                    value={weightLb}
                    onChange={(e) => setWeightLb(Number(e.target.value) || 0)}
                    className="site-input tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="bmi-height-ft" className="block text-[13px] font-medium text-[#D4D4D8] mb-1.5">
                    Height (ft)
                  </label>
                  <input
                    id="bmi-height-ft"
                    type="number"
                    min={4}
                    max={7}
                    value={heightFt}
                    onChange={(e) => setHeightFt(Number(e.target.value) || 0)}
                    className="site-input tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="bmi-height-in" className="block text-[13px] font-medium text-[#D4D4D8] mb-1.5">
                    Height (in)
                  </label>
                  <input
                    id="bmi-height-in"
                    type="number"
                    min={0}
                    max={11}
                    value={heightIn}
                    onChange={(e) => setHeightIn(Number(e.target.value) || 0)}
                    className="site-input tabular-nums"
                  />
                </div>
              </div>
            )}

            <div className="pt-1">
              <div className="flex items-center justify-between text-[11px] text-[#8C8C94] mb-2">
                <span>Under (&lt;18.5)</span>
                <span>Healthy (18.5–24.9)</span>
                <span>Over (25–29.9)</span>
                <span>Obese (30+)</span>
              </div>
              <div className="relative h-2.5 w-full rounded-full overflow-hidden flex bg-white/10">
                <div className="w-[18%] bg-sky-400/80" />
                <div className="w-[32%] bg-emerald-500/85" />
                <div className="w-[25%] bg-[#F5B800]" />
                <div className="w-[25%] bg-red-500/85" />
                <div
                  style={{ left: `${bmiMarkerPct}%` }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full bg-white border-2 border-[#09090B]"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-4 text-[13px] leading-[1.55] text-[#B3B3B8]">{bmiResult.guidance}</p>
            </div>
          </div>

          <div className="lg:col-span-5 flex">
            <div className="site-featured-gold w-full rounded-[14px] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-[12px] text-[#F5B800] font-medium">Estimated BMI</p>
                <div className="mt-2 flex items-baseline gap-3">
                  <p
                    data-testid="bmi-score-value"
                    className="site-display text-[56px] font-bold leading-none text-[#F5F5F4] tabular-nums"
                  >
                    {bmiResult.bmi.toFixed(1)}
                  </p>
                  <span className="text-[16px] font-medium text-[#E4E4E7]">
                    {bmiResult.category}
                  </span>
                </div>

                <div className="mt-6 space-y-3 border-t border-white/[0.12] pt-5 text-[14px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#A3A3AA]">South Asian band</span>
                    <span className="font-semibold text-[#F5F5F4]">{bmiResult.asianCategory}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#A3A3AA]">Ideal weight range</span>
                    <span className="font-mono font-semibold text-[#F5B800] tabular-nums">
                      {bmiResult.idealWeightMinKg}–{bmiResult.idealWeightMaxKg} kg
                    </span>
                  </div>
                </div>
              </div>

              <Link
                href="/contact#trial"
                className="mt-6 site-gold-btn inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] px-4 text-[14px]"
              >
                Book Body Composition Assessment
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: CALORIES & MACROS */}
      {activeTab === 'calories' && (
        <section
          aria-label="Daily Calorie and Macro Calculator"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
        >
          <div className="lg:col-span-7 site-card rounded-[14px] p-6 sm:p-8 space-y-5">
            <div>
              <h3 className="site-display text-[28px] font-bold leading-none text-[#F5F5F4]">
                Daily Calories &amp; Macros
              </h3>
              <p className="text-[13px] text-[#8C8C94] mt-1">
                Mifflin-St Jeor equation calibrated for strength and fat loss.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label htmlFor="cal-gender" className="block text-[13px] font-medium text-[#D4D4D8] mb-1.5">
                  Sex
                </label>
                <select
                  id="cal-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as GenderOption)}
                  className="site-input"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>
              <div>
                <label htmlFor="cal-age" className="block text-[13px] font-medium text-[#D4D4D8] mb-1.5">
                  Age
                </label>
                <input
                  id="cal-age"
                  type="number"
                  min={15}
                  max={85}
                  value={ageYears}
                  onChange={(e) => setAgeYears(Number(e.target.value) || 0)}
                  className="site-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="cal-weight" className="block text-[13px] font-medium text-[#D4D4D8] mb-1.5">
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
                  className="site-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="cal-height" className="block text-[13px] font-medium text-[#D4D4D8] mb-1.5">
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
                  className="site-input tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cal-activity" className="block text-[13px] font-medium text-[#D4D4D8] mb-1.5">
                Activity level
              </label>
              <select
                id="cal-activity"
                value={activity}
                onChange={(e) => setActivity(e.target.value as ActivityLevel)}
                className="site-input"
              >
                {(Object.keys(ACTIVITY_MULTIPLIERS) as ActivityLevel[]).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {ACTIVITY_MULTIPLIERS[lvl].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="text-[13px] font-medium text-[#D4D4D8] mb-2">Goal</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    ['fat_loss', 'Fat Loss (-450 kcal)'],
                    ['maintain', 'Maintain'],
                    ['muscle_gain', 'Lean Bulk (+300 kcal)'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setGoal(val)}
                    className={`min-h-[44px] rounded-[10px] px-3 text-[13px] font-medium transition-colors ${
                      goal === val
                        ? 'bg-[#F5B800] text-[#09090B]'
                        : 'bg-[#0D0D10] border border-white/[0.12] text-[#B3B3B8] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[12px] text-[#A3A3AA] mb-1.5 tabular-nums">
                <span>Protein {proteinPct}%</span>
                <span>Carbs {carbsPct}%</span>
                <span>Fats {fatPct}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-white/10">
                <div style={{ width: `${proteinPct}%` }} className="bg-[#F5B800]" />
                <div style={{ width: `${carbsPct}%` }} className="bg-[#D4D4D8]" />
                <div style={{ width: `${fatPct}%` }} className="bg-[#52525B]" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex">
            <div className="site-featured-gold w-full rounded-[14px] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-[12px] text-[#F5B800] font-medium">Daily Target</p>
                <p
                  data-testid="calorie-target-value"
                  className="site-display mt-2 text-[52px] font-bold leading-none text-[#F5F5F4] tabular-nums"
                >
                  {calorieResult.targetKcal.toLocaleString('en-IN')}{' '}
                  <span className="text-[22px] font-medium text-[#A3A3AA]">kcal</span>
                </p>
                <p className="mt-2 text-[13px] text-[#A3A3AA] tabular-nums">
                  BMR {calorieResult.bmrKcal.toLocaleString('en-IN')} · TDEE{' '}
                  {calorieResult.tdeeKcal.toLocaleString('en-IN')} kcal
                </p>

                <div className="mt-6 grid grid-cols-3 gap-2.5 border-t border-white/[0.12] pt-5">
                  <div className="rounded-[10px] bg-black/35 border border-white/[0.1] p-3">
                    <p className="text-[11px] text-[#A3A3AA]">Protein</p>
                    <p className="font-mono mt-1 text-[20px] font-semibold text-[#F5B800] tabular-nums">
                      {calorieResult.proteinGrams}g
                    </p>
                  </div>
                  <div className="rounded-[10px] bg-black/35 border border-white/[0.1] p-3">
                    <p className="text-[11px] text-[#A3A3AA]">Carbs</p>
                    <p className="font-mono mt-1 text-[20px] font-semibold text-[#F5F5F4] tabular-nums">
                      {calorieResult.carbsGrams}g
                    </p>
                  </div>
                  <div className="rounded-[10px] bg-black/35 border border-white/[0.1] p-3">
                    <p className="text-[11px] text-[#A3A3AA]">Fats</p>
                    <p className="font-mono mt-1 text-[20px] font-semibold text-[#F5F5F4] tabular-nums">
                      {calorieResult.fatGrams}g
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-[13px] text-[#C4C4C9] tabular-nums">
                  Daily water target: <strong className="text-[#F5F5F4]">{calorieResult.waterLiters} L</strong>
                </p>
              </div>

              <Link
                href="/trainers"
                className="mt-6 site-gold-btn inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] px-4 text-[14px]"
              >
                Train With {tenantName} Coaches
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: 1RM */}
      {activeTab === 'onerm' && (
        <section
          aria-label="One Rep Max Strength Calculator"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
        >
          <div className="lg:col-span-6 site-card rounded-[14px] p-6 sm:p-8 space-y-5">
            <div>
              <h3 className="site-display text-[28px] font-bold leading-none text-[#F5F5F4]">
                1-Rep Max &amp; Load Zones
              </h3>
              <p className="text-[13px] text-[#8C8C94] mt-1">
                Safe Epley estimate rounded to nearest 2.5 kg plate.
              </p>
            </div>

            <div>
              <label htmlFor="rm-lift" className="block text-[13px] font-medium text-[#D4D4D8] mb-1.5">
                Compound lift
              </label>
              <select
                id="rm-lift"
                value={liftName}
                onChange={(e) => setLiftName(e.target.value)}
                className="site-input"
              >
                <option value="Barbell Back Squat">Barbell Back Squat</option>
                <option value="Barbell Bench Press">Barbell Bench Press</option>
                <option value="Conventional Deadlift">Conventional Deadlift</option>
                <option value="Standing Overhead Press">Standing Overhead Press</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="rm-weight" className="block text-[13px] font-medium text-[#D4D4D8] mb-1.5">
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
                  className="site-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="rm-reps" className="block text-[13px] font-medium text-[#D4D4D8] mb-1.5">
                  Clean reps (1–15)
                </label>
                <input
                  id="rm-reps"
                  type="number"
                  min={1}
                  max={15}
                  value={liftReps}
                  onChange={(e) => setLiftReps(Number(e.target.value) || 1)}
                  className="site-input tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-[10px] bg-[#0D0D10] border border-white/[0.08] p-4 flex items-center gap-3">
              <Calculator className="h-5 w-5 text-[#F5B800] shrink-0" />
              <div>
                <p className="text-[13px] font-medium text-[#F5F5F4]">{liftName}</p>
                <p className="text-[12px] text-[#8C8C94]">Plate-rounded working weights</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="site-featured-gold w-full rounded-[14px] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-[12px] text-[#F5B800] font-medium">
                  Estimated 1RM · {liftName}
                </p>
                <p
                  data-testid="onerm-value"
                  className="site-display mt-2 text-[56px] font-bold leading-none text-[#F5F5F4] tabular-nums"
                >
                  {oneRmResult.estimated1RmKg}{' '}
                  <span className="text-[22px] font-medium text-[#A3A3AA]">kg</span>
                </p>

                <div className="mt-6 space-y-2 border-t border-white/[0.12] pt-5">
                  {oneRmResult.zones.map((z) => (
                    <div
                      key={z.label}
                      className="flex items-center justify-between rounded-[10px] bg-black/35 border border-white/[0.09] px-4 py-2.5 text-[13px]"
                    >
                      <div>
                        <p className="font-semibold text-[#F5F5F4]">{z.label}</p>
                        <p className="text-[12px] text-[#A3A3AA]">{z.repRange}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="font-semibold text-[#F5B800]">{z.loadKg} kg</p>
                        <p className="text-[11px] text-[#8C8C94]">{z.pct}% 1RM</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <Link
                href="/contact#trial"
                className="mt-6 site-gold-btn inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] px-4 text-[14px]"
              >
                Book 1-on-1 Strength Assessment
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
