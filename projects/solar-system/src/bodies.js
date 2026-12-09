// =========================================================
// Solar System — the cast.
//
// Orbital elements are the JPL "Approximate Positions of the
// Major Planets" set (E. Standish), valid 1800 AD - 2050 AD.
// Each element carries its own linear rate per Julian century,
// which is what lets the ephemeris drift correctly over time.
//
// Physical figures are real (NASA planetary fact sheets). The
// renderer exaggerates body sizes and compresses distances so
// the whole system fits on one screen — see src/render.js.
//
// Pure data, no DOM, so Node can unit-test it.
// =========================================================

/** The Sun. Everything else orbits this. */
export const SUN = {
  id: 'sun',
  name: 'Sun',
  symbol: '☉',
  color: '#ffd479',
  radiusKm: 696340,
  massKg: 1.9885e30,
  type: 'star',
  blurb: 'A G2V main-sequence star holding 99.86% of the mass of the entire system.'
};

/**
 * The planets, in order from the Sun.
 *
 * el   — Keplerian elements at J2000.0 plus per-century rates.
 *        a is AU, e is dimensionless, the angles are degrees;
 *        every *Dot field is a rate per Julian century.
 * tilt — axial tilt in degrees. Used to lay the moon orbits and
 *        the ring plane out in the planet's equatorial plane.
 */
export const PLANETS = [
  {
    id: 'mercury', name: 'Mercury', symbol: '☿', color: '#9c8e7e',
    radiusKm: 2439.7, massKg: 3.3011e23, dayHours: 1407.6, moonCount: 0,
    tempC: 167, tilt: 0.03,
    blurb: 'Scorched, airless and the quickest — it laps the Sun in just 88 days.',
    el: { a: 0.38709927, e: 0.20563593, inc: 7.00497902, L: 252.25032350, peri: 77.45779628, node: 48.33076593,
          aDot: 0.00000037, eDot: 0.00001906, incDot: -0.00594749, LDot: 149472.67411175, periDot: 0.16047689, nodeDot: -0.12534081 }
  },
  {
    id: 'venus', name: 'Venus', symbol: '♀', color: '#e0a96d',
    radiusKm: 6051.8, massKg: 4.8675e24, dayHours: -5832.5, moonCount: 0,
    tempC: 464, tilt: 177.36,
    blurb: 'A runaway greenhouse hotter than an oven — and it spins backwards.',
    el: { a: 0.72333566, e: 0.00677672, inc: 3.39467605, L: 181.97909950, peri: 131.60246718, node: 76.67984255,
          aDot: 0.00000390, eDot: -0.00004107, incDot: -0.00078890, LDot: 58517.81538729, periDot: 0.00268329, nodeDot: -0.27769418 }
  },
  {
    id: 'earth', name: 'Earth', symbol: '⊕', color: '#4a7fb5',
    radiusKm: 6371, massKg: 5.97237e24, dayHours: 23.9345, moonCount: 1,
    tempC: 15, tilt: 23.44,
    blurb: 'The only world known to carry life — and the only one not named after a god.',
    el: { a: 1.00000261, e: 0.01671123, inc: -0.00001531, L: 100.46457166, peri: 102.93768193, node: 0.0,
          aDot: 0.00000562, eDot: -0.00004392, incDot: -0.01294668, LDot: 35999.37244981, periDot: 0.32327364, nodeDot: 0.0 },
    moons: [
      { id: 'moon', name: 'Moon', aKm: 384400, periodDays: 27.3217, radiusKm: 1737.4, color: '#c8c4bc' }
    ]
  },
  {
    id: 'mars', name: 'Mars', symbol: '♂', color: '#c1440e',
    radiusKm: 3389.5, massKg: 6.4171e23, dayHours: 24.6229, moonCount: 2,
    tempC: -65, tilt: 25.19,
    blurb: 'Rust-red and home to the tallest volcano in the solar system.',
    el: { a: 1.52371034, e: 0.09339410, inc: 1.84969142, L: -4.55343205, peri: -23.94362959, node: 49.55953891,
          aDot: 0.00001847, eDot: 0.00007882, incDot: -0.00813131, LDot: 19140.30268499, periDot: 0.44441088, nodeDot: -0.29257343 },
    moons: [
      { id: 'phobos', name: 'Phobos', aKm: 9376, periodDays: 0.31891, radiusKm: 11.27, color: '#8a7d70' },
      { id: 'deimos', name: 'Deimos', aKm: 23463, periodDays: 1.26244, radiusKm: 6.2, color: '#9a8d80' }
    ]
  },
  {
    id: 'jupiter', name: 'Jupiter', symbol: '♃', color: '#d4a373',
    radiusKm: 69911, massKg: 1.8982e27, dayHours: 9.9259, moonCount: 95,
    tempC: -110, tilt: 3.13,
    blurb: 'A failed star with a storm wider than Earth that has raged for centuries.',
    el: { a: 5.20288700, e: 0.04838624, inc: 1.30439695, L: 34.39644051, peri: 14.72847983, node: 100.47390909,
          aDot: -0.00011607, eDot: -0.00013253, incDot: -0.00183714, LDot: 3034.74612775, periDot: 0.21252668, nodeDot: 0.20469106 },
    moons: [
      { id: 'io', name: 'Io', aKm: 421700, periodDays: 1.769, radiusKm: 1821.6, color: '#e8d16f' },
      { id: 'europa', name: 'Europa', aKm: 671034, periodDays: 3.551, radiusKm: 1560.8, color: '#d8cfc0' },
      { id: 'ganymede', name: 'Ganymede', aKm: 1070412, periodDays: 7.155, radiusKm: 2634.1, color: '#a99987' },
      { id: 'callisto', name: 'Callisto', aKm: 1882709, periodDays: 16.689, radiusKm: 2410.3, color: '#7d7268' }
    ]
  },
  {
    id: 'saturn', name: 'Saturn', symbol: '♄', color: '#e3d5a8',
    radiusKm: 58232, massKg: 5.6834e26, dayHours: 10.656, moonCount: 146,
    tempC: -140, tilt: 26.73,
    blurb: 'The ringed jewel — so low in density it would float in a very large bath.',
    el: { a: 9.53667594, e: 0.05386179, inc: 2.48599187, L: 49.95424423, peri: 92.59887831, node: 113.66242448,
          aDot: -0.00125060, eDot: -0.00050991, incDot: 0.00193609, LDot: 1222.49362201, periDot: -0.41897216, nodeDot: -0.28867794 },
    rings: { innerKm: 66900, outerKm: 140220, color: '#cbb98a' },
    moons: [
      { id: 'mimas', name: 'Mimas', aKm: 185540, periodDays: 0.942, radiusKm: 198.2, color: '#c9c4bb' },
      { id: 'enceladus', name: 'Enceladus', aKm: 237948, periodDays: 1.370, radiusKm: 252.1, color: '#f0efe9' },
      { id: 'tethys', name: 'Tethys', aKm: 294672, periodDays: 1.888, radiusKm: 531.0, color: '#dcd8cf' },
      { id: 'dione', name: 'Dione', aKm: 377396, periodDays: 2.737, radiusKm: 561.4, color: '#cfc9be' },
      { id: 'rhea', name: 'Rhea', aKm: 527108, periodDays: 4.518, radiusKm: 763.8, color: '#d6d1c7' },
      { id: 'titan', name: 'Titan', aKm: 1221870, periodDays: 15.945, radiusKm: 2574.7, color: '#d9a441' },
      { id: 'iapetus', name: 'Iapetus', aKm: 3560820, periodDays: 79.33, radiusKm: 734.5, color: '#b0a695' }
    ]
  },
  {
    id: 'uranus', name: 'Uranus', symbol: '♅', color: '#a8d8d8',
    radiusKm: 25362, massKg: 8.6810e25, dayHours: -17.24, moonCount: 28,
    tempC: -195, tilt: 97.77,
    blurb: 'Knocked onto its side long ago — it rolls around the Sun rather than spinning.',
    el: { a: 19.18916464, e: 0.04725744, inc: 0.77263783, L: 313.23810451, peri: 170.95427630, node: 74.01692503,
          aDot: -0.00196176, eDot: -0.00004397, incDot: -0.00242939, LDot: 428.48202785, periDot: 0.40805281, nodeDot: 0.04240589 },
    rings: { innerKm: 38000, outerKm: 51000, color: '#7fa8ad' },
    moons: [
      { id: 'miranda', name: 'Miranda', aKm: 235800, periodDays: 1.413, radiusKm: 235.8, color: '#c4bdb2' },
      { id: 'ariel', name: 'Ariel', aKm: 190900, periodDays: 2.520, radiusKm: 578.9, color: '#d2ccc2' },
      { id: 'umbriel', name: 'Umbriel', aKm: 266000, periodDays: 4.144, radiusKm: 584.7, color: '#8d887f' },
      { id: 'titania', name: 'Titania', aKm: 435840, periodDays: 8.706, radiusKm: 788.4, color: '#c0b9ae' },
      { id: 'oberon', name: 'Oberon', aKm: 583520, periodDays: 13.463, radiusKm: 761.4, color: '#a9a297' }
    ]
  },
  {
    id: 'neptune', name: 'Neptune', symbol: '♆', color: '#4169e1',
    radiusKm: 24622, massKg: 1.02413e26, dayHours: 16.11, moonCount: 16,
    tempC: -200, tilt: 28.32,
    blurb: 'The windiest place known — gusts reach 2100 km/h on this distant ice giant.',
    el: { a: 30.06992276, e: 0.00859048, inc: 1.77004347, L: -55.12002969, peri: 44.96476227, node: 131.78422574,
          aDot: 0.00026291, eDot: 0.00005105, incDot: 0.00035372, LDot: 218.45945325, periDot: -0.32241464, nodeDot: -0.00508664 },
    moons: [
      { id: 'triton', name: 'Triton', aKm: 354759, periodDays: -5.877, radiusKm: 1353.4, color: '#d3cdc4' },
      { id: 'nereid', name: 'Nereid', aKm: 5513818, periodDays: 360.13, radiusKm: 174.9, color: '#9b948a' }
    ]
  },
  {
    id: 'pluto', name: 'Pluto', symbol: '♇', color: '#c9b8a8',
    radiusKm: 1188.3, massKg: 1.303e22, dayHours: 153.29, moonCount: 5,
    tempC: -225, tilt: 122.53,
    blurb: 'A demoted ice world with a heart of nitrogen ice and a moon it waltzes with.',
    el: { a: 39.48211675, e: 0.24882730, inc: 17.14001206, L: 238.92903833, peri: 224.06891629, node: 110.30393684,
          aDot: -0.00031508, eDot: 0.00005170, incDot: 0.00004818, LDot: 145.20780515, periDot: -0.04062942, nodeDot: -0.01183482 },
    moons: [
      { id: 'charon', name: 'Charon', aKm: 19591, periodDays: 6.387, radiusKm: 606, color: '#a89f94' }
    ]
  }
];

/** Every body the renderer knows about, Sun first. */
export const BODIES = [SUN, ...PLANETS];

/** Look a body up by id. */
export function bodyById(id) {
  return BODIES.find((b) => b.id === id) || null;
}