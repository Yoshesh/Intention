import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

import { client, MODEL } from './claude.js';

/** What the matchmaker reads about one person. Same shape as src/lib/aiMatch.ts. */
export interface PersonCard {
  id: string;
  firstName: string;
  age: number;
  city: string;
  distanceKm?: number;
  bio: string;
  interests: string[];
  lifestyle: string[];
  /** Their Big Five scores in words, when they took the personality test. */
  personality?: string;
}

export const MatchChoice = z.object({
  id: z.string().describe('The id of the one person chosen, exactly as given.'),
  why: z
    .string()
    .describe('One warm sentence to the member ("you", and the other person’s first name) about what the two of them might enjoy or share. Only facts given; nothing invented.'),
});

const SYSTEM = `You are the matchmaker for Intention, an app that introduces people looking for real connections to one person a day. There's no swiping: you choose.

Pick the one person the member is most likely to really get along with: shared ways of spending time, compatible plans for life (kids, faith if it matters to either of them, habits, rhythm of the day), what their own words say about them, and personality where given (similar curiosity and sociability, and two warm, reliable, steady people tend to do well). Shared interests help, but a good conversation and compatible lives matter more than a long list in common. Do not judge or mention looks, and don't quote personality scores.`;

const describe = (c: PersonCard) =>
  [
    `${c.firstName} (id ${c.id}), ${c.age}, ${c.city}${c.distanceKm != null ? `, ${c.distanceKm} km away` : ''}`,
    `  About them: ${c.bio || '(no bio)'}`,
    `  Loves: ${c.interests.join(', ') || '(nothing listed)'}`,
    `  Life: ${c.lifestyle.join('; ')}`,
    ...(c.personality ? [`  Personality (Big Five): ${c.personality}`] : []),
  ].join('\n');

/** The AI's pick from the shortlist, or null if it declined or named nobody on it. */
export async function pickMatch(me: PersonCard, candidates: PersonCard[]): Promise<{ id: string; why: string } | null> {
  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(MatchChoice) },
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: `The member:\n${describe(me)}\n\nPeople they could meet today:\n${candidates.map(describe).join('\n\n')}\n\nWho should ${me.firstName} meet?`,
      },
    ],
  });
  const out = response.stop_reason === 'refusal' ? null : response.parsed_output;
  if (!out || !candidates.some((c) => c.id === out.id)) return null;
  return { id: out.id, why: out.why.trim().replace(/\s+/g, ' ').slice(0, 280) };
}
