import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAgeFromDob,
  calculateAssessmentBmi,
  calculateBalkeVo2Max,
  calculateDelta,
  calculateMcGillRatios,
  calculateMets,
  calculateMifflinBmr,
  calculateNextReassessmentDate,
  calculateRockportVo2Max,
  calculateSkinfoldTotal,
  calculateWaistToHipRatio,
  estimateBodyFatJacksonPollock3,
  estimateSubmaxTargetHr,
  evaluateMusculoskeletalFlags,
  evaluateParqSubmission,
  rateCardioPerformance,
} from './assessment-calc';

test('PAR-Q flags medical clearance whenever any single question is YES', () => {
  const flagged = evaluateParqSubmission({
    q1HeartCondition: false,
    q2ChestPainActivity: false,
    q3ChestPainRest: false,
    q4DizzinessBalance: false,
    q5BoneJoint: true,
    q6PrescriptionDrugs: false,
    q7OtherReason: false,
  });
  assert.equal(flagged.flaggedForReview, true);
  assert.equal(flagged.status, 'Requires Medical Clearance');
  assert.equal(flagged.medicalClearanceStatus, 'Requires Medical Clearance');
  assert.deepEqual(flagged.flaggedQuestions, [5]);
});

test('PAR-Q with all NO responses moves to Under Review and never auto-clears', () => {
  const clean = evaluateParqSubmission({
    q1HeartCondition: false,
    q2ChestPainActivity: false,
    q3ChestPainRest: false,
    q4DizzinessBalance: false,
    q5BoneJoint: false,
    q6PrescriptionDrugs: false,
    q7OtherReason: false,
  });
  assert.equal(clean.flaggedForReview, false);
  assert.equal(clean.status, 'Under Review');
  assert.equal(clean.medicalClearanceStatus, 'Pending');
  assert.equal(clean.yesCount, 0);
});

test('BMI, Mifflin-St Jeor BMR, and WHR match supplied PDF formulas', () => {
  assert.equal(calculateAssessmentBmi(76, 178), 24);
  assert.equal(calculateMifflinBmr({ weightKg: 76, heightCm: 178, age: 30, gender: 'Male' }), 1728);
  assert.equal(calculateMifflinBmr({ weightKg: 60, heightCm: 165, age: 28, gender: 'Female' }), 1330);
  assert.equal(calculateWaistToHipRatio(76, 98), 0.78);
  assert.equal(calculateAgeFromDob('1996-06-15', '2026-12-20'), 30);
});

test('Skinfold body-fat calculation respects configurable method', () => {
  const total = calculateSkinfoldTotal([14, 22, 18]);
  assert.equal(total, 54);
  const bf = estimateBodyFatJacksonPollock3({
    gender: 'Male',
    age: 30,
    sumMm: total,
    method: 'Jackson-Pollock 3-Site',
  });
  assert.ok(bf !== null && bf > 10 && bf < 22);
  assert.equal(
    estimateBodyFatJacksonPollock3({
      gender: 'Male',
      age: 30,
      sumMm: total,
      method: 'Manual / InBody Scan',
    }),
    null,
  );
});

test('Balke & Ware, Rockport VO2 max, METs, and submax target HR calculate cleanly', () => {
  assert.equal(estimateSubmaxTargetHr(30), 162);
  const balkeMale = calculateBalkeVo2Max({ gender: 'Male', completionMinutes: 12 });
  assert.equal(balkeMale, 32.3);
  assert.equal(calculateMets(balkeMale), 9.2);
  const balkeFemale = calculateBalkeVo2Max({ gender: 'Female', completionMinutes: 10 });
  assert.equal(balkeFemale, 19);

  const rockportFemale = calculateRockportVo2Max({
    gender: 'Female',
    weightKg: 60,
    age: 30,
    walkMinutes: 15,
    heartRateBpm: 128,
  });
  assert.ok(rockportFemale !== null && rockportFemale > 35 && rockportFemale < 46);
  assert.equal(rateCardioPerformance({ gender: 'Female', age: 30, vo2Max: rockportFemale }), 'Excellent');
});

test('McGill ratios, musculoskeletal flags, and progress deltas work accurately', () => {
  const ratios = calculateMcGillRatios({
    flexorSec: 90,
    extensorSec: 120,
    rightBridgeSec: 60,
    leftBridgeSec: 60,
  });
  assert.equal(ratios.flexionExtensionRatio, 0.75);
  assert.equal(ratios.rightLeftBridgeRatio, 1);
  assert.equal(ratios.sideBridgeRightExtensionRatio, 0.5);
  assert.equal(ratios.sideBridgeLeftExtensionRatio, 0.5);

  const flags = evaluateMusculoskeletalFlags({
    msq1: 'No',
    msq3: 'Yes',
    msq10: 'Yes, I miss work due to recurrent episodes',
  });
  assert.equal(flags.recommendReferral, true);
  assert.deepEqual(flags.flaggedNumbers, [3, 10]);

  assert.equal(calculateDelta(61.5, 63.2), -1.7);
  assert.equal(calculateNextReassessmentDate('2026-12-01', 90), '2027-03-01');
});
