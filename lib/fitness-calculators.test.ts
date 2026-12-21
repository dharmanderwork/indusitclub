import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBmi,
  calculateDailyCaloriesAndMacros,
  calculateOneRepMax,
} from './fitness-calculators';
import { isSuperAdminEmail, parseClientSelector } from '../src/lib/client-config';

test('BMI calculation computes accurate score, WHO + South Asian categories, and ideal range', () => {
  const healthy = calculateBmi({ weightKg: 68, heightCm: 175 });
  assert.equal(healthy.bmi, 22.2);
  assert.equal(healthy.category, 'Normal');
  assert.equal(healthy.asianCategory, 'Healthy');
  assert.equal(healthy.idealWeightMinKg, 56.7);
  assert.equal(healthy.idealWeightMaxKg, 76.3);

  const southAsianOverweight = calculateBmi({ weightKg: 74, heightCm: 175 });
  assert.equal(southAsianOverweight.bmi, 24.2);
  assert.equal(southAsianOverweight.category, 'Normal');
  assert.equal(southAsianOverweight.asianCategory, 'Overweight');
});

test('Daily calories and macros follow Mifflin-St Jeor and safe floor constraints', () => {
  const maleCut = calculateDailyCaloriesAndMacros({
    gender: 'male',
    ageYears: 28,
    weightKg: 78,
    heightCm: 178,
    activity: 'moderate',
    goal: 'fat_loss',
  });
  assert.equal(maleCut.bmrKcal, 1758);
  assert.equal(maleCut.tdeeKcal, 2725);
  assert.equal(maleCut.targetKcal, 2275);
  assert.equal(maleCut.proteinGrams, 156);
  assert.ok(maleCut.carbsGrams > 100);
  assert.ok(maleCut.fatGrams > 40);

  const femaleBulk = calculateDailyCaloriesAndMacros({
    gender: 'female',
    ageYears: 26,
    weightKg: 58,
    heightCm: 164,
    activity: 'light',
    goal: 'muscle_gain',
  });
  assert.equal(femaleBulk.bmrKcal, 1314);
  assert.equal(femaleBulk.targetKcal, femaleBulk.tdeeKcal + 300);
});

test('1RM calculator returns exact load for 1 rep and Epley training zones for multi-rep sets', () => {
  const single = calculateOneRepMax({ weightKg: 120, reps: 1 });
  assert.equal(single.estimated1RmKg, 120);

  const fiveRep = calculateOneRepMax({ weightKg: 100, reps: 6 });
  assert.equal(fiveRep.estimated1RmKg, 120);
  assert.equal(fiveRep.zones.length, 4);
  assert.equal(fiveRep.zones[0].loadKg, 107.5);
  assert.equal(fiveRep.zones[2].loadKg, 90);
});

test('GYM_CLIENT_ID selector supports slug, numeric tenant ID, and default indusfitclub', () => {
  assert.deepEqual(parseClientSelector(undefined), {
    raw: 'indusfitclub',
    tenantId: null,
    slug: 'indusfitclub',
  });
  assert.deepEqual(parseClientSelector('apex-iron'), {
    raw: 'apex-iron',
    tenantId: null,
    slug: 'apex-iron',
  });
  assert.deepEqual(parseClientSelector('2'), {
    raw: '2',
    tenantId: 2,
    slug: 'indusfitclub',
  });
});

test('Super Admin email allowlist matches owner and env-configured admins only', () => {
  assert.equal(isSuperAdminEmail('dharmander832@gmail.com', ''), true);
  assert.equal(isSuperAdminEmail('member@example.com', ''), false);
  assert.equal(isSuperAdminEmail('ops@indusfitclub.com', 'ops@indusfitclub.com,ceo@indusfitclub.com'), true);
});
