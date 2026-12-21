export type AssessmentType =
  | 'PARQ'
  | 'LIFESTYLE_HEALTH'
  | 'EXERCISE_ATTITUDE'
  | 'MUSCULOSKELETAL'
  | 'FITNESS_TEST';

export type AssessmentStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Submitted'
  | 'Under Review'
  | 'Requires Medical Clearance'
  | 'Reviewed'
  | 'Completed';

export type MedicalClearanceStatus =
  | 'Pending'
  | 'Requires Medical Clearance'
  | 'Under Review'
  | 'Cleared'
  | 'Restricted';

export const ASSESSMENT_TYPE_LABELS: Record<AssessmentType, string> = {
  PARQ: 'PAR-Q & You',
  LIFESTYLE_HEALTH: 'Lifestyle & Health History',
  EXERCISE_ATTITUDE: 'Exercise History & Attitude',
  MUSCULOSKELETAL: 'Musculoskeletal Health',
  FITNESS_TEST: 'Physical Fitness Assessment',
};

export const PT_ONLY_ASSESSMENT_TYPES: AssessmentType[] = [
  'LIFESTYLE_HEALTH',
  'EXERCISE_ATTITUDE',
  'MUSCULOSKELETAL',
];

export const ASSESSMENT_STATUS_OPTIONS: AssessmentStatus[] = [
  'Not Started',
  'In Progress',
  'Submitted',
  'Under Review',
  'Requires Medical Clearance',
  'Reviewed',
  'Completed',
];

export const CLEARANCE_STATUS_OPTIONS: MedicalClearanceStatus[] = [
  'Pending',
  'Requires Medical Clearance',
  'Under Review',
  'Cleared',
  'Restricted',
];

export interface ParqQuestionDef {
  key:
    | 'q1HeartCondition'
    | 'q2ChestPainActivity'
    | 'q3ChestPainRest'
    | 'q4DizzinessBalance'
    | 'q5BoneJoint'
    | 'q6PrescriptionDrugs'
    | 'q7OtherReason';
  number: number;
  text: string;
}

// Exact seven questions from the supplied PAR-Q AND YOU form (CSEP / Health Canada, revised 2002).
export const PARQ_QUESTIONS: ParqQuestionDef[] = [
  {
    key: 'q1HeartCondition',
    number: 1,
    text: 'Has your doctor ever said that you have a heart condition and that you should only do physical activity recommended by a doctor?',
  },
  {
    key: 'q2ChestPainActivity',
    number: 2,
    text: 'Do you feel pain in your chest when you do physical activity?',
  },
  {
    key: 'q3ChestPainRest',
    number: 3,
    text: 'In the past month, have you had chest pain when you were not doing physical activity?',
  },
  {
    key: 'q4DizzinessBalance',
    number: 4,
    text: 'Do you lose your balance because of dizziness or do you ever lose consciousness?',
  },
  {
    key: 'q5BoneJoint',
    number: 5,
    text: 'Do you have a bone or joint problem (for example, back, knee or hip) that could be made worse by a change in your physical activity?',
  },
  {
    key: 'q6PrescriptionDrugs',
    number: 6,
    text: 'Is your doctor currently prescribing drugs (for example, water pills) for your blood pressure or heart condition?',
  },
  {
    key: 'q7OtherReason',
    number: 7,
    text: 'Do you know of any other reason why you should not do physical activity?',
  },
];

export const PARQ_DELAY_GUIDANCE = [
  'If you are not feeling well because of a temporary illness such as a cold or a fever — wait until you feel better.',
  'If you are or may be pregnant — talk to your doctor before you start becoming more active.',
];

export const PARQ_VALIDITY_NOTE =
  'This physical activity readiness screening is valid for a maximum of 12 months from the date it is completed and becomes invalid if your health condition changes so that you would answer YES to any of the seven questions.';

export const PARQ_DECLARATION_TEXT =
  'I have read, understood and completed this questionnaire. Any questions I had were answered to my full satisfaction.';

export const CLINICAL_DISCLAIMER =
  'Screening questionnaires and movement assessments do not diagnose medical conditions or injuries. Always seek evaluation and written clearance from a qualified healthcare professional whenever flagged or in doubt. No workout plan is auto-prescribed from health answers.';

// From Only_for_PT.pdf — Lifestyle and Health-History Questionnaire (Medical Information, Q7).
export const MEDICAL_CONDITIONS_LIST: string[] = [
  'Allergies',
  'Amenorrhea',
  'Anemia',
  'Anxiety',
  'Arthritis',
  'Asthma',
  'Celiac disease',
  'Chronic sinus condition',
  'Constipation',
  "Crohn's disease",
  'Depression',
  'Diabetes',
  'Diarrhea',
  'Disordered eating',
  'Gastroesophageal reflux disease (GERD)',
  'High blood pressure',
  'Hypoglycemia',
  'Hypothyroidism',
  'Insomnia',
  'Intestinal problems',
  'Irritability',
  'Irritable bowel syndrome (IBS)',
  'Menopausal symptoms',
  'Osteoporosis',
  'Premenstrual syndrome (PMS)',
  'Polycystic ovary syndrome (PCOS)',
  'Pregnant',
  'Ulcer',
  'Skin problems',
  'Major surgeries',
  'Past injuries',
  'Other health condition',
];

export const FAMILY_HISTORY_CONDITIONS: string[] = [
  'Heart disease',
  'High cholesterol',
  'High blood pressure',
  'Cancer',
  'Diabetes',
  'Osteoporosis',
];

export const AGE_RANGE_KEYS = ['10-20', '21-30', '31-40', '41-50', '51+'] as const;

// From Only_for_PT.pdf — Exercise History & Attitude Questionnaire (Q14).
export const EXERCISE_INTERESTS: string[] = [
  'Walking',
  'Jogging',
  'Swimming',
  'Cycling',
  'Aerobics',
  'Strength training',
  'Stationary biking',
  'Rowing',
  'Racquetball',
  'Tennis',
  'Other aerobic activity',
  'Stretching',
];

// From Only_for_PT.pdf — Exercise History & Attitude Questionnaire (Q15 a-k).
export const FITNESS_GOALS_RANKING: Array<{ key: string; label: string }> = [
  { key: 'a', label: 'Improve cardiovascular fitness' },
  { key: 'b', label: 'Facilitate body-fat weight loss' },
  { key: 'c', label: 'Reshape or tone my body' },
  { key: 'd', label: 'Improve performance for a specific sport' },
  { key: 'e', label: 'Improve moods and ability to cope with stress' },
  { key: 'f', label: 'Improve flexibility' },
  { key: 'g', label: 'Increase strength' },
  { key: 'h', label: 'Increase energy level' },
  { key: 'i', label: 'Feel better' },
  { key: 'j', label: 'Increase enjoyment' },
  { key: 'k', label: 'Other' },
];

export interface MusculoskeletalQuestionDef {
  id: string;
  number: number;
  text: string;
  subBullets?: string[];
  options: string[];
  flaggedValues: string[];
  hasExplainField?: boolean;
}

// Exact 13 questions and printed options from Only_for_PT.pdf page 5 (FrameWork questionnaire).
export const MUSCULOSKELETAL_QUESTIONS: MusculoskeletalQuestionDef[] = [
  {
    id: 'msq1',
    number: 1,
    text: 'Have you had to see a doctor in the past three years for any bone, joint, or spine problems?',
    options: [
      'No',
      'One or two visits, but no problems now',
      'Do doctors give frequent-flyer miles?',
    ],
    flaggedValues: ['One or two visits, but no problems now', 'Do doctors give frequent-flyer miles?'],
  },
  {
    id: 'msq2',
    number: 2,
    text: 'Have you ever had an orthopedic injury severe enough to result in one of the following?',
    subBullets: [
      'Kept you out of sports or exercise for a month?',
      'Required crutches for two or more weeks?',
      'Required surgery?',
    ],
    options: ['No', 'Yes (to any of the questions)'],
    flaggedValues: ['Yes (to any of the questions)'],
  },
  {
    id: 'msq3',
    number: 3,
    text: 'Have you ever dislocated or separated your shoulder?',
    options: ['No', 'Yes'],
    flaggedValues: ['Yes'],
    hasExplainField: true,
  },
  {
    id: 'msq4',
    number: 4,
    text: 'Do you have joint swelling?',
    options: ['No', 'Yes'],
    flaggedValues: ['Yes'],
  },
  {
    id: 'msq5',
    number: 5,
    text: 'Have you lost mobility (range of motion) in any joint? For example, can you fully straighten (extend) and fully bend (flex)? Compare right to left.',
    options: [
      'No',
      'A little stiff at times, but motion is full',
      'Motion is limited in one or two major joints or the spine',
    ],
    flaggedValues: ['Motion is limited in one or two major joints or the spine'],
  },
  {
    id: 'msq6',
    number: 6,
    text: 'Do your knees creak or make noise when you are going up or down stairs?',
    options: [
      'No',
      'Yes, but no discomfort or pain',
      'Yes, and does cause discomfort and/or pain',
    ],
    flaggedValues: ['Yes, and does cause discomfort and/or pain'],
  },
  {
    id: 'msq7',
    number: 7,
    text: 'Do you have trouble actually ascending or descending stairs?',
    options: [
      'No',
      'Only after going up and down multiple times, especially while carrying heavier items',
      'Yes',
    ],
    flaggedValues: ['Only after going up and down multiple times, especially while carrying heavier items', 'Yes'],
  },
  {
    id: 'msq8',
    number: 8,
    text: 'Do you have stiffness in any joints associated with any of the following conditions?',
    subBullets: [
      'Upon awakening (i.e., until showering or moving for about 15–20 minutes)',
      'After sitting still for more than 30 minutes',
      'For no apparent reason',
    ],
    options: ['No', 'Only the day after a hard workout', 'Yes'],
    flaggedValues: ['Yes'],
  },
  {
    id: 'msq9',
    number: 9,
    text: 'Does high barometric pressure (i.e., damp, rainy weather) make your joints ache?',
    options: ['No', 'Rarely', 'Friends consult me instead of the weatherman'],
    flaggedValues: ['Friends consult me instead of the weatherman'],
  },
  {
    id: 'msq10',
    number: 10,
    text: 'Have you ever had an episode of lower-back or neck pain or spasm?',
    options: [
      'No',
      'Yes, it kept me off my feet for less than 24 hours',
      'Yes, I miss work due to recurrent episodes',
    ],
    flaggedValues: [
      'Yes, it kept me off my feet for less than 24 hours',
      'Yes, I miss work due to recurrent episodes',
    ],
  },
  {
    id: 'msq11',
    number: 11,
    text: 'Do you have pain while lying on either shoulder at night in bed?',
    options: ['No', 'Rarely', 'Almost nightly; tossing and turning to get comfy'],
    flaggedValues: ['Almost nightly; tossing and turning to get comfy'],
  },
  {
    id: 'msq12',
    number: 12,
    text: 'Do you have difficulty falling asleep at night or awaken during the night because of any joint or muscle discomfort?',
    options: ['No', 'Rarely or minor difficulty', 'Yes'],
    flaggedValues: ['Yes'],
  },
  {
    id: 'msq13',
    number: 13,
    text: 'Do you awaken at night with your hands or fingers "asleep"?',
    options: ['No', 'Rarely and I easily shake it off', 'My hands get more sleep than I do'],
    flaggedValues: ['My hands get more sleep than I do'],
  },
];

export const BODY_AREAS_PAIN: string[] = [
  'Neck / Cervical',
  'Left Shoulder',
  'Right Shoulder',
  'Upper Back / Thoracic',
  'Lower Back / Lumbar',
  'Hip / Pelvis',
  'Left Knee',
  'Right Knee',
  'Ankle / Foot',
  'Wrist / Elbow',
];

export const BODY_FAT_METHODS = [
  'Jackson-Pollock 3-Site',
  'Manual / InBody Scan',
] as const;

export type BodyFatMethod = (typeof BODY_FAT_METHODS)[number];
