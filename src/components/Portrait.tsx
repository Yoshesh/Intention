import { Image, View, type ViewStyle } from 'react-native';

import { radius } from '../theme';

/**
 * A soft illustrated portrait, drawn from simple shapes and seeded by the member's id.
 * Used for sample members (who have no photos) and anyone who hasn't added one yet.
 * Shows the real photo instead whenever there is one.
 */

const SKIN = ['#F6D7C3', '#EFC6A8', '#DFAA85', '#C08A62', '#94623F', '#6A432C'];
const HAIR = ['#2B211E', '#3D2A20', '#5C3A26', '#8A5733', '#C08B52', '#DDBB86', '#9A9390'];
const SHIRT = ['#D4AF6A', '#F2EBDD', '#7A2E2E', '#3F5A45', '#A9863F', '#1E2430', '#8C6A55'];
const BACKDROP = ['#3B3020', '#2C3327', '#2A2F38', '#40351F', '#352A33', '#3A2826'];

type HairStyle = 'short' | 'side' | 'long' | 'bun' | 'curly' | 'buzz';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export interface PortraitTraits {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  shirt: string;
  backdrop: string;
  beard: boolean;
  glasses: boolean;
}

export function portraitTraits(id: string, gender: 'man' | 'woman'): PortraitTraits {
  let h = hash(id);
  const pick = <T,>(xs: readonly T[]) => {
    const v = xs[h % xs.length];
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
    return v;
  };
  const styles: HairStyle[] = gender === 'woman' ? ['long', 'long', 'bun', 'curly', 'side', 'short'] : ['short', 'side', 'buzz', 'curly', 'short', 'side'];
  return {
    skin: pick(SKIN),
    hair: pick(HAIR),
    hairStyle: pick(styles),
    shirt: pick(SHIRT),
    backdrop: pick(BACKDROP),
    beard: gender === 'man' && pick([true, false, false]),
    glasses: pick([true, false, false, false]),
  };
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
  shape?: 'card' | 'circle';
  /** Height ÷ width for the card shape. */
  aspect?: number;
  style?: ViewStyle;
}) {
  const W = size;
  const H = shape === 'card' ? Math.round(size * aspect) : size;
  const frame: ViewStyle = {
    width: W,
    height: H,
    borderRadius: shape === 'card' ? radius.lg : W / 2,
    overflow: 'hidden',
  };

  if (photo) {
    return <Image source={{ uri: photo }} style={[frame as object, style as object]} accessibilityIgnoresInvertColors />;
  }

  const t = portraitTraits(id, gender);
  // Everything is laid out relative to the width; the figure sits on the bottom edge.
  const headW = W * 0.36;
  const headH = W * 0.44;
  const headTop = H - W * 0.98;
  const cx = W / 2;
  const abs = (left: number, top: number, w: number, h: number, extra: ViewStyle = {}): ViewStyle => ({
    position: 'absolute',
    left,
    top,
    width: w,
    height: h,
    ...extra,
  });

  const hairBack =
    t.hairStyle === 'long'
      ? abs(cx - W * 0.25, headTop - W * 0.03, W * 0.5, W * 0.62, { backgroundColor: t.hair, borderRadius: W * 0.22 })
      : t.hairStyle === 'curly'
        ? abs(cx - W * 0.25, headTop - W * 0.06, W * 0.5, W * 0.4, { backgroundColor: t.hair, borderRadius: W * 0.25 })
        : null;

  const hairTop: ViewStyle | null =
    t.hairStyle === 'buzz'
      ? abs(cx - headW / 2, headTop, headW, headH * 0.28, { backgroundColor: t.hair, borderTopLeftRadius: headW / 2, borderTopRightRadius: headW / 2, opacity: 0.85 })
      : t.hairStyle === 'side'
        ? abs(cx - headW / 2 - W * 0.01, headTop - W * 0.03, headW + W * 0.02, headH * 0.4, { backgroundColor: t.hair, borderTopLeftRadius: headW * 0.6, borderTopRightRadius: headW * 0.35, borderBottomLeftRadius: headW * 0.1 })
        : abs(cx - headW / 2 - W * 0.015, headTop - W * 0.035, headW + W * 0.03, headH * 0.42, { backgroundColor: t.hair, borderTopLeftRadius: headW * 0.55, borderTopRightRadius: headW * 0.55 });

  const eyeY = headTop + headH * 0.5;
  const eyeGap = headW * 0.2;
  const eye = (dx: number) => abs(cx + dx - W * 0.012, eyeY, W * 0.024, W * 0.024, { backgroundColor: '#2E2A2B', borderRadius: W });

  return (
    <View style={[frame, { backgroundColor: t.backdrop }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {hairBack ? <View style={hairBack} /> : null}
      {/* shoulders */}
      <View style={abs(cx - W * 0.42, H - W * 0.34, W * 0.84, W * 0.5, { backgroundColor: t.shirt, borderTopLeftRadius: W * 0.3, borderTopRightRadius: W * 0.3 })} />
      {/* neck */}
      <View style={abs(cx - W * 0.075, headTop + headH * 0.8, W * 0.15, W * 0.16, { backgroundColor: t.skin, borderRadius: W * 0.05 })} />
      {/* head */}
      <View style={abs(cx - headW / 2, headTop, headW, headH, { backgroundColor: t.skin, borderRadius: headW / 2 })} />
      {t.beard ? (
        <View style={abs(cx - headW * 0.4, headTop + headH * 0.66, headW * 0.8, headH * 0.34, { backgroundColor: t.hair, borderTopLeftRadius: headW * 0.12, borderTopRightRadius: headW * 0.12, borderBottomLeftRadius: headW * 0.4, borderBottomRightRadius: headW * 0.4, opacity: 0.55 })} />
      ) : null}
      {hairTop ? <View style={hairTop} /> : null}
      {t.hairStyle === 'bun' ? (
        <View style={abs(cx - W * 0.08, headTop - W * 0.12, W * 0.16, W * 0.14, { backgroundColor: t.hair, borderRadius: W * 0.08 })} />
      ) : null}
      {/* face */}
      <View style={eye(-eyeGap)} />
      <View style={eye(eyeGap)} />
      {t.glasses ? (
        <>
          <View style={abs(cx - eyeGap - W * 0.05, eyeY - W * 0.038, W * 0.1, W * 0.1, { borderRadius: W, borderWidth: Math.max(1, W * 0.008), borderColor: '#2E2A2B' })} />
          <View style={abs(cx + eyeGap - W * 0.05, eyeY - W * 0.038, W * 0.1, W * 0.1, { borderRadius: W, borderWidth: Math.max(1, W * 0.008), borderColor: '#2E2A2B' })} />
        </>
      ) : null}
      <View style={abs(cx - W * 0.045, eyeY + headH * 0.2, W * 0.09, W * 0.04, { borderBottomWidth: Math.max(1.5, W * 0.01), borderColor: t.beard ? '#F2E4DA' : '#9C5A4A', borderBottomLeftRadius: W * 0.05, borderBottomRightRadius: W * 0.05 })} />
      {/* cheeks */}
      <View style={abs(cx - eyeGap - W * 0.04, eyeY + headH * 0.12, W * 0.07, W * 0.04, { backgroundColor: '#E89A8A', borderRadius: W, opacity: t.beard ? 0 : 0.35 })} />
      <View style={abs(cx + eyeGap - W * 0.03, eyeY + headH * 0.12, W * 0.07, W * 0.04, { backgroundColor: '#E89A8A', borderRadius: W, opacity: t.beard ? 0 : 0.35 })} />
    </View>
  );
}
