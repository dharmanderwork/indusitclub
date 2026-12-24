'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Lock,
  Save,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import {
  CLINICAL_DISCLAIMER,
  PARQ_DECLARATION_TEXT,
  PARQ_DELAY_GUIDANCE,
  PARQ_QUESTIONS,
  PARQ_VALIDITY_NOTE,
} from '@/lib/assessment-config';
import {
  calculateAgeFromDob,
  evaluateParqSubmission,
  isMinorAge,
  type ParqAnswers,
} from '@/lib/assessment-calc';
import type {
  AssessmentRecord,
  MemberRecord,
  ParqResponseRecord,
  ParqReviewRecord,
  UserRole,
} from '@/lib/types';

interface ParqFormPanelProps {
  member: MemberRecord;
  role: UserRole;
  actorName: string;
  canEdit?: boolean;
  canReviewParq: boolean;
  records: AssessmentRecord[];
  parqResponses: ParqResponseRecord[];
  parqReviews: ParqReviewRecord[];
  busy: boolean;
  onAction: (action: string, payload: Record<string, unknown>, message: string) => Promise<boolean>;
}

const EMPTY_ANSWERS: ParqAnswers = {
  q1HeartCondition: false,
  q2ChestPainActivity: false,
  q3ChestPainRest: false,
  q4DizzinessBalance: false,
  q5BoneJoint: false,
  q6PrescriptionDrugs: false,
  q7OtherReason: false,
};

function parseParqPayload(record?: AssessmentRecord): {
  answers: ParqAnswers;
  followupQuestionNumbers: string;
  followupExplanation: string;
  furtherMedicalEvaluationRequired: boolean;
} {
  if (!record) {
    return {
      answers: { ...EMPTY_ANSWERS },
      followupQuestionNumbers: '',
      followupExplanation: '',
      furtherMedicalEvaluationRequired: false,
    };
  }
  try {
    const parsed = JSON.parse(record.payloadJson) as Record<string, unknown>;
    const raw = (parsed.answers ?? {}) as Record<string, unknown>;
    return {
      answers: {
        q1HeartCondition: Boolean(raw.q1HeartCondition),
        q2ChestPainActivity: Boolean(raw.q2ChestPainActivity),
        q3ChestPainRest: Boolean(raw.q3ChestPainRest),
        q4DizzinessBalance: Boolean(raw.q4DizzinessBalance),
        q5BoneJoint: Boolean(raw.q5BoneJoint),
        q6PrescriptionDrugs: Boolean(raw.q6PrescriptionDrugs),
        q7OtherReason: Boolean(raw.q7OtherReason),
      },
      followupQuestionNumbers: String(parsed.followupQuestionNumbers ?? ''),
      followupExplanation: String(parsed.followupExplanation ?? ''),
      furtherMedicalEvaluationRequired: Boolean(parsed.furtherMedicalEvaluationRequired),
    };
  } catch {
    return {
      answers: { ...EMPTY_ANSWERS },
      followupQuestionNumbers: '',
      followupExplanation: '',
      furtherMedicalEvaluationRequired: false,
    };
  }
}

export default function ParqFormPanel({
  member,
  role,
  actorName,
  canEdit = true,
  canReviewParq,
  records,
  parqResponses,
  parqReviews,
  busy,
  onAction,
}: ParqFormPanelProps) {
  const latestRecord = records[0];
  const initial = parseParqPayload(latestRecord);
  const age = calculateAgeFromDob(member.dob);
  const minor = isMinorAge(age);

  const [assessmentDate, setAssessmentDate] = useState(
    latestRecord?.assessmentDate ?? new Date().toISOString().slice(0, 10),
  );
  const [answers, setAnswers] = useState<ParqAnswers>(initial.answers);
  const [followupExplanation, setFollowupExplanation] = useState(initial.followupExplanation);
  const [furtherEval, setFurtherEval] = useState(initial.furtherMedicalEvaluationRequired);
  const [clientSignature, setClientSignature] = useState(
    latestRecord?.clientSignature || member.fullName,
  );
  const [witnessSignature, setWitnessSignature] = useState(latestRecord?.witnessSignature ?? '');
  const [consentAccepted, setConsentAccepted] = useState(
    Boolean(latestRecord?.consentAccepted),
  );
  const [errorMsg, setErrorMsg] = useState('');

  // Trainer / Staff Manual Review state
  const [reviewStatus, setReviewStatus] = useState('Reviewed');
  const [clearanceStatus, setClearanceStatus] = useState(
    latestRecord?.flaggedForReview ? 'Requires Medical Clearance' : 'Cleared',
  );
  const [reviewNotes, setReviewNotes] = useState('');
  const [trainerSignature, setTrainerSignature] = useState(actorName || '');

  const evalResult = evaluateParqSubmission(answers);
  const hasAnyYes = evalResult.yesCount > 0;
  const flaggedNumbersStr = evalResult.flaggedQuestions.join(', ');
  const latestSubmittedParq = records.find((r) => r.submittedAt !== null);
  const latestResponse = latestSubmittedParq
    ? parqResponses.find((r) => r.assessmentId === latestSubmittedParq.id)
    : undefined;
  const recordReviews = latestSubmittedParq
    ? parqReviews.filter((r) => r.assessmentId === latestSubmittedParq.id)
    : [];

  async function handleSave(isSubmit: boolean) {
    setErrorMsg('');
    if (isSubmit) {
      if (!consentAccepted) {
        setErrorMsg('Please accept the declaration and consent acknowledgement before submitting.');
        return;
      }
      if (!clientSignature.trim()) {
        setErrorMsg('Client signature (full name) is required to submit PAR-Q.');
        return;
      }
      if (minor && !witnessSignature.trim()) {
        setErrorMsg('Parent or guardian signature is required for members under age 18.');
        return;
      }
      if (hasAnyYes && !followupExplanation.trim()) {
        setErrorMsg('Please explain your YES response(s) in Section B before submitting.');
        return;
      }
    }

    const ok = await onAction(
      isSubmit ? 'submit_assessment' : 'save_assessment_draft',
      {
        memberId: member.id,
        assessmentType: 'PARQ',
        assessmentDate,
        formData: {
          answers,
          followupQuestionNumbers: flaggedNumbersStr,
          followupExplanation: followupExplanation.trim(),
          furtherMedicalEvaluationRequired: hasAnyYes || furtherEval,
        },
        clientSignature: clientSignature.trim(),
        witnessSignature: witnessSignature.trim(),
        consentAccepted,
      },
      isSubmit
        ? evalResult.flaggedForReview
          ? 'PAR-Q submitted and automatically flagged for medical clearance.'
          : 'PAR-Q submitted for trainer review.'
        : 'PAR-Q draft saved.',
    );
    if (!ok) {
      setErrorMsg('Could not save PAR-Q form. Please review your entries and try again.');
    }
  }

  async function handleTrainerReview() {
    if (!latestSubmittedParq) return;
    setErrorMsg('');
    if (!reviewNotes.trim()) {
      setErrorMsg('Please enter manual review notes before saving verification.');
      return;
    }
    const ok = await onAction(
      'review_parq_assessment',
      {
        assessmentId: latestSubmittedParq.id,
        status: reviewStatus,
        medicalClearanceStatus: clearanceStatus,
        reviewNotes: reviewNotes.trim(),
        trainerSignature: trainerSignature.trim() || actorName,
      },
      'PAR-Q manual review recorded. Original trainee answers preserved.',
    );
    if (ok) {
      setReviewNotes('');
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[18px] border border-black/[0.08] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-black/[0.06] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-[17px] font-semibold text-black flex items-center gap-2">
              PAR-Q Screening
              {!canEdit && (
                <span className="inline-flex items-center gap-1 text-[12px] font-normal text-[#737373]">
                  <Lock className="h-3.5 w-3.5" /> Read-only
                </span>
              )}
            </h3>
            <p className="mt-0.5 text-[12px] text-[#737373]">
              {canEdit
                ? 'Filled by trainer on behalf of the trainee.'
                : 'Completed by your trainer during onboarding.'}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <label htmlFor="parq-date" className="block text-xs font-medium text-[#737373]">
              Assessment date
            </label>
            <input
              id="parq-date"
              type="date"
              disabled={!canEdit}
              value={assessmentDate}
              onChange={(e) => setAssessmentDate(e.target.value)}
              className="mt-1 rounded-lg border border-[#D4D4D4] px-3 py-1.5 text-sm text-black focus:border-[#2667FF] focus:outline-none disabled:bg-[#FAFAFA]"
            />
          </div>
        </div>

        <fieldset disabled={!canEdit} className="min-w-0 border-0 p-0 m-0 disabled:opacity-80">
        {/* Section A */}
        <div className="mt-5">
          <h4 className="text-sm font-semibold text-black">
            Section A — Health Screening Questions (Trainee Section)
          </h4>
          <p className="mt-1 text-xs text-[#737373]">
            Read each question carefully and answer honestly. All seven responses are stored
            separately and preserved immutably upon submission.
          </p>

          <div className="mt-4 divide-y divide-[#E5E5E5] rounded-xl border border-[#E5E5E5]">
            {PARQ_QUESTIONS.map((q) => {
              const value = answers[q.key];
              return (
                <div
                  key={q.key}
                  className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                    value ? 'bg-amber-50/60' : 'bg-white'
                  }`}
                >
                  <div className="pr-4">
                    <span className="font-mono text-xs font-medium text-[#737373]">
                      Q{q.number}.
                    </span>{' '}
                    <span className="text-sm text-[#262626]">{q.text}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-4">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-black">
                      <input
                        type="radio"
                        name={q.key}
                        checked={value === true}
                        onChange={() => setAnswers((prev) => ({ ...prev, [q.key]: true }))}
                        className="h-4 w-4 accent-[#2667FF]"
                      />
                      YES
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-black">
                      <input
                        type="radio"
                        name={q.key}
                        checked={value === false}
                        onChange={() => setAnswers((prev) => ({ ...prev, [q.key]: false }))}
                        className="h-4 w-4 accent-[#2667FF]"
                      />
                      NO
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live screening guidance */}
        <div
          className={`mt-5 rounded-xl border p-4 ${
            hasAnyYes
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : 'border-[#E5E5E5] bg-[#FAFAFA] text-[#262626]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {hasAnyYes ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2667FF]" />
            )}
            <div className="space-y-1 text-sm">
              <p className="font-semibold">
                {hasAnyYes
                  ? `Flagged for Review — Question(s) ${flaggedNumbersStr} answered YES`
                  : 'All 7 questions answered NO (pending manual trainer verification)'}
              </p>
              <p className="text-xs leading-relaxed opacity-90">{evalResult.guidance}</p>
            </div>
          </div>
        </div>

        {/* Section B — Conditional Follow-Up */}
        {hasAnyYes && (
          <div className="mt-5 rounded-xl border border-amber-200 bg-white p-4">
            <h4 className="text-sm font-semibold text-black">
              Section B — Medical Follow-Up (Required for YES Responses)
            </h4>
            <p className="mt-1 text-xs text-[#737373]">
              Flagged question number(s): <span className="font-mono font-medium text-black">{flaggedNumbersStr}</span>
            </p>
            <label
              htmlFor="parq-followup-explanation"
              className="mt-3 block text-xs font-medium text-[#262626]"
            >
              Explain the relevant medical condition or concern
            </label>
            <textarea
              id="parq-followup-explanation"
              rows={3}
              value={followupExplanation}
              onChange={(e) => setFollowupExplanation(e.target.value)}
              placeholder="Describe the condition, physician guidance, or symptoms noted..."
              className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black focus:border-[#2667FF] focus:outline-none"
            />
            <label className="mt-3 flex items-center gap-2 text-sm text-[#262626]">
              <input
                type="checkbox"
                checked={furtherEval || hasAnyYes}
                onChange={(e) => setFurtherEval(e.target.checked)}
                className="h-4 w-4 accent-[#2667FF]"
              />
              Further medical evaluation / doctor&apos;s written clearance required before intense activity
            </label>
          </div>
        )}

        {/* Delay becoming more active note */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#262626]">
              Delay Becoming Much More Active
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#525252]">
              {PARQ_DELAY_GUIDANCE.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#262626]">
              Validity & Health Changes
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#525252]">{PARQ_VALIDITY_NOTE}</p>
          </div>
        </div>

        {/* Section C — Declaration & Consent */}
        <div className="mt-6 border-t border-[#E5E5E5] pt-5">
          <h4 className="text-sm font-semibold text-black">
            Section C — Client Declaration & Consent
          </h4>
          <p className="mt-1.5 rounded-lg bg-[#FAFAFA] p-3 text-xs italic text-[#262626]">
            &ldquo;{PARQ_DECLARATION_TEXT}&rdquo;
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="parq-client-sig" className="block text-xs font-medium text-[#262626]">
                Client signature (typed full name)
              </label>
              <input
                id="parq-client-sig"
                type="text"
                value={clientSignature}
                onChange={(e) => setClientSignature(e.target.value)}
                placeholder={member.fullName}
                className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black focus:border-[#2667FF] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="parq-witness-sig" className="block text-xs font-medium text-[#262626]">
                {minor
                  ? 'Parent / Guardian signature (Required — under 18)'
                  : 'Witness signature (optional)'}
              </label>
              <input
                id="parq-witness-sig"
                type="text"
                value={witnessSignature}
                onChange={(e) => setWitnessSignature(e.target.value)}
                placeholder={minor ? 'Parent or legal guardian name' : 'Staff witness name'}
                className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black focus:border-[#2667FF] focus:outline-none"
              />
            </div>
          </div>

          <label className="mt-4 flex items-start gap-2.5 text-sm text-[#262626]">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#2667FF]"
            />
            <span>
              I confirm the information provided is accurate and agree to notify indusfitclub if my
              health condition changes.
            </span>
          </label>

          {errorMsg && (
            <p className="mt-3 text-sm font-medium text-red-600" role="alert">
              {errorMsg}
            </p>
          )}

          {canEdit && (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSave(false)}
                className="mainline-btn-outline inline-flex h-10 items-center gap-2 rounded-[10px] px-4 text-[13px] font-medium disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                Save draft
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSave(true)}
                className="mainline-btn-primary inline-flex h-10 items-center gap-2 rounded-[10px] px-4 text-[13px] font-medium disabled:opacity-50"
              >
                <FileCheck2 className="h-4 w-4" />
                Submit PAR-Q
              </button>
            </div>
          )}
          {!canEdit && (
            <p className="mt-4 text-[12px] text-[#737373] flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" />
              Read-only view. Only trainers or managers can edit and submit PAR-Q.
            </p>
          )}
          <p className="mt-3 text-[11px] text-[#737373]">{CLINICAL_DISCLAIMER}</p>
        </div>
        </fieldset>
      </div>

      {/* Immutable Submitted Record & Trainer Manual Review */}
      <div className="rounded-xl border border-[#E5E5E5] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-[#2667FF]" />
          <h4 className="text-base font-semibold text-black">
            Trainer / Staff Verification & Medical Clearance Review
          </h4>
        </div>

        {!latestSubmittedParq ? (
          <p className="mt-2 text-sm text-[#737373]">
            No submitted PAR-Q record yet for {member.fullName}. Once submitted, authorized staff
            can review clearance status here without altering the original answers.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid gap-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-[#737373]">Latest version</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-black">
                  v{latestSubmittedParq.version}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#737373]">Form status</p>
                <p className="mt-0.5 text-sm font-semibold text-black">
                  {latestSubmittedParq.status}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#737373]">Medical clearance</p>
                <p
                  className={`mt-0.5 text-sm font-semibold ${
                    latestSubmittedParq.medicalClearanceStatus === 'Requires Medical Clearance'
                      ? 'text-amber-700'
                      : latestSubmittedParq.medicalClearanceStatus === 'Cleared'
                        ? 'text-emerald-700'
                        : 'text-black'
                  }`}
                >
                  {latestSubmittedParq.medicalClearanceStatus}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#737373]">Valid until (12 mo)</p>
                <p className="mt-0.5 font-mono text-sm text-black">
                  {latestSubmittedParq.nextReassessmentDate || '—'}
                </p>
              </div>
            </div>

            {latestResponse && (
              <div className="rounded-lg border border-[#E5E5E5] px-4 py-3 text-xs text-[#525252]">
                <div className="flex items-center gap-1.5 font-semibold text-[#262626]">
                  <Lock className="h-3.5 w-3.5 text-[#737373]" />
                  Original trainee responses locked (immutable audit snapshot)
                </div>
                <p className="mt-1">
                  Flagged questions:{' '}
                  <span className="font-mono font-medium text-black">
                    {latestResponse.followupQuestionNumbers || 'None (all NO)'}
                  </span>
                  {latestResponse.followupExplanation
                    ? ` · Note: ${latestResponse.followupExplanation}`
                    : ''}
                </p>
              </div>
            )}

            {canReviewParq ? (
              <div className="space-y-3 border-t border-[#E5E5E5] pt-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="parq-rev-status" className="block text-xs font-medium text-[#262626]">
                      Review status
                    </label>
                    <select
                      id="parq-rev-status"
                      value={reviewStatus}
                      onChange={(e) => setReviewStatus(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-sm text-black focus:border-[#2667FF] focus:outline-none"
                    >
                      <option value="Under Review">Under Review</option>
                      <option value="Requires Medical Clearance">Requires Medical Clearance</option>
                      <option value="Reviewed">Reviewed</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="parq-clearance" className="block text-xs font-medium text-[#262626]">
                      Medical clearance decision
                    </label>
                    <select
                      id="parq-clearance"
                      value={clearanceStatus}
                      onChange={(e) => setClearanceStatus(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-3 py-2 text-sm text-black focus:border-[#2667FF] focus:outline-none"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Requires Medical Clearance">Requires Medical Clearance</option>
                      <option value="Under Review">Under Review</option>
                      <option value="Cleared">Cleared</option>
                      <option value="Restricted">Restricted</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="parq-trainer-sig" className="block text-xs font-medium text-[#262626]">
                      Staff verification signature
                    </label>
                    <input
                      id="parq-trainer-sig"
                      type="text"
                      value={trainerSignature}
                      onChange={(e) => setTrainerSignature(e.target.value)}
                      placeholder="Reviewer full name"
                      className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black focus:border-[#2667FF] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="parq-rev-notes" className="block text-xs font-medium text-[#262626]">
                    Manual review notes (required for audit log)
                  </label>
                  <textarea
                    id="parq-rev-notes"
                    rows={2}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Record doctor's clearance reference, resting BP verification, or caution notes..."
                    className="mt-1 w-full rounded-lg border border-[#D4D4D4] px-3 py-2 text-sm text-black focus:border-[#2667FF] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleTrainerReview}
                  className="inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition hover:bg-[#262626] disabled:opacity-50"
                >
                  <ClipboardCheck className="h-4 w-4" />
                  Save Manual Review & Update Clearance
                </button>
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-xs text-[#525252]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#737373]" />
                <span>
                  {role === 'member'
                    ? 'Manual medical clearance review is completed by your assigned trainer or consultant. Your latest review notes appear below.'
                    : 'Only Trainers, Consultants, Branch Managers, and Admins can record medical clearance reviews.'}
                </span>
              </div>
            )}

            {recordReviews.length > 0 && (
              <div className="border-t border-[#E5E5E5] pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#737373]">
                  Review History
                </p>
                <div className="mt-2 space-y-2">
                  {recordReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-lg border border-[#E5E5E5] px-3 py-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-black">
                          {rev.medicalClearanceStatus} ({rev.nextStatus})
                        </span>
                        <span className="font-mono text-[#737373]">
                          {rev.reviewerEmail} · {rev.createdAt.slice(0, 10)}
                        </span>
                      </div>
                      <p className="mt-1 text-[#525252]">{rev.reviewNotes}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
