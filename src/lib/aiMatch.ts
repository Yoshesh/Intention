/**
 * The AI matchmaker: given the member and a shortlist of people who fit the few things they chose
 * (who, ages, how far), it picks the one it thinks they'll most likely get along with, and
 * writes one sentence on why. In the phone app this goes through our server; inside Claude (the
 * preview link) the page asks Claude directly. Without either, the app uses its own scoring.
 *
 * Only words go to the AI here: no photos. Nothing about how anyone looks is ever used to match people.
 */
import { apiEnabled, post } from './api';
import { askClaude, pageClaude } from './claudeInPage';
import type { MatchPick } from './dailyMatch';
import { ageOn, distanceKm } from './matching';
import { KIDS_ON_PROFILE } from './options';
import type { Profile } from './types';

/** What the AI reads about one person. Same shape as server/src/pickMatch.ts. */
export interface PersonCard {
  id: string;
  firstName: string;
  age: number;
  city: string;
  /** Only on candidates: how far they are from the member. */
  distanceKm?: number;
  bio: string;
  interests: string[];
  lifestyle: string[];
}

export function personCard(p: Profile, from?: Profile, today: Date = new Date()): PersonCard {
  const l = p.lifestyle;
  return {
    id: p.id,
    firstName: p.firstName,
    age: ageOn(p.birthdate, today),
    city: p.location.city,
    ...(from ? { distanceKm: Math.round(distanceKm(from.location, p.location)) } : {}),
    bio: p.bio.slice(0, 500),
    interests: p.interests.slice(0, 12),
    lifestyle: [
      KIDS_ON_PROFILE[l.kids] ?? l.kids,
      `faith: ${l.religion} (${l.religionImportance === 'very' ? 'very important to them' : l.religionImportance === 'somewhat' ? 'somewhat important' : 'not important'})`,
      `drinks ${l.drinking}`,
      `smokes ${l.smoking}`,
      `exercises ${l.exercise}`,
      `diet: ${l.diet}`,
      l.schedule === 'early-bird' ? 'early bird' : l.schedule === 'night-owl' ? 'night owl' : 'flexible schedule',
    ],
  };
}

const describe = (c: PersonCard) =>
  [
    `${c.firstName} (id ${c.id}), ${c.age}, ${c.city}${c.distanceKm != null ? `, ${c.distanceKm} km away` : ''}`,
    `  About them: ${c.bio || '(no bio)'}`,
    `  Loves: ${c.interests.join(', ') || '(nothing listed)'}`,
    `  Life: ${c.lifestyle.join('; ')}`,
  ].join('\n');

/** The question; mirrored by server/src/pickMatch.ts. */
export function matchPrompt(me: PersonCard, candidates: PersonCard[]): string {
  return `You are the matchmaker for Intention, an app that introduces people looking for real connections to one person a day. There's no swiping: you choose.

Pick the one person ${me.firstName} is most likely to really get along with: shared ways of spending time, compatible plans for life (kids, faith if it matters to either of them, habits, rhythm of the day), and what their own words say about them. Shared interests help, but a good conversation and compatible lives matter more than a long list in common. Do not judge or mention looks.

${me.firstName}:
${describe(me)}

People they could meet today:
${candidates.map(describe).join('\n\n')}

Then write "why": one warm sentence to ${me.firstName} (say "you" and use the other person's first name) about what the two of them might enjoy or share. Use only facts listed above; don't invent anything.

Reply with only JSON like {"id": "<one of the ids above>", "why": "..."}`;
}

/** Tidies the AI's answer; null unless it names one of the candidates. */
export function readPick(raw: unknown, candidates: PersonCard[]): MatchPick | null {
  const r = raw as { id?: unknown; why?: unknown } | null;
  const id = typeof r?.id === 'string' ? r.id.trim() : '';
  if (!candidates.some((c) => c.id === id)) return null;
  const why = typeof r?.why === 'string' ? r.why.trim().replace(/\s+/g, ' ').slice(0, 280) : '';
  return { id, ...(why ? { why } : {}) };
}

/** Whether an AI matchmaker is available: our server, Claude in the page, or neither. */
export async function aiMatchmaker(): Promise<'server' | 'page' | null> {
  if (apiEnabled) return 'server';
  return (await pageClaude()) ? 'page' : null;
}

/** Asks the AI to choose. Null when it can't (the app then uses the top of the shortlist). */
export async function pickWithAI(me: Profile, candidates: Profile[]): Promise<MatchPick | null> {
  if (candidates.length === 0) return null;
  const mine = personCard(me);
  const theirs = candidates.map((c) => personCard(c, me));
  if (apiEnabled) {
    return readPick(await post('/match/pick', { me: mine, candidates: theirs }), theirs);
  }
  const asked = await askClaude(matchPrompt(mine, theirs), [], 'default');
  return asked.ok ? readPick(asked.value, theirs) : null;
}
