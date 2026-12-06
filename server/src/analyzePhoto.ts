import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { DUPLICATE_REASON, PhotoAssessment, PUBLISHED_REASON, toResult, type PhotoResult } from './assessment.js';
import { client, imageBlock, MODEL, type ImageInput } from './claude.js';
import { findOnWeb, isFoundOnline } from './webSearch.js';

const SYSTEM = `You review photos uploaded to Intention, a dating app for people looking for real connections.

The first image is a photo the member wants to add. Any further images are photos already on their profile.

First check that the first image can be used as a profile photo: a genuine photograph of a real person (not a drawing, AI-generated image, screenshot, or a picture of a celebrity or of another screen), exactly one person, their face at least partly visible if it is their main photo (their other photos may be full-body or activity shots where the face is small, turned away or hidden), not someone who clearly looks under 18, appropriate, a personal photo rather than a published one (press, red carpet, stage, magazine, promotional, stock, watermarked), not obviously a different person from their other photos (be generous: photos of one person vary a lot), and not the very same shot as one of them. Members have already confirmed they are 18 or older, so young-looking adults are fine. Never try to work out who anyone is; only compare the images with each other.

Nothing about how attractive anyone is matters here; only whether the photo can be used.
`;


export { ALLOWED_TYPES, type AllowedType } from './claude.js';

/** `main`: this is the member's main photo, which must show their face. */
export async function analyzePhoto(photo: ImageInput, others: ImageInput[] = [], main = others.length === 0): Promise<PhotoResult> {
  // Look the photo up on the web while Claude reviews it.
  const [web, response] = await Promise.all([
    findOnWeb(photo.data),
    client.beta.messages.parse({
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
            imageBlock(photo),
            ...others.map(imageBlock),
            {
              type: 'text',
              text: others.length
                ? `Review the first photo${main ? ', which will be their main photo' : ''}. The other ${others.length} ${others.length === 1 ? 'is' : 'are'} already on their profile.`
                : 'Review this photo, which will be their main photo. There are no other photos on their profile yet.',
            },
          ],
        },
      ],
    }),
  ]);

  // The very same file as one already on the profile.
  if (others.some((o) => o.data === photo.data)) return { accepted: false, reason: DUPLICATE_REASON };

  // Already all over the web: not their own photo, whatever else is true.
  if (web && isFoundOnline(web)) return { accepted: false, reason: PUBLISHED_REASON };

  // A decline (even after fallback) means we can't assess the photo: accept it for now.
  if (response.stop_reason === 'refusal' || !response.parsed_output) {
    return { accepted: true };
  }
  return toResult(response.parsed_output, others.length > 0, main);
}
