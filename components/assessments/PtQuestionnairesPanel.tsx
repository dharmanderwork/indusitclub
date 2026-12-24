'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ClipboardList,
  Lock,
  Save,
  Send,
  Stethoscope,
} from 'lucide-react';
import {
  AGE_RANGE_KEYS,
  BODY_AREAS_PAIN,
  CLINICAL_DISCLAIMER,
  EXERCISE_INTERESTS,
  FAMILY_HISTORY_CONDITIONS,
  FITNESS_GOALS_RANKING,
  MEDICAL_CONDITIONS_LIST,
  MUSCULOSKELETAL_QUESTIONS,
} from '@/lib/assessment-config';
import { evaluateMusculoskeletalFlags } from '@/lib/assessment-calc';
import type { AssessmentRecord, MemberRecord, UserRole } from '@/lib/types';

interface PtQuestionnairesPanelProps {
  member: MemberRecord;
  isPtClient: boolean;
  role: UserRole;
  actorName: string;
  canEdit?: boolean;
  lockReason?: string;
  canReview: boolean;
  records: AssessmentRecord[];
  busy: boolean;
  onAction: (action: string, payload: Record<string, unknown>, message: string) => Promise<boolean>;
}

type PtSubTab = 'LIFESTYLE_HEALTH' | 'EXERCISE_ATTITUDE' | 'MUSCULOSKELETAL';

function parseJsonObject(raw?: string): Record<string, unknown> {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export default function PtQuestionnairesPanel({
  member,
  isPtClient,
  role,
  actorName,
  canEdit = true,
  lockReason,
  canReview,
  records,
  busy,
  onAction,
}: PtQuestionnairesPanelProps) {
  const [subTab, setSubTab] = useState<PtSubTab>('LIFESTYLE_HEALTH');
  const [errorMsg, setErrorMsg] = useState('');

  const latestByType = (type: PtSubTab) =>
    records.find((r) => r.assessmentType === type);

  const lsRec = latestByType('LIFESTYLE_HEALTH');
  const exRec = latestByType('EXERCISE_ATTITUDE');
  const msqRec = latestByType('MUSCULOSKELETAL');

  const lsInit = parseJsonObject(lsRec?.payloadJson);
  const exInit = parseJsonObject(exRec?.payloadJson);
  const msqInit = parseJsonObject(msqRec?.payloadJson);

  // Lifestyle & Health History state
  const [lsHealthState, setLsHealthState] = useState(String(lsInit.q1HealthState ?? 'healthy'));
  const [lsRxMeds, setLsRxMeds] = useState(String(lsInit.q2PrescriptionMeds ?? 'No'));
  const [lsRxDetails, setLsRxDetails] = useState(String(lsInit.q2MedsDetails ?? ''));
  const [lsRxInteractions, setLsRxInteractions] = useState(String(lsInit.q2Interactions ?? ''));
  const [lsOtcMeds, setLsOtcMeds] = useState(String(lsInit.q3OtcMeds ?? 'No'));
  const [lsOtcDetails, setLsOtcDetails] = useState(String(lsInit.q3OtcDetails ?? ''));
  const [lsLastVisit, setLsLastVisit] = useState(String(lsInit.q4LastPhysicianVisit ?? ''));
  const [lsCholChecked, setLsCholChecked] = useState(String(lsInit.q5CholesterolChecked ?? 'No'));
  const [lsTc, setLsTc] = useState(String(lsInit.q5TotalCholesterol ?? ''));
  const [lsHdl, setLsHdl] = useState(String(lsInit.q5Hdl ?? ''));
  const [lsLdl, setLsLdl] = useState(String(lsInit.q5Ldl ?? ''));
  const [lsTg, setLsTg] = useState(String(lsInit.q5Tg ?? ''));
  const [lsBloodSugar, setLsBloodSugar] = useState(String(lsInit.q6BloodSugarChecked ?? 'No'));
  const [lsSugarResult, setLsSugarResult] = useState(String(lsInit.q6BloodSugarResult ?? ''));
  const [lsConditions, setLsConditions] = useState<string[]>(
    Array.isArray(lsInit.q7Conditions) ? (lsInit.q7Conditions as string[]) : [],
  );
  const [lsOtherCond, setLsOtherCond] = useState(String(lsInit.q7OtherDetails ?? ''));
  const [lsFamily, setLsFamily] = useState<Record<string, string>>(
    (lsInit.q8FamilyHistory && typeof lsInit.q8FamilyHistory === 'object'
      ? (lsInit.q8FamilyHistory as Record<string, string>)
      : {}),
  );
  const [lsDietGoals, setLsDietGoals] = useState(String(lsInit.q9DietGoals ?? ''));
  const [lsWater, setLsWater] = useState(String(lsInit.q15WaterGlasses ?? '8'));
  const [lsAllergies, setLsAllergies] = useState(String(lsInit.q16FoodAllergies ?? 'No'));
  const [lsFoodPrep, setLsFoodPrep] = useState(String(lsInit.q17FoodPrep ?? 'Self'));
  const [lsDineOut, setLsDineOut] = useState(String(lsInit.q18DineOutPerWeek ?? '2'));
  const [lsStressAppetite, setLsStressAppetite] = useState(String(lsInit.q21StressAppetite ?? 'not affected'));
  const [lsAlcohol, setLsAlcohol] = useState(String(lsInit.q22Alcohol ?? 'No'));
  const [lsCaffeine, setLsCaffeine] = useState(String(lsInit.q23Caffeine ?? 'Yes'));
  const [lsTobacco, setLsTobacco] = useState(String(lsInit.q24Tobacco ?? 'No'));
  const [lsSupplements, setLsSupplements] = useState(String(lsInit.q25SupplementsDetails ?? ''));
  const [lsCardioFreq, setLsCardioFreq] = useState(String(lsInit.q26CardioFreq ?? ''));
  const [lsStrengthFreq, setLsStrengthFreq] = useState(String(lsInit.q26StrengthFreq ?? ''));
  const [lsWorkday, setLsWorkday] = useState(String(lsInit.q26WorkdayActivity ?? ''));
  const [lsInjuries, setLsInjuries] = useState(String(lsInit.q27LimitingInjuries ?? ''));
  const [lsReadiness, setLsReadiness] = useState(String(lsInit.q28ReadinessScale ?? '8'));
  const [lsWeightGoal, setLsWeightGoal] = useState(String(lsInit.q29WeightGoal ?? 'maintain weight'));

  // Exercise History & Attitude state
  const [exAgeRatings, setExAgeRatings] = useState<Record<string, string>>(
    exInit.q1AgeRatings && typeof exInit.q1AgeRatings === 'object'
      ? (exInit.q1AgeRatings as Record<string, string>)
      : { '10-20': '3', '21-30': '3', '31-40': '', '41-50': '', '51+': '' },
  );
  const [exAthlete, setExAthlete] = useState(String(exInit.q2Athlete ?? 'No'));
  const [exNegProgram, setExNegProgram] = useState(String(exInit.q3NegProgram ?? 'No'));
  const [exNegTesting, setExNegTesting] = useState(String(exInit.q4NegTesting ?? 'No'));
  const [exSelfAthletic, setExSelfAthletic] = useState(String(exInit.q5Athletic ?? '3'));
  const [exSelfCompete, setExSelfCompete] = useState(String(exInit.q5Competition ?? '3'));
  const [exSelfCardio, setExSelfCardio] = useState(String(exInit.q5Cardio ?? '3'));
  const [exSelfMuscle, setExSelfMuscle] = useState(String(exInit.q5Muscular ?? '3'));
  const [exSelfFlex, setExSelfFlex] = useState(String(exInit.q5Flexibility ?? '3'));
  const [exStickDifficulty, setExStickDifficulty] = useState(String(exInit.q6UnableToStick ?? 'No'));
  const [exMinPerDay, setExMinPerDay] = useState(String(exInit.q7MinutesPerDay ?? '45'));
  const [exDaysPerWeek, setExDaysPerWeek] = useState(String(exInit.q7DaysPerWeek ?? '4'));
  const [exRpe, setExRpe] = useState(String(exInit.q8Rpe ?? 'Somewhat hard'));
  const [exPast6m, setExPast6m] = useState(String(exInit.q10Past6Months ?? ''));
  const [exInterests, setExInterests] = useState<string[]>(
    Array.isArray(exInit.q14Interests) ? (exInit.q14Interests as string[]) : ['Strength training'],
  );
  const [exGoalRanks, setExGoalRanks] = useState<Record<string, string>>(
    exInit.q15GoalRanks && typeof exInit.q15GoalRanks === 'object'
      ? (exInit.q15GoalRanks as Record<string, string>)
      : { a: '7', b: '8', c: '7', g: '9', h: '8' },
  );
  const [exWeightChange, setExWeightChange] = useState(String(exInit.q16WeightChange ?? '0'));

  // Musculoskeletal 13 FrameWork Qs state
  const [msqAnswers, setMsqAnswers] = useState<Record<string, string>>(
    msqInit.answers && typeof msqInit.answers === 'object'
      ? (msqInit.answers as Record<string, string>)
      : {},
  );
  const [msq3Explain, setMsq3Explain] = useState(String(msqInit.msq3Explain ?? ''));
  const [painArea, setPainArea] = useState(String(msqInit.painArea ?? ''));
  const [painSeverity, setPainSeverity] = useState(String(msqInit.painSeverity ?? '0'));
  const [painDuration, setPainDuration] = useState(String(msqInit.painDuration ?? ''));
  const [painFrequency, setPainFrequency] = useState(String(msqInit.painFrequency ?? ''));
  const [movementLimitations, setMovementLimitations] = useState(
    String(msqInit.movementLimitations ?? ''),
  );

  // Common Signature & Trainer Observations
  const activeRec = latestByType(subTab);
  const [clientSignature, setClientSignature] = useState(
    activeRec?.clientSignature || member.fullName,
  );
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [obsNotes, setObsNotes] = useState(activeRec?.trainerNotes ?? '');
  const [cautionExercises, setCautionExercises] = useState(
    String(parseJsonObject(activeRec?.payloadJson).cautionExercises ?? ''),
  );
  const [referralFlag, setReferralFlag] = useState(
    Boolean(parseJsonObject(activeRec?.payloadJson).referralRecommended),
  );

  const msqEval = evaluateMusculoskeletalFlags(msqAnswers);

  if (!isPtClient && role === 'member') {
    return (
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-8 text-center">
        <Lock className="mx-auto h-7 w-7 text-[#737373]" />
        <h3 className="mt-3 text-base font-semibold text-black">
          Personal Training (PT) Client Access Required
        </h3>
        <p className="mx-auto mt-1 max-w-md text-sm text-[#737373]">
          The Lifestyle &amp; Health History, Exercise Attitude, and Musculoskeletal Health
          questionnaires are unlocked for members enrolled in a Personal Training package. Contact
          front desk to activate a PT plan.
        </p>
      </div>
    );
  }

  function toggleArrayValue(list: string[], value: string, setter: (next: string[]) => void) {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  async function handleSubmitForm(isSubmit: boolean) {
    setErrorMsg('');
    if (isSubmit && !clientSignature.trim()) {
      setErrorMsg('Please enter the client signature (full name) before submitting.');
      return;
    }

    let formData: Record<string, unknown> = {};
    if (subTab === 'LIFESTYLE_HEALTH') {
      formData = {
        q1HealthState: lsHealthState,
        q2PrescriptionMeds: lsRxMeds,
        q2MedsDetails: lsRxDetails,
        q2Interactions: lsRxInteractions,
        q3OtcMeds: lsOtcMeds,
        q3OtcDetails: lsOtcDetails,
        q4LastPhysicianVisit: lsLastVisit,
        q5CholesterolChecked: lsCholChecked,
        q5TotalCholesterol: lsTc,
        q5Hdl: lsHdl,
        q5Ldl: lsLdl,
        q5Tg: lsTg,
        q6BloodSugarChecked: lsBloodSugar,
        q6BloodSugarResult: lsSugarResult,
        q7Conditions: lsConditions,
        q7OtherDetails: lsOtherCond,
        q8FamilyHistory: lsFamily,
        q9DietGoals: lsDietGoals,
        q15WaterGlasses: lsWater,
        q16FoodAllergies: lsAllergies,
        q17FoodPrep: lsFoodPrep,
        q18DineOutPerWeek: lsDineOut,
        q21StressAppetite: lsStressAppetite,
        q22Alcohol: lsAlcohol,
        q23Caffeine: lsCaffeine,
        q24Tobacco: lsTobacco,
        q25SupplementsDetails: lsSupplements,
        q26CardioFreq: lsCardioFreq,
        q26StrengthFreq: lsStrengthFreq,
        q26WorkdayActivity: lsWorkday,
        q27LimitingInjuries: lsInjuries,
        q28ReadinessScale: lsReadiness,
        q29WeightGoal: lsWeightGoal,
      };
    } else if (subTab === 'EXERCISE_ATTITUDE') {
      formData = {
        q1AgeRatings: exAgeRatings,
        q2Athlete: exAthlete,
        q3NegProgram: exNegProgram,
        q4NegTesting: exNegTesting,
        q5Athletic: exSelfAthletic,
        q5Competition: exSelfCompete,
        q5Cardio: exSelfCardio,
        q5Muscular: exSelfMuscle,
        q5Flexibility: exSelfFlex,
        q6UnableToStick: exStickDifficulty,
        q7MinutesPerDay: exMinPerDay,
        q7DaysPerWeek: exDaysPerWeek,
        q8Rpe: exRpe,
        q10Past6Months: exPast6m,
        q14Interests: exInterests,
        q15GoalRanks: exGoalRanks,
        q16WeightChange: exWeightChange,
      };
    } else {
      formData = {
        answers: msqAnswers,
        msq3Explain,
        painArea,
        painSeverity,
        painDuration,
        painFrequency,
        movementLimitations,
      };
    }

    await onAction(
      isSubmit ? 'submit_assessment' : 'save_assessment_draft',
      {
        memberId: member.id,
        assessmentType: subTab,
        assessmentDate: new Date().toISOString().slice(0, 10),
        formData,
        clientSignature: clientSignature.trim(),
        consentAccepted,
      },
      isSubmit
        ? 'PT questionnaire submitted for trainer review.'
        : 'PT questionnaire draft saved.',
    );
  }

  async function handleSaveObservations() {
    if (!activeRec) {
      setErrorMsg('Submit or save the questionnaire first before adding trainer observations.');
      return;
    }
    setErrorMsg('');
    await onAction(
      'save_trainer_observation',
      {
        assessmentId: activeRec.id,
        trainerNotes: obsNotes,
        cautionExercises,
        movementLimitations,
        referralRecommended: referralFlag,
        trainerSignature: actorName,
      },
      'Trainer observations saved without modifying trainee responses.',
    );
  }

  return (
    <div className="space-y-6">
      {!isPtClient && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>
            {member.fullName} does not currently have an active PT package. Staff can preview and
            prepare forms, while member self-fill remains locked until PT enrollment.
          </span>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E5E5] pb-3">
        {(
          [
            { id: 'LIFESTYLE_HEALTH', label: 'Lifestyle & Health History (Q1–35)' },
            { id: 'EXERCISE_ATTITUDE', label: 'Exercise History & Attitude (Q1–16)' },
            { id: 'MUSCULOSKELETAL', label: 'Musculoskeletal Health (13 FrameWork Qs)' },
          ] as Array<{ id: PtSubTab; label: string }>
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSubTab(tab.id);
                const next = latestByType(tab.id);
                setObsNotes(next?.trainerNotes ?? '');
                setCautionExercises(String(parseJsonObject(next?.payloadJson).cautionExercises ?? ''));
                setReferralFlag(Boolean(parseJsonObject(next?.payloadJson).referralRecommended));
              }}
              className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                active
                  ? 'bg-[#2667FF] text-white'
                  : 'bg-[#FAFAFA] text-[#262626] hover:bg-[#E5E5E5]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Questionnaire Content */}
      <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] pb-4">
          <div>
            <h3 className="text-[17px] font-semibold text-black flex items-center gap-2">
              {subTab === 'LIFESTYLE_HEALTH' && 'Lifestyle & Health'}
              {subTab === 'EXERCISE_ATTITUDE' && 'Exercise History'}
              {subTab === 'MUSCULOSKELETAL' && 'Musculoskeletal'}
              {!canEdit && (
                <span className="inline-flex items-center gap-1 text-[12px] font-normal text-[#737373]">
                  <Lock className="h-3.5 w-3.5" /> Read-only
                </span>
              )}
            </h3>
            {!canEdit && (
              <p className="mt-0.5 text-[12px] text-[#737373]">
                {lockReason ?? 'Assigned PT trainer only.'}
              </p>
            )}
          </div>
          {activeRec && (
            <span className="font-mono text-[12px] text-[#737373]">
              v{activeRec.version} · {activeRec.status}
            </span>
          )}
        </div>

        <fieldset disabled={!canEdit} className="min-w-0 border-0 p-0 m-0 disabled:opacity-80">
        {/* Form 2: Lifestyle & Health History */}
        {subTab === 'LIFESTYLE_HEALTH' && (
          <div className="mt-5 space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#262626]">
                  1. Current state of health
                </label>
                <select
                  value={lsHealthState}
                  onChange={(e) => setLsHealthState(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-sm text-black"
                >
                  <option value="very well">Very well</option>
                  <option value="healthy">Healthy</option>
                  <option value="unhealthy">Unhealthy</option>
                  <option value="ill">Ill</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">
                  2. Taking prescription medication?
                </label>
                <select
                  value={lsRxMeds}
                  onChange={(e) => setLsRxMeds(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-sm text-black"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">
                  4. Last physician visit
                </label>
                <input
                  type="date"
                  value={lsLastVisit}
                  onChange={(e) => setLsLastVisit(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black"
                />
              </div>
            </div>

            {lsRxMeds === 'Yes' && (
              <div className="grid gap-4 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#262626]">
                    Which medications and why?
                  </label>
                  <input
                    type="text"
                    value={lsRxDetails}
                    onChange={(e) => setLsRxDetails(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-sm text-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#262626]">
                    Any interaction with foods or weight loss?
                  </label>
                  <input
                    type="text"
                    value={lsRxInteractions}
                    onChange={(e) => setLsRxInteractions(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-sm text-black"
                  />
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#262626]">
                  3. Over-the-counter medication?
                </label>
                <select
                  value={lsOtcMeds}
                  onChange={(e) => setLsOtcMeds(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-sm text-black"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
                {lsOtcMeds === 'Yes' && (
                  <input
                    type="text"
                    placeholder="Specify OTC meds"
                    value={lsOtcDetails}
                    onChange={(e) => setLsOtcDetails(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">
                  5. Cholesterol checked?
                </label>
                <select
                  value={lsCholChecked}
                  onChange={(e) => setLsCholChecked(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-sm text-black"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">
                  6. Blood sugar checked?
                </label>
                <select
                  value={lsBloodSugar}
                  onChange={(e) => setLsBloodSugar(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-sm text-black"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
                {lsBloodSugar === 'Yes' && (
                  <input
                    type="text"
                    placeholder="Result (e.g. 90 mg/dL)"
                    value={lsSugarResult}
                    onChange={(e) => setLsSugarResult(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                  />
                )}
              </div>
            </div>

            {lsCholChecked === 'Yes' && (
              <div className="grid gap-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4 sm:grid-cols-4">
                <input
                  type="text"
                  placeholder="Total Cholesterol"
                  value={lsTc}
                  onChange={(e) => setLsTc(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                />
                <input
                  type="text"
                  placeholder="HDL"
                  value={lsHdl}
                  onChange={(e) => setLsHdl(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                />
                <input
                  type="text"
                  placeholder="LDL"
                  value={lsLdl}
                  onChange={(e) => setLsLdl(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                />
                <input
                  type="text"
                  placeholder="TG (Triglycerides)"
                  value={lsTg}
                  onChange={(e) => setLsTg(e.target.value)}
                  className="rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                />
              </div>
            )}

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#262626]">
                7. Medical Conditions Checklist
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {MEDICAL_CONDITIONS_LIST.map((cond) => (
                  <label
                    key={cond}
                    className="flex cursor-pointer items-center gap-2 text-xs text-[#262626]"
                  >
                    <input
                      type="checkbox"
                      checked={lsConditions.includes(cond)}
                      onChange={() => toggleArrayValue(lsConditions, cond, setLsConditions)}
                      className="h-3.5 w-3.5 accent-[#2667FF]"
                    />
                    {cond}
                  </label>
                ))}
              </div>
              <input
                type="text"
                placeholder="Important notes on checked conditions / surgeries / past injuries"
                value={lsOtherCond}
                onChange={(e) => setLsOtherCond(e.target.value)}
                className="mt-3 w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black"
              />
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#262626]">
                8. Immediate Family History (relation &amp; age of diagnosis)
              </p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {FAMILY_HISTORY_CONDITIONS.map((cond) => (
                  <div key={cond}>
                    <label className="block text-xs text-[#737373]">{cond}</label>
                    <input
                      type="text"
                      placeholder="e.g. Father · age 52"
                      value={lsFamily[cond] ?? ''}
                      onChange={(e) =>
                        setLsFamily((prev) => ({ ...prev, [cond]: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 border-t border-[#E5E5E5] pt-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#262626]">9. Dietary goals</label>
                <input
                  type="text"
                  value={lsDietGoals}
                  onChange={(e) => setLsDietGoals(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">15. Water glasses/day</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={lsWater}
                  onChange={(e) => setLsWater(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">16. Food allergies?</label>
                <input
                  type="text"
                  value={lsAllergies}
                  onChange={(e) => setLsAllergies(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">17. Who prepares food?</label>
                <select
                  value={lsFoodPrep}
                  onChange={(e) => setLsFoodPrep(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                >
                  <option value="Self">Self</option>
                  <option value="Spouse">Spouse</option>
                  <option value="Parent">Parent</option>
                  <option value="Minimal preparation">Minimal preparation</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">18. Dine out / week</label>
                <input
                  type="number"
                  min={0}
                  max={21}
                  value={lsDineOut}
                  onChange={(e) => setLsDineOut(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">21. Stress appetite</label>
                <select
                  value={lsStressAppetite}
                  onChange={(e) => setLsStressAppetite(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                >
                  <option value="increased">Increased</option>
                  <option value="not affected">Not affected</option>
                  <option value="decreased">Decreased</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">22–24. Alcohol / Caffeine / Tobacco</label>
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  <select
                    aria-label="Alcohol"
                    value={lsAlcohol}
                    onChange={(e) => setLsAlcohol(e.target.value)}
                    className="rounded-lg border border-[#D4D4D4] bg-white px-2 py-1.5 text-xs text-black"
                  >
                    <option value="No">Alc: N</option>
                    <option value="Yes">Alc: Y</option>
                  </select>
                  <select
                    aria-label="Caffeine"
                    value={lsCaffeine}
                    onChange={(e) => setLsCaffeine(e.target.value)}
                    className="rounded-lg border border-[#D4D4D4] bg-white px-2 py-1.5 text-xs text-black"
                  >
                    <option value="Yes">Caf: Y</option>
                    <option value="No">Caf: N</option>
                  </select>
                  <select
                    aria-label="Tobacco"
                    value={lsTobacco}
                    onChange={(e) => setLsTobacco(e.target.value)}
                    className="rounded-lg border border-[#D4D4D4] bg-white px-2 py-1.5 text-xs text-black"
                  >
                    <option value="No">Tob: N</option>
                    <option value="Yes">Tob: Y</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">28. Readiness (1–10)</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={lsReadiness}
                  onChange={(e) => setLsReadiness(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#262626]">25. Supplements</label>
                <input
                  type="text"
                  value={lsSupplements}
                  onChange={(e) => setLsSupplements(e.target.value)}
                  placeholder="Type & amount/day"
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">26. Current cardio</label>
                <input
                  type="text"
                  value={lsCardioFreq}
                  onChange={(e) => setLsCardioFreq(e.target.value)}
                  placeholder="e.g. 30 min · 3x/wk"
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">26. Current strength</label>
                <input
                  type="text"
                  value={lsStrengthFreq}
                  onChange={(e) => setLsStrengthFreq(e.target.value)}
                  placeholder="e.g. 45 min · 3x/wk"
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">29. Weight goal</label>
                <select
                  value={lsWeightGoal}
                  onChange={(e) => setLsWeightGoal(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                >
                  <option value="lose weight">Lose weight</option>
                  <option value="gain weight">Gain weight</option>
                  <option value="maintain weight">Maintain weight</option>
                </select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <input
                type="text"
                placeholder="26. Work-day activity level description"
                value={lsWorkday}
                onChange={(e) => setLsWorkday(e.target.value)}
                className="rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black"
              />
              <input
                type="text"
                placeholder="27. Any injuries limiting physical activity?"
                value={lsInjuries}
                onChange={(e) => setLsInjuries(e.target.value)}
                className="rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black"
              />
            </div>
          </div>
        )}

        {/* Form 3: Exercise History & Attitude */}
        {subTab === 'EXERCISE_ATTITUDE' && (
          <div className="mt-5 space-y-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#262626]">
                1. Exercise Level by Age Range (1 = sedentary, 5 = very strenuous)
              </p>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {AGE_RANGE_KEYS.map((range) => (
                  <div key={range}>
                    <label className="block text-xs text-[#737373]">Age {range}</label>
                    <select
                      value={exAgeRatings[range] ?? ''}
                      onChange={(e) =>
                        setExAgeRatings((prev) => ({ ...prev, [range]: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-sm text-black"
                    >
                      <option value="">N/A</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={String(n)}>
                          {n} / 5
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#262626]">2. School/college athlete?</label>
                <select
                  value={exAthlete}
                  onChange={(e) => setExAthlete(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">3. Bad activity experience?</label>
                <select
                  value={exNegProgram}
                  onChange={(e) => setExNegProgram(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">4. Bad fitness testing exp?</label>
                <select
                  value={exNegTesting}
                  onChange={(e) => setExNegTesting(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">6. Hard to stick with plans?</label>
                <select
                  value={exStickDifficulty}
                  onChange={(e) => setExStickDifficulty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#262626]">
                5. Self-Rating (1 = lowest, 5 = highest)
              </p>
              <div className="mt-2 grid gap-3 sm:grid-cols-5">
                {[
                  { label: 'Athletic ability', val: exSelfAthletic, set: setExSelfAthletic },
                  { label: 'Competition', val: exSelfCompete, set: setExSelfCompete },
                  { label: 'Cardio capacity', val: exSelfCardio, set: setExSelfCardio },
                  { label: 'Muscular capacity', val: exSelfMuscle, set: setExSelfMuscle },
                  { label: 'Flexibility', val: exSelfFlex, set: setExSelfFlex },
                ].map((item) => (
                  <div key={item.label}>
                    <label className="block text-xs text-[#737373]">{item.label}</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={item.val}
                      onChange={(e) => item.set(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#262626]">7. Min / day available</label>
                <input
                  type="number"
                  value={exMinPerDay}
                  onChange={(e) => setExMinPerDay(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">7. Days / week</label>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={exDaysPerWeek}
                  onChange={(e) => setExDaysPerWeek(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">8. Current cardio RPE</label>
                <select
                  value={exRpe}
                  onChange={(e) => setExRpe(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                >
                  <option value="Light">Light</option>
                  <option value="Fairly light">Fairly light</option>
                  <option value="Somewhat hard">Somewhat hard</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">16. Weight change goal (+/- kg)</label>
                <input
                  type="text"
                  value={exWeightChange}
                  onChange={(e) => setExWeightChange(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                />
              </div>
            </div>

            <input
              type="text"
              placeholder="10. Other exercise, sport, or recreational activities (past 6 months / 5 years)"
              value={exPast6m}
              onChange={(e) => setExPast6m(e.target.value)}
              className="w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black"
            />

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#262626]">
                14. Types of Exercise That Interest You
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {EXERCISE_INTERESTS.map((item) => (
                  <label key={item} className="flex cursor-pointer items-center gap-2 text-xs text-[#262626]">
                    <input
                      type="checkbox"
                      checked={exInterests.includes(item)}
                      onChange={() => toggleArrayValue(exInterests, item, setExInterests)}
                      className="h-3.5 w-3.5 accent-[#2667FF]"
                    />
                    {item}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#262626]">
                15. Rank Your Goals (1 = not important, 10 = extremely important)
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {FITNESS_GOALS_RANKING.map((goal) => (
                  <div
                    key={goal.key}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E5E5] px-3 py-2"
                  >
                    <span className="text-xs text-[#262626]">
                      <span className="font-mono font-medium text-[#737373]">{goal.key}.</span>{' '}
                      {goal.label}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      aria-label={`Goal ${goal.label}`}
                      value={exGoalRanks[goal.key] ?? ''}
                      onChange={(e) =>
                        setExGoalRanks((prev) => ({ ...prev, [goal.key]: e.target.value }))
                      }
                      className="w-16 rounded border border-[#D4D4D4] px-2 py-1 text-center font-mono text-xs text-black"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Form 4: Musculoskeletal Health (13 FrameWork Questions) */}
        {subTab === 'MUSCULOSKELETAL' && (
          <div className="mt-5 space-y-5">
            {msqEval.recommendReferral && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  Question(s) <strong className="font-mono">{msqEval.flaggedNumbers.join(', ')}</strong>{' '}
                  indicate responses that may warrant evaluation by a qualified healthcare
                  professional (not a medical diagnosis).
                </span>
              </div>
            )}

            <div className="divide-y divide-[#E5E5E5] rounded-xl border border-[#E5E5E5]">
              {MUSCULOSKELETAL_QUESTIONS.map((q) => (
                <div key={q.id} className="space-y-2 p-4">
                  <p className="text-sm font-medium text-[#262626]">
                    <span className="font-mono text-xs text-[#737373]">{q.number}.</span> {q.text}
                  </p>
                  {q.subBullets && (
                    <ul className="list-disc pl-6 text-xs text-[#525252]">
                      {q.subBullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-2 flex flex-col gap-1.5 pl-1">
                    {q.options.map((opt) => (
                      <label key={opt} className="flex cursor-pointer items-center gap-2 text-xs text-black">
                        <input
                          type="radio"
                          name={q.id}
                          checked={msqAnswers[q.id] === opt}
                          onChange={() =>
                            setMsqAnswers((prev) => ({ ...prev, [q.id]: opt }))
                          }
                          className="h-3.5 w-3.5 accent-[#2667FF]"
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                  {q.hasExplainField && msqAnswers[q.id] === 'Yes' && (
                    <input
                      type="text"
                      placeholder="If yes, please explain shoulder history..."
                      value={msq3Explain}
                      onChange={(e) => setMsq3Explain(e.target.value)}
                      className="mt-2 w-full rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black"
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="grid gap-4 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#262626]">Pain body area</label>
                <select
                  value={painArea}
                  onChange={(e) => setPainArea(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                >
                  <option value="">None reported</option>
                  {BODY_AREAS_PAIN.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">Pain severity (0–10)</label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={painSeverity}
                  onChange={(e) => setPainSeverity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">Duration</label>
                <input
                  type="text"
                  value={painDuration}
                  onChange={(e) => setPainDuration(e.target.value)}
                  placeholder="e.g. 2 weeks"
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#262626]">Frequency</label>
                <input
                  type="text"
                  value={painFrequency}
                  onChange={(e) => setPainFrequency(e.target.value)}
                  placeholder="e.g. During squats"
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="block text-xs font-medium text-[#262626]">
                  Movement limitations (difficulty during daily or exercise activities)
                </label>
                <input
                  type="text"
                  value={movementLimitations}
                  onChange={(e) => setMovementLimitations(e.target.value)}
                  placeholder="e.g. Tight hips in deep squat, overhead discomfort"
                  className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-sm text-black"
                />
              </div>
            </div>
          </div>
        )}

        </fieldset>

        {/* Signature & Submit */}
        {canEdit && (
          <div className="mt-6 border-t border-black/[0.06] pt-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ptq-sig" className="block text-[12px] font-medium text-[#24292F]">
                  Trainee / trainer confirmation name
                </label>
                <input
                  id="ptq-sig"
                  type="text"
                  value={clientSignature}
                  onChange={(e) => setClientSignature(e.target.value)}
                  className="mt-1 mainline-input"
                />
              </div>
              <label className="flex items-center gap-2 pt-4 text-[12px] text-[#24292F]">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="h-4 w-4 accent-[#2667FF]"
                />
                Confirmed accurate on behalf of trainee.
              </label>
            </div>
            {errorMsg && <p className="mt-3 text-[13px] font-medium text-[#DC2626]">{errorMsg}</p>}
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSubmitForm(false)}
                className="mainline-btn-outline inline-flex h-10 items-center gap-2 rounded-[10px] px-4 text-[13px] font-medium disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                Save draft
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSubmitForm(true)}
                className="mainline-btn-primary inline-flex h-10 items-center gap-2 rounded-[10px] px-4 text-[13px] font-medium disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                Submit form
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Trainer Observations & Referral Panel (Separate from trainee answers) */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Stethoscope className="h-4 w-4 text-[#2667FF]" />
          <h4 className="text-base font-semibold text-black">
            Section D — Trainer / Consultant Observations &amp; Referral Flag
          </h4>
        </div>
        <p className="mt-1 text-xs text-[#737373]">{CLINICAL_DISCLAIMER}</p>

        {canReview ? (
          <div className="mt-4 space-y-3">
            <textarea
              rows={2}
              value={obsNotes}
              onChange={(e) => setObsNotes(e.target.value)}
              placeholder="Observation notes (e.g. mobility warm-ups, movement pattern cues)..."
              className="w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black"
            />
            <input
              type="text"
              value={cautionExercises}
              onChange={(e) => setCautionExercises(e.target.value)}
              placeholder="Exercises requiring caution or regression"
              className="w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black"
            />
            <label className="flex items-center gap-2 text-sm text-[#262626]">
              <input
                type="checkbox"
                checked={referralFlag}
                onChange={(e) => setReferralFlag(e.target.checked)}
                className="h-4 w-4 accent-[#2667FF]"
              />
              Recommend referral to qualified healthcare / physiotherapy professional
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveObservations}
              className="inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-[#262626] disabled:opacity-50"
            >
              <ClipboardList className="h-4 w-4" />
              Save Trainer Observations
            </button>
          </div>
        ) : (
          <div className="mt-3 rounded-lg bg-[#FAFAFA] p-3 text-sm text-[#525252]">
            {activeRec?.trainerNotes ? (
              <>
                <p>{activeRec.trainerNotes}</p>
                {cautionExercises && (
                  <p className="mt-1 text-xs text-[#737373]">
                    Caution exercises: {cautionExercises}
                  </p>
                )}
              </>
            ) : (
              'No trainer observations recorded yet.'
            )}
          </div>
        )}
      </div>
    </div>
  );
}
