import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { PhotoAssessment, toResult, type PhotoResult } from './assessment.js';

const SYSTEM = `You review photos uploaded to Intention, a dating app for people seeking serious relationships.

For each photo, first check that it can be used as a profile photo: exactly one person, face clearly visible, clearly an adult, and appropriate.

Then give a looks score from 1 to 10 for how appealing the photo is likely to be to a typical dating-app viewer. The score is never shown to anyone; it only sets a starting point for matching people with similar scores, and it is quickly replaced by how real conversations go. 5.5 is average; use the full range.

Base the score only on things the person shapes and the photo shows: grooming, styling, expression and warmth, posture, photo quality, lighting and framing.

Never let any of these affect the score, in either direction: race, ethnicity, skin tone, national origin, religion or religious dress, disability or visible medical conditions, or body size. People who differ only in these must receive the same score.

If any check fails, still return your best looks_score, but the photo will not be used.`;

const client = new Anthropic(); // reads ANTHROPIC_API_KEY (or an `ant auth login` profile) from the environment

const MODEL = process.env.INTENTION_PHOTO_MODEL ?? 'claude-opus-5-5';

export const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
export type AllowedType = (typeof ALLOWED_TYPES)[number];

export async function analyzePhoto(base64: string, mediaType: AllowedType): Promise<PhotoResult> {
  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // if the model declines, the API retries on a fallback model in the same call
    output_config: { effort: 'low', format: betaZodOutputFormat(PhotoAssessment) },
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
          { type: 'text', text: 'Review this profile photo.' },
        ],
      },
    ],
  });

  // A decline (even after fallback) means we can't assess the photo: accept it, unscored.
  if (response.stop_reason === 'refusal' || !response.parsed_output) {
    return { accepted: true, score: null };
  }
  return toResult(response.parsed_output);
}
