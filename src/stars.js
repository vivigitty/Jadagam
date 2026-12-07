// Master data from patthu_porutham_rules.md, section 2 and section 3.

export const RASIS = [
  null,
  { en: 'Mesham', ta: 'மேஷம்', lord: 'Mars' },
  { en: 'Rishabam', ta: 'ரிஷபம்', lord: 'Venus' },
  { en: 'Mithunam', ta: 'மிதுனம்', lord: 'Mercury' },
  { en: 'Kadagam', ta: 'கடகம்', lord: 'Moon' },
  { en: 'Simmam', ta: 'சிம்மம்', lord: 'Sun' },
  { en: 'Kanni', ta: 'கன்னி', lord: 'Mercury' },
  { en: 'Thulam', ta: 'துலாம்', lord: 'Venus' },
  { en: 'Viruchigam', ta: 'விருச்சிகம்', lord: 'Mars' },
  { en: 'Dhanusu', ta: 'தனுசு', lord: 'Jupiter' },
  { en: 'Magaram', ta: 'மகரம்', lord: 'Saturn' },
  { en: 'Kumbam', ta: 'கும்பம்', lord: 'Saturn' },
  { en: 'Meenam', ta: 'மீனம்', lord: 'Jupiter' },
];

// [en, ta, gana, yoniAnimal, yoniGender, rajju]
const RAW = [
  ['Aswini', 'அஸ்வினி', 'Deva', 'Horse', 'M', 'Paada'],
  ['Bharani', 'பரணி', 'Manushya', 'Elephant', 'M', 'Thodai'],
  ['Karthigai', 'கார்த்திகை', 'Rakshasa', 'Goat', 'F', 'Udhara'],
  ['Rohini', 'ரோகிணி', 'Manushya', 'Snake', 'M', 'Kanda'],
  ['Mirugasirisham', 'மிருகசீரிடம்', 'Deva', 'Snake', 'F', 'Siro'],
  ['Thiruvathirai', 'திருவாதிரை', 'Manushya', 'Dog', 'F', 'Kanda'],
  ['Punarpoosam', 'புனர்பூசம்', 'Deva', 'Cat', 'F', 'Udhara'],
  ['Poosam', 'பூசம்', 'Deva', 'Goat', 'M', 'Thodai'],
  ['Ayilyam', 'ஆயில்யம்', 'Rakshasa', 'Cat', 'M', 'Paada'],
  ['Magam', 'மகம்', 'Rakshasa', 'Rat', 'M', 'Paada'],
  ['Pooram', 'பூரம்', 'Manushya', 'Rat', 'F', 'Thodai'],
  ['Uthiram', 'உத்திரம்', 'Manushya', 'Cow', 'M', 'Udhara'],
  ['Hastham', 'அஸ்தம்', 'Deva', 'Buffalo', 'F', 'Kanda'],
  ['Chithirai', 'சித்திரை', 'Rakshasa', 'Tiger', 'F', 'Siro'],
  ['Swathi', 'சுவாதி', 'Deva', 'Buffalo', 'M', 'Kanda'],
  ['Visakam', 'விசாகம்', 'Rakshasa', 'Tiger', 'M', 'Udhara'],
  ['Anusham', 'அனுஷம்', 'Deva', 'Deer', 'F', 'Thodai'],
  ['Kettai', 'கேட்டை', 'Rakshasa', 'Deer', 'M', 'Paada'],
  ['Moolam', 'மூலம்', 'Rakshasa', 'Dog', 'M', 'Paada'],
  ['Pooradam', 'பூராடம்', 'Manushya', 'Monkey', 'M', 'Thodai'],
  ['Uthiradam', 'உத்திராடம்', 'Manushya', 'Mongoose', 'M', 'Udhara'],
  ['Thiruvonam', 'திருவோணம்', 'Deva', 'Monkey', 'F', 'Kanda'],
  ['Avittam', 'அவிட்டம்', 'Rakshasa', 'Lion', 'F', 'Siro'],
  ['Sathayam', 'சதயம்', 'Rakshasa', 'Horse', 'F', 'Kanda'],
  ['Poorattathi', 'பூரட்டாதி', 'Manushya', 'Lion', 'M', 'Udhara'],
  ['Uthirattathi', 'உத்திரட்டாதி', 'Manushya', 'Cow', 'F', 'Thodai'],
  ['Revathi', 'ரேவதி', 'Deva', 'Elephant', 'F', 'Paada'],
];

export const STARS = [null, ...RAW.map(([en, ta, gana, yoni, yoniGender, rajju], i) => ({
  n: i + 1, en, ta, gana, yoni, yoniGender, rajju,
}))];

export const starByName = (name) => {
  if (!name) return null;
  const k = String(name).trim().toLowerCase();
  return STARS.find((s) => s && s.en.toLowerCase() === k) || null;
};
export const S = (name) => {
  const s = starByName(name);
  if (!s) throw new Error(`Unknown star ${name}`);
  return s.n;
};

/** Moon sign for a star + pada. Each sign holds 9 padas. */
export const rasiOf = (star, pada) => Math.floor(((star - 1) * 4 + (pada - 1)) / 9) + 1;

/** Padas of a star that fall in a sign (for stars split across signs). */
export const padasInRasi = (star, rasi) => [1, 2, 3, 4].filter((p) => rasiOf(star, p) === rasi);

// 6.3 Nadi
export const NADI = {
  First: ['Aswini', 'Thiruvathirai', 'Punarpoosam', 'Uthiram', 'Hastham', 'Kettai', 'Moolam', 'Sathayam', 'Poorattathi'],
  Middle: ['Bharani', 'Mirugasirisham', 'Poosam', 'Pooram', 'Chithirai', 'Anusham', 'Pooradam', 'Avittam', 'Uthirattathi'],
  Last: ['Karthigai', 'Rohini', 'Ayilyam', 'Magam', 'Swathi', 'Visakam', 'Uthiradam', 'Thiruvonam', 'Revathi'],
};
export const nadiOf = (star) => Object.keys(NADI).find((k) => NADI[k].includes(STARS[star].en));
