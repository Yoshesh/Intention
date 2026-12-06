import { Image, View, type ViewStyle } from 'react-native';

import { radius } from '../theme';

/**
 * A tonal silhouette portrait (head, hair and shoulders a few shades lighter than a deep jewel-tone
 * backdrop, framed by a thin gold rule), seeded by the member's id. Used for sample members, who
 * have no photos, and anyone who hasn't added one yet. Deliberately not a face: it never pretends
 * to be a real person. Shows the real photo instead whenever there is one.
 */

/** Jewel tones: [backdrop, figure]. Emerald, garnet, sapphire, amethyst, teal, bronze, indigo. */
const TONES: readonly [string, string][] = [
  ['#0A2A20', '#174A3A'],
  ['#320A13', '#5A1A2A'],
  ['#091C35', '#183A63'],
  ['#260D2F', '#46225A'],
  ['#072930', '#124A55'],
  ['#2F1C07', '#5C3B12'],
  ['#11143D', '#262B6A'],
];
const GOLD_RULE = 'rgba(232,178,58,0.55)';

type HairStyle = 'short' | 'side' | 'long' | 'bun' | 'curly' | 'buzz';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export interface PortraitTraits {
  figure: string;
  hairStyle: HairStyle;
  backdrop: string;
}

export function portraitTraits(id: string, gender: 'man' | 'woman'): PortraitTraits {
  let h = hash(id);
  const pick = <T,>(xs: readonly T[]) => {
    const v = xs[h % xs.length];
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
    return v;
  };
  const styles: HairStyle[] = gender === 'woman' ? ['long', 'long', 'bun', 'curly', 'side', 'short'] : ['short', 'side', 'buzz', 'curly', 'short', 'side'];
  const [backdrop, figure] = pick(TONES);
  return { figure, hairStyle: pick(styles), backdrop };
}

export function Portrait({
  id,
  gender,
  photo,
  size,
  shape = 'card',
  aspect = 1.25,
  style,
}: {
  id: string;
  gender: 'man' | 'woman';
  photo?: string;
  size: number;
  /** 'card' is a tall frame; 'square' is a small rounded tile for lists and headers. */
  shape?: 'card' | 'square';
  /** Height ÷ width for the card shape. */
  aspect?: number;
  style?: ViewStyle;
}) {
  const W = size;
  const H = shape === 'card' ? Math.round(size * aspect) : size;
  const frame: ViewStyle = {
    width: W,
    height: H,
    // Small tiles get proportionally rounder corners so they don't look like hard squares.
    borderRadius: shape === 'card' ? radius.lg : Math.max(6, Math.round(W * 0.22)),
    overflow: 'hidden',
  };
  // A gold hairline inset from the edge, like a mount in a picture frame. Only on frames big enough to carry it.
  const inset = W >= 80 ? Math.max(6, Math.round(W * 0.04)) : 0;

  if (photo) {
    return <Image source={{ uri: photo }} style={[frame as object, style as object]} accessibilityIgnoresInvertColors />;
  }

  const t = portraitTraits(id, gender);
  // Everything is laid out relative to the figure's size F; the figure sits on the bottom edge.
  // Small square tiles get a slightly smaller figure, so the head has room above it.
  const F = shape === 'square' ? W * 0.84 : W;
  const headW = F * 0.36;
  const headH = F * 0.44;
  const headTop = H - F * 0.98;
  const cx = W / 2;
  const abs = (left: number, top: number, w: number, h: number, extra: ViewStyle = {}): ViewStyle => ({
    position: 'absolute',
    left,
    top,
    width: w,
    height: h,
    ...extra,
  });

  const c = t.figure;
  const hairBack =
    t.hairStyle === 'long'
      ? abs(cx - F * 0.24, headTop - F * 0.02, F * 0.48, F * 0.6, { backgroundColor: c, borderTopLeftRadius: F * 0.22, borderTopRightRadius: F * 0.22, borderBottomLeftRadius: F * 0.04, borderBottomRightRadius: F * 0.04 })
      : t.hairStyle === 'curly'
        ? abs(cx - F * 0.25, headTop - F * 0.06, F * 0.5, F * 0.4, { backgroundColor: c, borderRadius: F * 0.25 })
        : null;

  // Hair on top: hugs the head (no square corners sticking out), slightly asymmetric for a side part.
  const hairTop: ViewStyle | null =
    t.hairStyle === 'buzz'
      ? null
      : abs(cx - headW * 0.53, headTop - F * 0.03, headW * 1.06, headH * 0.5, {
          backgroundColor: c,
          borderTopLeftRadius: headW * (t.hairStyle === 'side' ? 0.62 : 0.53),
          borderTopRightRadius: headW * (t.hairStyle === 'side' ? 0.42 : 0.53),
          borderBottomLeftRadius: headW * 0.2,
          borderBottomRightRadius: headW * 0.2,
        });

  return (
    <View style={[frame, { backgroundColor: t.backdrop }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* a faint diagonal sheen across the top half */}
      <View style={abs(-W * 0.2, -H * 0.55, W * 1.4, H, { backgroundColor: '#FFFFFF', opacity: 0.035, transform: [{ rotate: '-18deg' }] })} />
      {/* the gold mount sits behind the figure, so the sitter stands in front of the frame */}
      {inset ? <View style={abs(inset, inset, W - inset * 2, H - inset * 2, { borderWidth: 1, borderColor: GOLD_RULE, borderRadius: Math.max(4, radius.lg - inset / 2) })} /> : null}
      {hairBack ? <View style={hairBack} /> : null}
      {/* shoulders: sloping down from the neck, so it reads as a person (squared-off ones looked like a chair back) */}
      <View style={abs(cx - F * 0.4, H - F * 0.3, F * 0.8, F * 0.6, { backgroundColor: c, borderTopLeftRadius: F * 0.34, borderTopRightRadius: F * 0.34 })} />
      {/* neck, running down into the shoulders */}
      <View style={abs(cx - F * 0.075, headTop + headH * 0.7, F * 0.15, F * 0.26, { backgroundColor: c, borderRadius: F * 0.05 })} />
      {/* head */}
      <View style={abs(cx - headW / 2, headTop, headW, headH, { backgroundColor: c, borderRadius: headW / 2 })} />
      {hairTop ? <View style={hairTop} /> : null}
      {/* a smooth dark floor, built from thin stacked bands, so the bottom settles into the card */}
      {Array.from({ length: 12 }, (_, i) => {
        const h = H * 0.36 * ((12 - i) / 12);
        return <View key={i} style={abs(0, H - h, W, h, { backgroundColor: '#000000', opacity: 0.045 })} />;
      })}
      {t.hairStyle === 'bun' ? <View style={abs(cx - F * 0.08, headTop - F * 0.12, F * 0.16, F * 0.14, { backgroundColor: c, borderRadius: F * 0.08 })} /> : null}
    </View>
  );
}
