import * as ExpoLocation from 'expo-location';
import { Platform } from 'react-native';

import { distanceKm } from './matching';
import { CITIES } from './options';
import type { Location } from './types';

/**
 * Keeps a member's own location current while the app is open, so their next match is near
 * where they are now. Foreground only: nothing runs in the background, and it never prompts on
 * its own. Positions are rounded to about 1 km, and matches only ever see the city and a rough
 * distance.
 */

/** Only move the profile when the member has really moved, not when GPS jitters. */
export const MIN_MOVE_KM = 5;
/** Don't ask the GPS more often than this. */
export const CHECK_EVERY_MS = 30 * 60 * 1000;

/** Rounds to 2 decimal places, about 1 km, so we never keep a precise home address. */
export function coarse(n: number): number {
  return Math.round(n * 100) / 100;
}

export function hasMovedEnough(from: Location | null | undefined, to: Location, minKm = MIN_MOVE_KM): boolean {
  return !from || distanceKm(from, to) >= minKm;
}

/** Used as the place name when we can't tell which town someone is in. */
export const UNKNOWN_PLACE = 'Near you';

/** A readable place name when the phone can't look one up (e.g. on the web). */
export function nearestCityName(latitude: number, longitude: number): string {
  let best: { city: string; km: number } | null = null;
  for (const c of CITIES) {
    const km = distanceKm(c, { latitude, longitude });
    if (!best || km < best.km) best = { city: c.city, km };
  }
  return best && best.km <= 60 ? best.city : UNKNOWN_PLACE;
}

/**
 * Reads where the member is now, coarsely. With `ask: false` it only works if they've already
 * allowed location, and returns null otherwise.
 */
export async function readCurrentLocation({ ask }: { ask: boolean }): Promise<Location | null> {
  const perm = ask ? await ExpoLocation.requestForegroundPermissionsAsync() : await ExpoLocation.getForegroundPermissionsAsync();
  if (perm.status !== 'granted') return null;
  const pos = await ExpoLocation.getCurrentPositionAsync({ accuracy: ExpoLocation.Accuracy.Low });
  const latitude = coarse(pos.coords.latitude);
  const longitude = coarse(pos.coords.longitude);
  let city = nearestCityName(latitude, longitude);
  let country: string | undefined;
  if (Platform.OS !== 'web') {
    try {
      const [place] = await ExpoLocation.reverseGeocodeAsync({ latitude, longitude });
      city = place?.city ?? place?.subregion ?? place?.region ?? city;
      country = place?.isoCountryCode ?? undefined;
    } catch {
      // Best-effort: keep the nearest-city name.
    }
  }
  return country ? { city, latitude, longitude, country } : { city, latitude, longitude };
}
