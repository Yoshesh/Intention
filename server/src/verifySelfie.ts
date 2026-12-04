import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';

import { client, imageBlock, MODEL, type ImageInput } from './claude.js';
import { CHALLENGES, SelfieAssessment, toVerification, type ChallengeId, type VerificationResult } from './verification.js';

const SYSTEM = `You help members of Intention, a dating app for serious relationships, prove their profile photos are really them. The member has agreed to this check.

You get a selfie the member has just taken with their phone's front camera while doing a gesture we asked for, followed by their profile photos. Decide:
- whether the selfie is a live camera photo (not a photo of a printed picture or another screen, a screenshot, a drawing, or an AI-generated image),
- whether exactly one face is clearly visible,
- whether they are doing the requested gesture,
- whether the selfie and every profile photo show the same person.

You are only comparing these images with each other. Do not try to work out who the person is, and do not mention names. Differences in hairstyle, glasses, makeup, lighting, age of the photo or camera angle are normal. When you genuinely cannot tell whether it is the same person, answer false: the member can simply try again.`;

export async function verifySelfie(selfie: ImageInput, challenge: ChallengeId, photos: ImageInput[]): Promise<VerificationResult> {
  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // if the model declines, the API retries on a fallback model in the same call
    output_config: { effort: 'low', format: betaZodOutputFormat(SelfieAssessment) },
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: `Live selfie. We asked them to be photographed ${CHALLENGES[challenge]}:` },
          imageBlock(selfie),
          { type: 'text', text: `Their ${photos.length} profile photo${photos.length === 1 ? '' : 's'}:` },
          ...photos.map(imageBlock),
          { type: 'text', text: 'Check this verification selfie.' },
        ],
      },
    ],
  });

  // A decline (even after fallback) means we couldn't check: let them carry on unverified and try again later.
  if (response.stop_reason === 'refusal' || !response.parsed_output) {
    return { status: 'unavailable', reason: 'We couldn’t complete the check right now. You can carry on and verify later from your profile.' };
  }
  return toVerification(response.parsed_output, challenge);
}
