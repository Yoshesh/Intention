import type { Gender, Location } from './types';

/**
 * Average adult height by country, in cm (NCD-RisC estimates for adults born in the 1990s, rounded).
 * Used only to start the "their height" range somewhere realistic; members can move it freely.
 */
export const AVERAGE_HEIGHT: Record<string, { name: string; man: number; woman: number }> = {
  CA: { name: 'Canada', man: 178, woman: 164 },
  US: { name: 'the US', man: 177, woman: 163 },
  MX: { name: 'Mexico', man: 170, woman: 157 },
  BR: { name: 'Brazil', man: 173, woman: 161 },
  AR: { name: 'Argentina', man: 175, woman: 162 },
  CO: { name: 'Colombia', man: 171, woman: 159 },
  GB: { name: 'the UK', man: 178, woman: 164 },
  IE: { name: 'Ireland', man: 179, woman: 165 },
  FR: { name: 'France', man: 176, woman: 163 },
  DE: { name: 'Germany', man: 180, woman: 166 },
  NL: { name: 'the Netherlands', man: 183, woman: 170 },
  BE: { name: 'Belgium', man: 181, woman: 166 },
  ES: { name: 'Spain', man: 176, woman: 163 },
  PT: { name: 'Portugal', man: 173, woman: 163 },
  IT: { name: 'Italy', man: 177, woman: 163 },
  CH: { name: 'Switzerland', man: 178, woman: 164 },
  AT: { name: 'Austria', man: 179, woman: 166 },
  SE: { name: 'Sweden', man: 180, woman: 166 },
  NO: { name: 'Norway', man: 180, woman: 167 },
  DK: { name: 'Denmark', man: 181, woman: 168 },
  FI: { name: 'Finland', man: 180, woman: 166 },
  PL: { name: 'Poland', man: 178, woman: 165 },
  CZ: { name: 'Czechia', man: 180, woman: 168 },
  GR: { name: 'Greece', man: 178, woman: 165 },
  UA: { name: 'Ukraine', man: 177, woman: 166 },
  RU: { name: 'Russia', man: 176, woman: 165 },
  TR: { name: 'Türkiye', man: 176, woman: 162 },
  IL: { name: 'Israel', man: 177, woman: 162 },
  EG: { name: 'Egypt', man: 170, woman: 158 },
  ZA: { name: 'South Africa', man: 166, woman: 158 },
  NG: { name: 'Nigeria', man: 166, woman: 156 },
  IN: { name: 'India', man: 165, woman: 153 },
  CN: { name: 'China', man: 172, woman: 160 },
  JP: { name: 'Japan', man: 172, woman: 158 },
  KR: { name: 'South Korea', man: 175, woman: 163 },
  PH: { name: 'the Philippines', man: 164, woman: 154 },
  AU: { name: 'Australia', man: 179, woman: 165 },
  NZ: { name: 'New Zealand', man: 178, woman: 165 },
};

/** Worldwide averages, for anywhere not in the table. */
export const WORLD_AVERAGE = { man: 171, woman: 159 };

/** Big cities with their country, to place a GPS position when the phone didn't tell us the country. */
const PLACES: [number, number, string][] = [
  [43.65, -79.38, 'CA'], [45.5, -73.57, 'CA'], [49.28, -123.12, 'CA'], [51.04, -114.07, 'CA'], [45.42, -75.7, 'CA'],
  [49.9, -97.14, 'CA'], [44.65, -63.57, 'CA'], [53.55, -113.49, 'CA'], [46.81, -71.21, 'CA'],
  [40.71, -74.01, 'US'], [34.05, -118.24, 'US'], [41.88, -87.63, 'US'], [25.76, -80.19, 'US'], [29.76, -95.37, 'US'],
  [47.61, -122.33, 'US'], [39.74, -104.99, 'US'], [33.45, -112.07, 'US'], [38.91, -77.04, 'US'], [42.36, -71.06, 'US'],
  [33.75, -84.39, 'US'], [37.77, -122.42, 'US'], [44.98, -93.27, 'US'], [32.78, -96.8, 'US'],
  [19.43, -99.13, 'MX'], [20.66, -103.35, 'MX'], [-23.55, -46.63, 'BR'], [-15.79, -47.88, 'BR'], [-34.6, -58.38, 'AR'],
  [4.71, -74.07, 'CO'], [51.51, -0.13, 'GB'], [53.48, -2.24, 'GB'], [55.95, -3.19, 'GB'], [53.35, -6.26, 'IE'],
  [48.86, 2.35, 'FR'], [43.3, 5.37, 'FR'], [52.52, 13.4, 'DE'], [48.14, 11.58, 'DE'], [50.94, 6.96, 'DE'],
  [52.37, 4.9, 'NL'], [50.85, 4.35, 'BE'], [40.42, -3.7, 'ES'], [41.39, 2.17, 'ES'], [38.72, -9.14, 'PT'],
  [41.9, 12.5, 'IT'], [45.46, 9.19, 'IT'], [47.38, 8.54, 'CH'], [48.21, 16.37, 'AT'], [59.33, 18.07, 'SE'],
  [59.91, 10.75, 'NO'], [55.68, 12.57, 'DK'], [60.17, 24.94, 'FI'], [52.23, 21.01, 'PL'], [50.08, 14.44, 'CZ'],
  [37.98, 23.73, 'GR'], [50.45, 30.52, 'UA'], [55.76, 37.62, 'RU'], [59.94, 30.31, 'RU'], [41.01, 28.98, 'TR'],
  [32.09, 34.78, 'IL'], [31.77, 35.21, 'IL'], [30.04, 31.24, 'EG'], [-26.2, 28.05, 'ZA'], [-33.92, 18.42, 'ZA'],
  [6.52, 3.38, 'NG'], [28.61, 77.21, 'IN'], [19.08, 72.88, 'IN'], [12.97, 77.59, 'IN'], [39.9, 116.4, 'CN'],
  [31.23, 121.47, 'CN'], [35.68, 139.69, 'JP'], [34.69, 135.5, 'JP'], [37.57, 126.98, 'KR'], [14.6, 120.98, 'PH'],
  [-33.87, 151.21, 'AU'], [-37.81, 144.96, 'AU'], [-31.95, 115.86, 'AU'], [-27.47, 153.03, 'AU'],
  [-36.85, 174.76, 'NZ'], [-41.29, 174.78, 'NZ'],
];

function km(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const r = Math.PI / 180;
  const h =
    Math.sin(((bLat - aLat) * r) / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLon - aLon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** The member's country: from the phone when it said, otherwise the nearest big city's (within 1,000 km). */
export function countryOf(location: Location | null | undefined): string | null {
  if (!location) return null;
  if (location.country) return location.country.toUpperCase();
  let best: string | null = null;
  let bestKm = 1000;
  for (const [lat, lon, code] of PLACES) {
    const d = km(location.latitude, location.longitude, lat, lon);
    if (d < bestKm) [best, bestKm] = [code, d];
  }
  return best;
}

/** About how much heights vary either side of the average that we start the range with. */
const SPREAD_CM = 9;

/**
 * A realistic starting range for the people the member wants to meet: the average height of
 * that gender where they live, give or take about 9 cm (roughly the middle 80% of people).
 */
export function suggestedHeightRange(
  seeking: Gender,
  location: Location | null | undefined,
): { minHeightCm: number; maxHeightCm: number; average: number; where: string | null } {
  const country = countryOf(location);
  const row = country ? AVERAGE_HEIGHT[country] : undefined;
  const average = (row ?? WORLD_AVERAGE)[seeking];
  return { minHeightCm: average - SPREAD_CM, maxHeightCm: average + SPREAD_CM, average, where: row?.name ?? null };
}
