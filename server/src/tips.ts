import { z } from 'zod';

/** Profile coaching: what the app sends, and what comes back. */
export const TIP_AREAS = ['bio', 'photos', 'interests', 'lifestyle', 'verification'] as const;
export type TipArea = (typeof TIP_AREAS)[number];

export interface ProfileForTips {
  firstName: string;
  age: number;
  bio: string;
  interests: string[];
  /** Short readable facts, e.g. "Open to kids", "Drinks socially". */
  lifestyle: string[];
  photoCount: number;
  verified: boolean;
}

export const ProfileTips = z.object({
  summary: z.string().describe('One warm sentence on how the profile comes across right now, speaking to the member as "you".'),
  strengths: z.array(z.string()).describe('One to three specific things that already feel genuine. Short.'),
  tips: z
    .array(
      z.object({
        area: z.enum(TIP_AREAS),
        title: z.string().describe('A short, friendly headline, at most eight words.'),
        suggestion: z.string().describe('One to three sentences: what to change and why it helps someone get to know the real you.'),
        example: z
          .string()
          .nullable()
          .describe('For bio tips, a rewritten line in their own voice built only from facts they gave. Otherwise null.'),
      }),
    )
    .describe('Two to five tips, most helpful first.'),
});
export type ProfileTips = z.infer<typeof ProfileTips>;

/** Keeps the response to what the app can show. Exported for tests. */
export function tidyTips(t: ProfileTips): ProfileTips {
  return {
    summary: t.summary.trim(),
    strengths: t.strengths.map((s) => s.trim()).filter(Boolean).slice(0, 3),
    tips: t.tips.filter((x) => x.title.trim() && x.suggestion.trim()).slice(0, 5),
  };
}
