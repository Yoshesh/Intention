/**
 * When the app runs as a web page inside Claude (the preview link), it can ask Claude directly,
 * on the viewer's own Claude account and with their permission. The phone app never has this:
 * there, the AI features go through our server (see api.ts).
 */

type Img = { data: string; mediaType: string };

interface SampleError {
  code: string;
}

interface Sample {
  json<T>(input: string, options?: { images?: Blob[]; modelTier?: 'quick' | 'default' | 'complex' }): Promise<T>;
  limits(): Promise<{ images?: { maxCount: number } }>;
}

let sample: Promise<Sample | null> | null = null;

/** The page's Claude, or null when there isn't one (always null in the phone app). */
export function pageClaude(): Promise<Sample | null> {
  if (!sample) {
    const host = (globalThis as { claude?: { use(name: string): Promise<unknown> } }).claude;
    sample = host?.use ? (host.use('sample') as Promise<Sample | null>).catch(() => null) : Promise.resolve(null);
  }
  return sample;
}

function toBlob({ data, mediaType }: Img): Blob {
  const bin = atob(data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mediaType });
}

export type AskResult<T> = { ok: true; value: T } | { ok: false; code: string };

/** Asks the page's Claude for JSON about some images. Never throws. */
export async function askClaude<T>(prompt: string, images: Img[], modelTier: 'quick' | 'default' = 'default'): Promise<AskResult<T>> {
  const claude = await pageClaude();
  if (!claude) return { ok: false, code: 'unavailable' };
  try {
    if (images.length) {
      const limits = await claude.limits().catch(() => null);
      if (!limits?.images || images.length > limits.images.maxCount) return { ok: false, code: 'images_unavailable' };
    }
    const value = await claude.json<T>(prompt, { images: images.length ? images.map(toBlob) : undefined, modelTier });
    return { ok: true, value };
  } catch (e) {
    return { ok: false, code: (e as SampleError)?.code ?? 'upstream_error' };
  }
}
