import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';

import { client, imageBlock, MODEL, type ImageInput } from './claude.js';
import { ProfileTips, tidyTips, type ProfileForTips } from './tips.js';

const SYSTEM = `You are a warm, honest profile coach for Intention, a dating app only for people looking for a serious relationship. Each member gets one match a day, so the profile has to help one person really get to know them.

Your goal is authenticity, not polish. Help the member sound and look like themselves:
- Bio: replace generic lines ("love to laugh", "work hard play hard", "looking for my partner in crime") with specifics only they could write. Encourage a detail about everyday life and a hint of what they want in a relationship. Quote their words when you point something out.
- Photos: you see their photos. Suggest recent, unfiltered photos in natural light, a clear smile, at least one full-length or doing-something photo, and photos that show their interests. Point out sunglasses, heavy filters, group shots, or all-selfie sets when you see them.
- Interests and lifestyle: suggest naming one they could talk about for an hour, or answering honestly where it matters for a long-term match.
- Verification: if they are not verified, suggest it, because verified members are trusted more.

Never comment on their attractiveness, face, body, weight, skin, age or anything they cannot change, and never suggest changing how they look. Never invent facts about them. Keep the tone kind and encouraging, like a good friend who tells the truth.`;

export async function profileTips(profile: ProfileForTips, photos: ImageInput[]): Promise<ProfileTips | null> {
  const facts = [
    `First name: ${profile.firstName}, age ${profile.age}`,
    `Bio: ${profile.bio ? `"${profile.bio}"` : '(empty)'}`,
    `Interests: ${profile.interests.join(', ') || '(none)'}`,
    `Lifestyle: ${profile.lifestyle.join(' · ') || '(not set)'}`,
    `Photos: ${profile.photoCount}${photos.length ? ' (shown below)' : ''}`,
    `Selfie-verified: ${profile.verified ? 'yes' : 'no'}`,
  ].join('\n');

  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 8000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // if the model declines, the API retries on a fallback model in the same call
    output_config: { effort: 'medium', format: betaZodOutputFormat(ProfileTips) },
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: `Here is my profile:\n\n${facts}` },
          ...photos.map(imageBlock),
          { type: 'text', text: 'How can I make it feel more like the real me?' },
        ],
      },
    ],
  });

  if (response.stop_reason === 'refusal' || !response.parsed_output) return null;
  return tidyTips(response.parsed_output);
}
