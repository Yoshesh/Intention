import Anthropic from '@anthropic-ai/sdk';

/** One client for every endpoint. Reads ANTHROPIC_API_KEY (or an `ant auth login` profile) from the environment. */
export const client = new Anthropic();

export const MODEL = process.env.INTENTION_MODEL ?? process.env.INTENTION_PHOTO_MODEL ?? 'claude-opus-5-5';

export const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
export type AllowedType = (typeof ALLOWED_TYPES)[number];

export interface ImageInput {
  data: string; // base64, no data: prefix
  mediaType: AllowedType;
}

export function imageBlock(img: ImageInput) {
  return { type: 'image' as const, source: { type: 'base64' as const, media_type: img.mediaType, data: img.data } };
}
