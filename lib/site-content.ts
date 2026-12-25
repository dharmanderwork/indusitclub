export type GalleryCategoryKey = 'weight-lifting' | 'cardio-crossfit' | 'rooftop-yoga';

export interface GalleryItem {
  id: string;
  category: GalleryCategoryKey;
  categoryLabel: string;
  title: string;
  caption: string;
  src: string;
  alt: string;
  aspect: '4:3' | '16:9';
}

export const FOUNDER_PROFILE = {
  name: 'Vipin Chauhan',
  role: 'Founder & Head Coach',
  experience: '8+ Years Experience',
  credentials: ['ACE Certified Personal Trainer', "Gold's Gym Certified Fitness Trainer"],
  credentialsLine: "ACE Certified · Gold's Gym Certified · 8+ Years Experience",
  summary:
    'Built around disciplined strength coaching, clean equipment, and practical Indian nutrition—helping everyday lifters build real strength and stay injury-free.',
  philosophy: [
    'Progressive barbell fundamentals over random workouts',
    'Form-first personal coaching calibrated to your body',
    'Honest membership pricing with zero sales pressure',
  ],
  image: '/images/founder-vipin.jpg',
};

export const GALLERY_CATEGORIES: {
  key: GalleryCategoryKey;
  label: string;
  shortLabel: string;
  tagline: string;
  coverSrc: string;
  coverAlt: string;
}[] = [
  {
    key: 'weight-lifting',
    label: 'Weight lifting floor',
    shortLabel: 'Weight Lifting',
    tagline: 'Calibrated racks, Olympic platforms, and heavy dumbbells.',
    coverSrc: '/images/weight-lifting.jpg',
    coverAlt: 'Dark luxury weight lifting floor with Olympic deadlift platforms and matte black dumbbells',
  },
  {
    key: 'cardio-crossfit',
    label: 'Cardio and cross fit',
    shortLabel: 'Cardio & CrossFit',
    tagline: 'Sprint turf, battle ropes, kettlebells, and endurance rigs.',
    coverSrc: '/images/cardio-crossfit.jpg',
    coverAlt: 'Cardio and CrossFit training floor with sprint turf, battle ropes, and curved treadmills',
  },
  {
    key: 'rooftop-yoga',
    label: 'Yoga and zumba on open roof',
    shortLabel: 'Rooftop Yoga & Zumba',
    tagline: 'Open-air terrace sessions at sunrise and dusk.',
    coverSrc: '/images/rooftop-yoga.jpg',
    coverAlt: 'Open-air rooftop terrace during sunset Yoga and Zumba session with warm string lights',
  },
];

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'wl-platforms',
    category: 'weight-lifting',
    categoryLabel: 'Weight lifting floor',
    title: 'Olympic Deadlift Platforms',
    caption: 'Shock-absorbing lifting decks paired with full dumbbell racks.',
    src: '/images/weight-lifting.jpg',
    alt: 'Olympic deadlift platforms and matte black dumbbell racks under warm golden lighting',
    aspect: '4:3',
  },
  {
    id: 'wl-barbell-detail',
    category: 'weight-lifting',
    categoryLabel: 'Weight lifting floor',
    title: 'Competition Barbells & Plates',
    caption: 'Precision-knurled bars built for squats, presses, and pulls.',
    src: '/images/strength-detail.jpg',
    alt: 'Close-up of competition matte-black barbell and Olympic bumper plates lit by warm gold beam',
    aspect: '4:3',
  },
  {
    id: 'wl-main-floor',
    category: 'weight-lifting',
    categoryLabel: 'Weight lifting floor',
    title: 'Power Rack Bay',
    caption: 'Wide lane spacing so you never wait on compound lifts.',
    src: '/images/hero-gym.jpg',
    alt: 'Rows of black steel squat racks and benches under golden architectural ceiling lighting',
    aspect: '16:9',
  },
  {
    id: 'cf-turf-zone',
    category: 'cardio-crossfit',
    categoryLabel: 'Cardio and cross fit',
    title: 'Sprint Turf & Battle Ropes',
    caption: 'High-output conditioning lane with kettlebells and sled work.',
    src: '/images/cardio-crossfit.jpg',
    alt: 'Athletes training on black sprint turf with battle ropes, curved treadmills, and kettlebells',
    aspect: '4:3',
  },
  {
    id: 'cf-endurance-hall',
    category: 'cardio-crossfit',
    categoryLabel: 'Cardio and cross fit',
    title: 'Evening Conditioning Floor',
    caption: 'Warm, focused lighting built for intense metabolic finishers.',
    src: '/images/hero-gym.jpg',
    alt: 'Wide evening view of dark conditioning and strength studio floor',
    aspect: '16:9',
  },
  {
    id: 'ry-sunset-deck',
    category: 'rooftop-yoga',
    categoryLabel: 'Yoga and zumba on open roof',
    title: 'Open-Roof Yoga & Zumba Terrace',
    caption: 'Guided flow yoga, mobility, and high-energy Zumba under the sky.',
    src: '/images/rooftop-yoga.jpg',
    alt: 'Group Yoga and Zumba class on warm wooden open rooftop terrace at golden hour dusk',
    aspect: '4:3',
  },
];

export const SITE_TRAINING_ZONES = GALLERY_CATEGORIES.map((c, idx) => ({
  index: `0${idx + 1}`,
  ...c,
}));
