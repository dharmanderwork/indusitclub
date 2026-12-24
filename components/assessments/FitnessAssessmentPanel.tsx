'use client';

import { useState } from 'react';
import { Activity, Lock, Plus, Save, Trash2 } from 'lucide-react';
import { BODY_FAT_METHODS, CLINICAL_DISCLAIMER } from '@/lib/assessment-config';
import {
  calculateAgeFromDob,
  calculateAssessmentBmi,
  calculateBalkeVo2Max,
  calculateMcGillRatios,
  calculateMets,
  calculateMifflinBmr,
  calculateRockportVo2Max,
  calculateSkinfoldTotal,
  calculateWaistToHipRatio,
  estimateBodyFatJacksonPollock3,
  estimateSubmaxTargetHr,
  rateCardioPerformance,
} from '@/lib/assessment-calc';
import type { AssessmentRecord, MemberRecord } from '@/lib/types';

interface FitnessAssessmentPanelProps {
  member: MemberRecord;
  actorName: string;
  canEdit: boolean;
  latestRecord?: AssessmentRecord;
  busy: boolean;
  onAction: (action: string, payload: Record<string, unknown>, message: string) => Promise<boolean>;
}

interface TalkTestStage {
  stage: number;
  speed: string;
  incline: string;
  hr: string;
  rpe: string;
  discomfort: string;
}

interface BalkeRow {
  minute: number;
  hr: string;
  rpe: string;
  bp: string;
}

type CategoryTab = 'composition' | 'cardio' | 'strength' | 'posture_balance';

function parseRecord(rec?: AssessmentRecord): Record<string, unknown> {
  if (!rec) return {};
  try {
    return JSON.parse(rec.payloadJson) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export default function FitnessAssessmentPanel({
  member,
  actorName,
  canEdit,
  latestRecord,
  busy,
  onAction,
}: FitnessAssessmentPanelProps) {
  const init = parseRecord(latestRecord);
  const age = calculateAgeFromDob(member.dob);
  const isFemale = member.gender.trim().toLowerCase() === 'female';

  const [tab, setTab] = useState<CategoryTab>('composition');
  const [assessmentDate, setAssessmentDate] = useState(new Date().toISOString().slice(0, 10));

  // A. Body Composition
  const [heightCm, setHeightCm] = useState(String(init.heightCm ?? (isFemale ? 164 : 176)));
  const [weightKg, setWeightKg] = useState(
    String(init.weightKg ?? (member.weightKg > 0 ? member.weightKg : '')),
  );
  const [abdomenCm, setAbdomenCm] = useState(String(init.abdomenCm ?? ''));
  const [iliacCm, setIliacCm] = useState(String(init.iliacCm ?? ''));
  const [waistCm, setWaistCm] = useState(String(init.waistCm ?? ''));
  const [hipsCm, setHipsCm] = useState(String(init.hipsCm ?? ''));
  const [bodyFatMethod, setBodyFatMethod] = useState<string>(
    String(init.bodyFatMethod ?? BODY_FAT_METHODS[0]),
  );
  const [sf1, setSf1] = useState(String(init.skinfoldSite1 ?? ''));
  const [sf2, setSf2] = useState(String(init.skinfoldSite2 ?? ''));
  const [sf3, setSf3] = useState(String(init.skinfoldSite3 ?? ''));
  const [manualBf, setManualBf] = useState(
    String(init.bodyFatPct ?? (member.bodyFatPct > 0 ? member.bodyFatPct : '')),
  );

  // B & C. Heart Rate & Blood Pressure
  const [restingHrBpm, setRestingHrBpm] = useState(String(init.restingHrBpm ?? ''));
  const [exerciseHrBpm, setExerciseHrBpm] = useState(String(init.exerciseHrBpm ?? ''));
  const [systolicBp, setSystolicBp] = useState(String(init.systolicBp ?? ''));
  const [diastolicBp, setDiastolicBp] = useState(String(init.diastolicBp ?? ''));

  // D. Ventilatory Threshold (Talk Test)
  const [vtPreHr, setVtPreHr] = useState(String(init.vtPreHr ?? ''));
  const [vtPreBp, setVtPreBp] = useState(String(init.vtPreBp ?? ''));
  const [vt1HrBpm, setVt1HrBpm] = useState(String(init.vt1HrBpm ?? ''));
  const [vtStages, setVtStages] = useState<TalkTestStage[]>(
    Array.isArray(init.vtStages)
      ? (init.vtStages as TalkTestStage[])
      : [
          { stage: 1, speed: '5.0', incline: '1%', hr: '', rpe: '9', discomfort: 'Comfortable conversation' },
          { stage: 2, speed: '6.0', incline: '2%', hr: '', rpe: '12', discomfort: 'Slight breathiness' },
          { stage: 3, speed: '6.5', incline: '3%', hr: '', rpe: '14', discomfort: 'Short phrases only (VT1)' },
        ],
  );

  // E. Balke & Ware Treadmill Test
  const [balkePreHr, setBalkePreHr] = useState(String(init.balkePreHr ?? ''));
  const [balkeCompletionMin, setBalkeCompletionMin] = useState(
    String(init.balkeCompletionMin ?? ''),
  );
  const [balkeRows, setBalkeRows] = useState<BalkeRow[]>(
    Array.isArray(init.balkeRows)
      ? (init.balkeRows as BalkeRow[])
      : [
          { minute: 1, hr: '', rpe: '', bp: '' },
          { minute: 2, hr: '', rpe: '', bp: '' },
          { minute: 3, hr: '', rpe: '', bp: '' },
          { minute: 4, hr: '', rpe: '', bp: '' },
        ],
  );

  // F. Rockport Fitness Walking Test (1 Mile)
  const [rockportWalkMin, setRockportWalkMin] = useState(String(init.rockportWalkMin ?? ''));
  const [rockportHrBpm, setRockportHrBpm] = useState(String(init.rockportHrBpm ?? ''));
  const [rockportRpe, setRockportRpe] = useState(String(init.rockportRpe ?? ''));
  const [rockportWeather, setRockportWeather] = useState(String(init.rockportWeather ?? ''));
  const [rockportLocation, setRockportLocation] = useState(String(init.rockportLocation ?? ''));
  const [rockportSurface, setRockportSurface] = useState(String(init.rockportSurface ?? 'Track / Flat Road'));

  // G. McGill's Torso Muscular Endurance + handwritten Pushups/Back Extension/Pulls
  const [flexorSec, setFlexorSec] = useState(String(init.flexorSec ?? ''));
  const [extensorSec, setExtensorSec] = useState(String(init.extensorSec ?? ''));
  const [sideBridgeRightSec, setSideBridgeRightSec] = useState(String(init.sideBridgeRightSec ?? ''));
  const [sideBridgeLeftSec, setSideBridgeLeftSec] = useState(String(init.sideBridgeLeftSec ?? ''));
  const [pushupDeg, setPushupDeg] = useState(String(init.pushupDeg ?? ''));
  const [pushupReps, setPushupReps] = useState(String(init.pushupReps ?? ''));
  const [backExtReps, setBackExtReps] = useState(String(init.backExtReps ?? ''));
  const [pullPctWeight, setPullPctWeight] = useState(String(init.pullPctWeight ?? ''));
  const [pullReps, setPullReps] = useState(String(init.pullReps ?? ''));

  // H, I, J. Squat, Plank, Overhead Reach
  const [squatDepthDeg, setSquatDepthDeg] = useState(String(init.squatDepthDeg ?? ''));
  const [squatReps, setSquatReps] = useState(String(init.squatReps ?? ''));
  const [squatMuscles, setSquatMuscles] = useState(String(init.squatMuscles ?? ''));
  const [squatKneeAlignment, setSquatKneeAlignment] = useState(String(init.squatKneeAlignment ?? ''));
  const [plankSec, setPlankSec] = useState(String(init.plankSec ?? ''));
  const [plankMuscles, setPlankMuscles] = useState(String(init.plankMuscles ?? ''));
  const [overheadThumbsTouch, setOverheadThumbsTouch] = useState(String(init.overheadThumbsTouch ?? 'Yes'));
  const [overheadArchesBack, setOverheadArchesBack] = useState(String(init.overheadArchesBack ?? 'No'));
  const [shoulderFlexibility, setShoulderFlexibility] = useState(String(init.shoulderFlexibility ?? 'Adequate'));

  // K, L, M. Static Postural, Stork-Stand, Sharpened Romberg
  const [posturalNotes, setPosturalNotes] = useState(String(init.posturalNotes ?? ''));
  const [storkStandSec, setStorkStandSec] = useState(String(init.storkStandSec ?? ''));
  const [storkStopReason, setStorkStopReason] = useState(String(init.storkStopReason ?? ''));
  const [storkRating, setStorkRating] = useState(String(init.storkRating ?? ''));
  const [rombergSec, setRombergSec] = useState(String(init.rombergSec ?? ''));
  const [rombergStopReason, setRombergStopReason] = useState(String(init.rombergStopReason ?? ''));

  const [trainerNotes, setTrainerNotes] = useState(latestRecord?.trainerNotes ?? '');
  const [trainerSignature, setTrainerSignature] = useState(actorName || '');

  // Live deterministic calculations
  const hNum = Number(heightCm) || 0;
  const wNum = Number(weightKg) || 0;
  const bmi = calculateAssessmentBmi(wNum, hNum);
  const bmrKcal = calculateMifflinBmr({ weightKg: wNum, heightCm: hNum, age, gender: member.gender });
  const waistHipRatio = calculateWaistToHipRatio(Number(waistCm) || 0, Number(hipsCm) || 0);
  const skinfoldTotal = calculateSkinfoldTotal([Number(sf1) || 0, Number(sf2) || 0, Number(sf3) || 0]);
  const estimatedBf = estimateBodyFatJacksonPollock3({
    gender: member.gender,
    age,
    sumMm: skinfoldTotal,
    method: bodyFatMethod,
  });
  const effectiveBf =
    bodyFatMethod === 'Jackson-Pollock 3-Site' && estimatedBf !== null
      ? estimatedBf
      : Number(manualBf) || null;

  const targetHr85 = estimateSubmaxTargetHr(age);
  const balkeVo2Max = calculateBalkeVo2Max({
    gender: member.gender,
    completionMinutes: Number(balkeCompletionMin) || 0,
  });
  const balkeMets = calculateMets(balkeVo2Max);
  const rockportVo2Max = calculateRockportVo2Max({
    gender: member.gender,
    weightKg: wNum,
    age,
    walkMinutes: Number(rockportWalkMin) || 0,
    heartRateBpm: Number(rockportHrBpm) || 0,
  });
  const rockportRating = rateCardioPerformance({
    gender: member.gender,
    age,
    vo2Max: rockportVo2Max,
  });
  const mcgillRatios = calculateMcGillRatios({
    flexorSec: Number(flexorSec) || 0,
    extensorSec: Number(extensorSec) || 0,
    rightBridgeSec: Number(sideBridgeRightSec) || 0,
    leftBridgeSec: Number(sideBridgeLeftSec) || 0,
  });

  async function handleSaveSnapshot() {
    if (!canEdit) return;
    await onAction(
      'save_fitness_assessment',
      {
        memberId: member.id,
        assessmentDate,
        trainerNotes: trainerNotes.trim(),
        trainerSignature: trainerSignature.trim() || actorName,
        formData: {
          heightCm: hNum || null,
          weightKg: wNum || null,
          bmi,
          bmrKcal,
          abdomenCm: Number(abdomenCm) || null,
          iliacCm: Number(iliacCm) || null,
          waistCm: Number(waistCm) || null,
          hipsCm: Number(hipsCm) || null,
          waistHipRatio,
          bodyFatMethod,
          skinfoldSite1: Number(sf1) || null,
          skinfoldSite2: Number(sf2) || null,
          skinfoldSite3: Number(sf3) || null,
          skinfoldTotal,
          bodyFatPct: effectiveBf,
          restingHrBpm: Number(restingHrBpm) || null,
          exerciseHrBpm: Number(exerciseHrBpm) || null,
          systolicBp: Number(systolicBp) || null,
          diastolicBp: Number(diastolicBp) || null,
          vtPreHr,
          vtPreBp,
          vtStages,
          vt1HrBpm: Number(vt1HrBpm) || null,
          balkePreHr,
          balkeRows,
          balkeCompletionMin: Number(balkeCompletionMin) || null,
          balkeVo2Max,
          mets: balkeMets,
          rockportWalkMin: Number(rockportWalkMin) || null,
          rockportHrBpm: Number(rockportHrBpm) || null,
          rockportRpe,
          rockportWeather,
          rockportLocation,
          rockportSurface,
          rockportVo2Max,
          rockportRating,
          flexorSec: Number(flexorSec) || null,
          extensorSec: Number(extensorSec) || null,
          sideBridgeRightSec: Number(sideBridgeRightSec) || null,
          sideBridgeLeftSec: Number(sideBridgeLeftSec) || null,
          pushupDeg,
          pushupReps,
          backExtReps,
          pullPctWeight,
          pullReps,
          squatDepthDeg: Number(squatDepthDeg) || null,
          squatReps: Number(squatReps) || null,
          squatMuscles,
          squatKneeAlignment,
          plankSec: Number(plankSec) || null,
          plankMuscles,
          overheadThumbsTouch,
          overheadArchesBack,
          shoulderFlexibility,
          posturalNotes,
          storkStandSec: Number(storkStandSec) || null,
          storkStopReason,
          storkRating,
          rombergSec: Number(rombergSec) || null,
          rombergStopReason,
        },
      },
      `New Physical Fitness Assessment snapshot saved for ${member.fullName}.`,
    );
  }

  return (
    <div className="space-y-6">
      {!canEdit && (
        <div className="flex items-center gap-2 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 text-xs text-[#525252]">
          <Lock className="h-4 w-4 shrink-0 text-[#737373]" />
          Read-only view: Physical Fitness Assessments are recorded by certified Trainers, Branch
          Managers, or Gym Admins.
        </div>
      )}

      <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-[#E5E5E5] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#737373]">
              Form 5 · Categories A–M · Saves New Versioned Progress Snapshot
            </p>
            <h3 className="mt-1 text-lg font-semibold text-black">
              Physical Fitness Assessment Results
            </h3>
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="fit-date" className="text-xs font-medium text-[#737373]">
              Test date
            </label>
            <input
              id="fit-date"
              type="date"
              disabled={!canEdit}
              value={assessmentDate}
              onChange={(e) => setAssessmentDate(e.target.value)}
              className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black disabled:bg-[#FAFAFA]"
            />
          </div>
        </div>

        {/* Category Sub-tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              { id: 'composition', label: 'A. Body Composition & BMR' },
              { id: 'cardio', label: 'B–F. HR, BP, VT1, Balke & Rockport' },
              { id: 'strength', label: 'G–J. McGill, Squat, Plank & Reach' },
              { id: 'posture_balance', label: 'K–M. Posture, Stork & Romberg' },
            ] as Array<{ id: CategoryTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === t.id
                  ? 'bg-[#2667FF] text-white'
                  : 'bg-[#FAFAFA] text-[#262626] hover:bg-[#E5E5E5]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* A. Body Composition */}
        {tab === 'composition' && (
          <div className="mt-5 space-y-5">
            <div className="grid gap-4 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-[#737373]">Auto BMI</p>
                <p className="mt-0.5 font-mono text-xl font-semibold text-black">{bmi ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs text-[#737373]">Auto BMR (Mifflin-St Jeor)</p>
                <p className="mt-0.5 font-mono text-xl font-semibold text-black">
                  {bmrKcal ? `${bmrKcal} kcal` : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#737373]">Auto Waist-to-Hip Ratio</p>
                <p className="mt-0.5 font-mono text-xl font-semibold text-black">
                  {waistHipRatio ?? '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#737373]">Body Fat %</p>
                <p className="mt-0.5 font-mono text-xl font-semibold text-[#2667FF]">
                  {effectiveBf !== null ? `${effectiveBf}%` : '—'}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#262626]">Height (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  disabled={!canEdit}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black disabled:bg-[#FAFAFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  disabled={!canEdit}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black disabled:bg-[#FAFAFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">Waist (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  disabled={!canEdit}
                  value={waistCm}
                  onChange={(e) => setWaistCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black disabled:bg-[#FAFAFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">Hips (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  disabled={!canEdit}
                  value={hipsCm}
                  onChange={(e) => setHipsCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black disabled:bg-[#FAFAFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">Abdomen (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  disabled={!canEdit}
                  value={abdomenCm}
                  onChange={(e) => setAbdomenCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black disabled:bg-[#FAFAFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">Iliac (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  disabled={!canEdit}
                  value={iliacCm}
                  onChange={(e) => setIliacCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black disabled:bg-[#FAFAFA]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#262626]">
                  Configurable Body-Fat Method
                </label>
                <select
                  disabled={!canEdit}
                  value={bodyFatMethod}
                  onChange={(e) => setBodyFatMethod(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black disabled:bg-[#FAFAFA]"
                >
                  {BODY_FAT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {bodyFatMethod === 'Jackson-Pollock 3-Site' ? (
              <div className="grid gap-4 rounded-xl border border-[#E5E5E5] p-4 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-[#262626]">
                    {isFemale ? 'Triceps (mm)' : 'Chest (mm)'}
                  </label>
                  <input
                    type="number"
                    disabled={!canEdit}
                    value={sf1}
                    onChange={(e) => setSf1(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#262626]">
                    {isFemale ? 'Suprailium (mm)' : 'Abdomen (mm)'}
                  </label>
                  <input
                    type="number"
                    disabled={!canEdit}
                    value={sf2}
                    onChange={(e) => setSf2(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#262626]">Thigh (mm)</label>
                  <input
                    type="number"
                    disabled={!canEdit}
                    value={sf3}
                    onChange={(e) => setSf3(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black"
                  />
                </div>
                <div>
                  <p className="text-xs font-medium text-[#737373]">Total Skinfold</p>
                  <p className="mt-2 font-mono text-sm font-semibold text-black">{skinfoldTotal} mm</p>
                </div>
              </div>
            ) : (
              <div className="max-w-xs">
                <label className="block text-xs font-medium text-[#262626]">
                  Manual / InBody Body Fat (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  disabled={!canEdit}
                  value={manualBf}
                  onChange={(e) => setManualBf(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black"
                />
              </div>
            )}
          </div>
        )}

        {/* B–F. Cardio & Vitals */}
        {tab === 'cardio' && (
          <div className="mt-5 space-y-6">
            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#262626]">B. Resting HR (bpm)</label>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={restingHrBpm}
                  onChange={(e) => setRestingHrBpm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">B. Exercise HR (bpm)</label>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={exerciseHrBpm}
                  onChange={(e) => setExerciseHrBpm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">C. Systolic BP (mmHg)</label>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={systolicBp}
                  onChange={(e) => setSystolicBp(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">C. Diastolic BP (mmHg)</label>
                <input
                  type="number"
                  disabled={!canEdit}
                  value={diastolicBp}
                  onChange={(e) => setDiastolicBp(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-sm text-black"
                />
              </div>
            </div>

            {/* D. Talk Test */}
            <div className="rounded-xl border border-[#E5E5E5] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-black">
                  D. Ventilatory Threshold Test (Talk Test — Treadmill)
                </h4>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      setVtStages((prev) => [
                        ...prev,
                        { stage: prev.length + 1, speed: '', incline: '', hr: '', rpe: '', discomfort: '' },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2667FF] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add stage
                  </button>
                )}
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Pre-exercise HR (bpm)"
                  disabled={!canEdit}
                  value={vtPreHr}
                  onChange={(e) => setVtPreHr(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="text"
                  placeholder="Pre-exercise BP (mmHg)"
                  disabled={!canEdit}
                  value={vtPreBp}
                  onChange={(e) => setVtPreBp(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="number"
                  placeholder="VT1 HR (bpm)"
                  disabled={!canEdit}
                  value={vt1HrBpm}
                  onChange={(e) => setVt1HrBpm(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-xs text-black"
                />
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead className="text-[#737373]">
                    <tr className="border-b border-[#E5E5E5]">
                      <th className="py-1.5 pr-2">Stage</th>
                      <th className="py-1.5 pr-2">Speed</th>
                      <th className="py-1.5 pr-2">Incline</th>
                      <th className="py-1.5 pr-2">HR (bpm)</th>
                      <th className="py-1.5 pr-2">RPE</th>
                      <th className="py-1.5">Discomfort / Talk Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0F0]">
                    {vtStages.map((st, idx) => (
                      <tr key={st.stage}>
                        <td className="py-1.5 pr-2 font-mono">{st.stage}</td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={st.speed}
                            onChange={(e) =>
                              setVtStages((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, speed: e.target.value } : r)),
                              )
                            }
                            className="w-16 rounded border border-[#D4D4D4] px-2 py-1"
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={st.incline}
                            onChange={(e) =>
                              setVtStages((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, incline: e.target.value } : r)),
                              )
                            }
                            className="w-16 rounded border border-[#D4D4D4] px-2 py-1"
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={st.hr}
                            onChange={(e) =>
                              setVtStages((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, hr: e.target.value } : r)),
                              )
                            }
                            className="w-16 rounded border border-[#D4D4D4] px-2 py-1 font-mono"
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={st.rpe}
                            onChange={(e) =>
                              setVtStages((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, rpe: e.target.value } : r)),
                              )
                            }
                            className="w-14 rounded border border-[#D4D4D4] px-2 py-1 font-mono"
                          />
                        </td>
                        <td className="py-1.5">
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={st.discomfort}
                            onChange={(e) =>
                              setVtStages((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, discomfort: e.target.value } : r)),
                              )
                            }
                            className="w-full rounded border border-[#D4D4D4] px-2 py-1"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* E. Balke & Ware */}
            <div className="rounded-xl border border-[#E5E5E5] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-black">
                  E. Balke &amp; Ware Treadmill Exercise Test
                </h4>
                <span className="font-mono text-xs text-[#737373]">
                  85% Target HR: {targetHr85 ?? '—'} bpm · VO2max: {balkeVo2Max ?? '—'} · METs: {balkeMets ?? '—'}
                </span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Pre-exercise HR (bpm)"
                  disabled={!canEdit}
                  value={balkePreHr}
                  onChange={(e) => setBalkePreHr(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="Completion time (minutes)"
                  disabled={!canEdit}
                  value={balkeCompletionMin}
                  onChange={(e) => setBalkeCompletionMin(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-xs text-black"
                />
                {canEdit && (
                  <button
                    type="button"
                    disabled={balkeRows.length >= 16}
                    onClick={() =>
                      setBalkeRows((prev) => [
                        ...prev,
                        { minute: prev.length + 1, hr: '', rpe: '', bp: '' },
                      ])
                    }
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs font-medium text-black hover:bg-[#FAFAFA] disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add minute row (max 16)
                  </button>
                )}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {balkeRows.map((row, idx) => (
                  <div key={row.minute} className="flex items-center gap-1.5 rounded border border-[#E5E5E5] p-2 text-xs">
                    <span className="w-8 font-mono text-[#737373]">M{row.minute}</span>
                    <input
                      type="text"
                      placeholder="HR"
                      disabled={!canEdit}
                      value={row.hr}
                      onChange={(e) =>
                        setBalkeRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, hr: e.target.value } : r)),
                        )
                      }
                      className="w-12 rounded border border-[#D4D4D4] px-1.5 py-1 font-mono"
                    />
                    <input
                      type="text"
                      placeholder="RPE"
                      disabled={!canEdit}
                      value={row.rpe}
                      onChange={(e) =>
                        setBalkeRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, rpe: e.target.value } : r)),
                        )
                      }
                      className="w-12 rounded border border-[#D4D4D4] px-1.5 py-1 font-mono"
                    />
                    <input
                      type="text"
                      placeholder="BP"
                      disabled={!canEdit}
                      value={row.bp}
                      onChange={(e) =>
                        setBalkeRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, bp: e.target.value } : r)),
                        )
                      }
                      className="w-16 rounded border border-[#D4D4D4] px-1.5 py-1 font-mono"
                    />
                    {canEdit && balkeRows.length > 1 && idx === balkeRows.length - 1 && (
                      <button
                        type="button"
                        aria-label="Remove last minute row"
                        onClick={() => setBalkeRows((prev) => prev.slice(0, -1))}
                        className="text-[#737373] hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* F. Rockport 1-Mile Walk */}
            <div className="rounded-xl border border-[#E5E5E5] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-black">
                  F. Rockport Fitness Walking Test (1 Mile)
                </h4>
                <span className="font-mono text-xs text-[#2667FF]">
                  VO2max: {rockportVo2Max ?? '—'} mL/kg/min · Rating: {rockportRating}
                </span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <input
                  type="number"
                  step="0.01"
                  placeholder="1-mile time (min)"
                  disabled={!canEdit}
                  value={rockportWalkMin}
                  onChange={(e) => setRockportWalkMin(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-xs text-black"
                />
                <input
                  type="number"
                  placeholder="Steady-state HR"
                  disabled={!canEdit}
                  value={rockportHrBpm}
                  onChange={(e) => setRockportHrBpm(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-xs text-black"
                />
                <input
                  type="text"
                  placeholder="RPE"
                  disabled={!canEdit}
                  value={rockportRpe}
                  onChange={(e) => setRockportRpe(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="text"
                  placeholder="Weather"
                  disabled={!canEdit}
                  value={rockportWeather}
                  onChange={(e) => setRockportWeather(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="text"
                  placeholder="Location"
                  disabled={!canEdit}
                  value={rockportLocation}
                  onChange={(e) => setRockportLocation(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="text"
                  placeholder="Surface area"
                  disabled={!canEdit}
                  value={rockportSurface}
                  onChange={(e) => setRockportSurface(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
              </div>
            </div>
          </div>
        )}

        {/* G–J. McGill, Squat, Plank, Overhead Reach */}
        {tab === 'strength' && (
          <div className="mt-5 space-y-6">
            <div className="rounded-xl border border-[#E5E5E5] p-4">
              <h4 className="text-sm font-semibold text-black">
                G. McGill&apos;s Torso Muscular Endurance Test Battery
              </h4>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <input
                  type="number"
                  placeholder="Trunk flexor (sec)"
                  disabled={!canEdit}
                  value={flexorSec}
                  onChange={(e) => setFlexorSec(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-xs text-black"
                />
                <input
                  type="number"
                  placeholder="Trunk extensor (sec)"
                  disabled={!canEdit}
                  value={extensorSec}
                  onChange={(e) => setExtensorSec(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-xs text-black"
                />
                <input
                  type="number"
                  placeholder="Right bridge (sec)"
                  disabled={!canEdit}
                  value={sideBridgeRightSec}
                  onChange={(e) => setSideBridgeRightSec(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-xs text-black"
                />
                <input
                  type="number"
                  placeholder="Left bridge (sec)"
                  disabled={!canEdit}
                  value={sideBridgeLeftSec}
                  onChange={(e) => setSideBridgeLeftSec(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-xs text-black"
                />
              </div>
              <div className="mt-3 grid gap-2 rounded-lg bg-[#FAFAFA] p-3 font-mono text-xs text-[#262626] sm:grid-cols-4">
                <span>Flex/Ext: {mcgillRatios.flexionExtensionRatio ?? '—'}</span>
                <span>R/L Bridge: {mcgillRatios.rightLeftBridgeRatio ?? '—'}</span>
                <span>R/Ext: {mcgillRatios.sideBridgeRightExtensionRatio ?? '—'}</span>
                <span>L/Ext: {mcgillRatios.sideBridgeLeftExtensionRatio ?? '—'}</span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-5">
                <input
                  type="text"
                  placeholder="Pushups depth (deg)"
                  disabled={!canEdit}
                  value={pushupDeg}
                  onChange={(e) => setPushupDeg(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="text"
                  placeholder="Pushups reps"
                  disabled={!canEdit}
                  value={pushupReps}
                  onChange={(e) => setPushupReps(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="text"
                  placeholder="Back extension reps"
                  disabled={!canEdit}
                  value={backExtReps}
                  onChange={(e) => setBackExtReps(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="text"
                  placeholder="Pulls % weight"
                  disabled={!canEdit}
                  value={pullPctWeight}
                  onChange={(e) => setPullPctWeight(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="text"
                  placeholder="Pulls reps"
                  disabled={!canEdit}
                  value={pullReps}
                  onChange={(e) => setPullReps(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-xl border border-[#E5E5E5] p-4 space-y-2.5">
                <h4 className="text-sm font-semibold text-black">H. Modified Body-Weight Squat</h4>
                <input
                  type="number"
                  placeholder="Depth (degrees)"
                  disabled={!canEdit}
                  value={squatDepthDeg}
                  onChange={(e) => setSquatDepthDeg(e.target.value)}
                  className="w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="number"
                  placeholder="Repetitions"
                  disabled={!canEdit}
                  value={squatReps}
                  onChange={(e) => setSquatReps(e.target.value)}
                  className="w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="text"
                  placeholder="Where muscles felt most"
                  disabled={!canEdit}
                  value={squatMuscles}
                  onChange={(e) => setSquatMuscles(e.target.value)}
                  className="w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
                <input
                  type="text"
                  placeholder="Knee alignment (anterior view)"
                  disabled={!canEdit}
                  value={squatKneeAlignment}
                  onChange={(e) => setSquatKneeAlignment(e.target.value)}
                  className="w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
              </div>
              <div className="rounded-xl border border-[#E5E5E5] p-4 space-y-2.5">
                <h4 className="text-sm font-semibold text-black">I. Front Plank</h4>
                <input
                  type="number"
                  placeholder="Time to completion (sec)"
                  disabled={!canEdit}
                  value={plankSec}
                  onChange={(e) => setPlankSec(e.target.value)}
                  className="w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-xs text-black"
                />
                <input
                  type="text"
                  placeholder="Where muscles felt most"
                  disabled={!canEdit}
                  value={plankMuscles}
                  onChange={(e) => setPlankMuscles(e.target.value)}
                  className="w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
                />
              </div>
              <div className="rounded-xl border border-[#E5E5E5] p-4 space-y-2.5">
                <h4 className="text-sm font-semibold text-black">J. Overhead Reach</h4>
                <select
                  disabled={!canEdit}
                  value={overheadThumbsTouch}
                  onChange={(e) => setOverheadThumbsTouch(e.target.value)}
                  className="w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs text-black"
                >
                  <option value="Yes">Thumbs touch floor: Yes</option>
                  <option value="No">Thumbs touch floor: No</option>
                </select>
                <select
                  disabled={!canEdit}
                  value={overheadArchesBack}
                  onChange={(e) => setOverheadArchesBack(e.target.value)}
                  className="w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs text-black"
                >
                  <option value="No">Arches back: No</option>
                  <option value="Yes">Arches back: Yes</option>
                </select>
                <select
                  disabled={!canEdit}
                  value={shoulderFlexibility}
                  onChange={(e) => setShoulderFlexibility(e.target.value)}
                  className="w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-xs text-black"
                >
                  <option value="Adequate">Shoulder flexibility: Adequate</option>
                  <option value="Inadequate">Shoulder flexibility: Inadequate</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* K–M. Posture & Balance */}
        {tab === 'posture_balance' && (
          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            <div className="rounded-xl border border-[#E5E5E5] p-4 space-y-2.5">
              <h4 className="text-sm font-semibold text-black">K. Static Postural Assessment</h4>
              <textarea
                rows={4}
                disabled={!canEdit}
                value={posturalNotes}
                onChange={(e) => setPosturalNotes(e.target.value)}
                placeholder="Posture observations, deviations, and identified concerns..."
                className="w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-xs text-black"
              />
            </div>
            <div className="rounded-xl border border-[#E5E5E5] p-4 space-y-2.5">
              <h4 className="text-sm font-semibold text-black">L. Stork-Stand Balance Test</h4>
              <input
                type="number"
                placeholder="Time to completion (sec)"
                disabled={!canEdit}
                value={storkStandSec}
                onChange={(e) => setStorkStandSec(e.target.value)}
                className="w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-xs text-black"
              />
              <input
                type="text"
                placeholder="Reason for stopping"
                disabled={!canEdit}
                value={storkStopReason}
                onChange={(e) => setStorkStopReason(e.target.value)}
                className="w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
              />
              <input
                type="text"
                placeholder="Performance rating"
                disabled={!canEdit}
                value={storkRating}
                onChange={(e) => setStorkRating(e.target.value)}
                className="w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
              />
            </div>
            <div className="rounded-xl border border-[#E5E5E5] p-4 space-y-2.5">
              <h4 className="text-sm font-semibold text-black">M. Sharpened Romberg Test</h4>
              <input
                type="number"
                placeholder="Time to completion (sec)"
                disabled={!canEdit}
                value={rombergSec}
                onChange={(e) => setRombergSec(e.target.value)}
                className="w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 font-mono text-xs text-black"
              />
              <input
                type="text"
                placeholder="Reason for stopping"
                disabled={!canEdit}
                value={rombergStopReason}
                onChange={(e) => setRombergStopReason(e.target.value)}
                className="w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-xs text-black"
              />
            </div>
          </div>
        )}

        {/* Trainer notes & Save */}
        <div className="mt-6 border-t border-[#E5E5E5] pt-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#262626]">
                Trainer summary &amp; next checkpoint notes
              </label>
              <textarea
                rows={2}
                disabled={!canEdit}
                value={trainerNotes}
                onChange={(e) => setTrainerNotes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black disabled:bg-[#FAFAFA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#262626]">
                Trainer verification signature
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={trainerSignature}
                onChange={(e) => setTrainerSignature(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black disabled:bg-[#FAFAFA]"
              />
            </div>
          </div>

          {canEdit && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveSnapshot}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2667FF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0550AE] disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                Save Fitness Assessment Snapshot (New Version)
              </button>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#737373]">
                <Activity className="h-3.5 w-3.5" />
                Updates historical comparison &amp; member weight/BF%
              </span>
            </div>
          )}
          <p className="mt-3 text-xs text-[#737373]">{CLINICAL_DISCLAIMER}</p>
        </div>
      </div>
    </div>
  );
}
