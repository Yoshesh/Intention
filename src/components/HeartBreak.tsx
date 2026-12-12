import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, space, type } from '../theme';
import { Button } from './ui';

const SIZE = 132;
const native = Platform.OS !== 'web';

/** A zigzag down the middle of the heart, as joined segments: centre, length and angle of each. */
const CRACK = (() => {
  const pts = [
    [0.5, 0.2],
    [0.43, 0.34],
    [0.56, 0.47],
    [0.44, 0.6],
    [0.54, 0.72],
    [0.5, 0.82],
  ].map(([x, y]) => [x * SIZE, y * SIZE]);
  return pts.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = pts[i];
    return { x: (x1 + x2) / 2, y: (y1 + y2) / 2, length: Math.hypot(x2 - x1, y2 - y1) + 2, angle: Math.atan2(y2 - y1, x2 - x1) };
  });
})();

/**
 * A breaking heart: it pops in, trembles, cracks down the middle, and the two halves fall apart.
 * Shown when you let someone go ("you") and when someone lets you go ("them"), with a kind word after.
 * With Reduce Motion on, it shows the broken heart and the words without the movement.
 */
export function HeartBreak({
  visible,
  variant,
  name,
  action,
  onDone,
}: {
  visible: boolean;
  variant: 'you' | 'them';
  name: string;
  /** The button under the words. */
  action: string;
  onDone: () => void;
}) {
  const appear = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const crack = useRef(new Animated.Value(0)).current;
  const split = useRef(new Animated.Value(0)).current;
  const words = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    for (const v of [appear, shake, crack, split, words]) v.setValue(0);
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) {
          for (const v of [appear, crack, words]) v.setValue(1);
          split.setValue(0.35);
          return;
        }
        const t = (v: Animated.Value, toValue: number, duration: number, easing = Easing.out(Easing.cubic)) =>
          Animated.timing(v, { toValue, duration, easing, useNativeDriver: native });
        Animated.sequence([
          Animated.spring(appear, { toValue: 1, friction: 5, tension: 120, useNativeDriver: native }),
          Animated.delay(150),
          // A tremble...
          t(shake, 1, 70),
          t(shake, -1, 90),
          t(shake, 0.7, 80),
          t(shake, -0.5, 80),
          t(shake, 0, 70),
          // ...the crack...
          t(crack, 1, 140),
          Animated.delay(220),
          // ...and the halves fall away, with the words coming up.
          Animated.parallel([t(split, 1, 900, Easing.in(Easing.quad)), Animated.sequence([Animated.delay(350), t(words, 1, 500)])]),
        ]).start();
      });
    return () => {
      cancelled = true;
    };
  }, [visible, appear, shake, crack, split, words]);

  const half = (side: -1 | 1) => ({
    opacity: split.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.9, 0.35] }),
    transform: [
      { translateX: split.interpolate({ inputRange: [0, 1], outputRange: [0, side * 34] }) },
      { translateY: split.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, -6, 34] }) },
      { rotate: split.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${side * 24}deg`] }) },
    ],
  });

  const title = variant === 'you' ? `You let ${name} go` : `${name} has moved on`;
  const body =
    variant === 'you'
      ? 'Thank you for being honest. That kindness matters here. Someone new arrives tomorrow.'
      : "It happens, and it isn't a judgement on you. The right person is still out there.";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDone}>
      <View style={s.backdrop}>
        <View style={s.center} accessibilityRole="alert" accessibilityLabel={`${title}. ${body}`}>
          <Animated.View
            style={[
              s.heart,
              {
                opacity: appear.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
                transform: [
                  { scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                  { rotate: shake.interpolate({ inputRange: [-1, 1], outputRange: ['-7deg', '7deg'] }) },
                ],
              },
            ]}
          >
            <Animated.View style={[s.halfBox, { left: 0, width: SIZE / 2 + 1 }, half(-1)]}>
              <Ionicons name="heart" size={SIZE} color={colors.gold} style={{ position: 'absolute', left: 0 }} />
            </Animated.View>
            <Animated.View style={[s.halfBox, { left: SIZE / 2 }, half(1)]}>
              <Ionicons name="heart" size={SIZE} color={colors.gold} style={{ position: 'absolute', left: -SIZE / 2 }} />
            </Animated.View>
            {/* The jagged crack down the middle, just before it breaks. */}
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: Animated.multiply(crack, split.interpolate({ inputRange: [0, 0.15], outputRange: [1, 0], extrapolate: 'clamp' })) }]} pointerEvents="none">
              {CRACK.map((c, i) => (
                <View key={i} style={[s.crack, { left: c.x - c.length / 2, top: c.y - 1.5, width: c.length, transform: [{ rotate: `${c.angle}rad` }] }]} />
              ))}
            </Animated.View>
          </Animated.View>

          <Animated.View style={{ opacity: words, transform: [{ translateY: words.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }], alignItems: 'center' }}>
            <Text style={s.title}>{title}</Text>
            <Text style={[type.body, s.body]}>{body}</Text>
            <Button title={action} onPress={onDone} style={{ alignSelf: 'stretch', marginTop: space.xl }} />
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: space.xl },
  center: { alignItems: 'center', maxWidth: 380, width: '100%', alignSelf: 'center' },
  heart: { width: SIZE, height: SIZE, marginBottom: space.xxl + space.xl },
  halfBox: { position: 'absolute', top: 0, width: SIZE / 2, height: SIZE, overflow: 'hidden' },
  crack: { position: 'absolute', height: 3, borderRadius: 2, backgroundColor: colors.bg },
  title: { ...type.title, fontFamily: fonts.serif, textAlign: 'center' },
  body: { color: colors.muted, textAlign: 'center', marginTop: space.sm },
});
