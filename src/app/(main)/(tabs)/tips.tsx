import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button, Screen } from '../../../components/ui';
import { aiCoach, getProfileTips, type ProfileTips, type TipArea } from '../../../lib/profileTips';
import { useAppState } from '../../../state/AppState';
import type { Step } from '../../../state/Draft';
import { useEditStep } from '../../../state/useEditStep';
import { colors, fonts, radius, shadow, space, type } from '../../../theme';

const AREA: Record<TipArea, { label: string; emoji: string; step: Step; action: string }> = {
  bio: { label: 'Bio', emoji: '✍️', step: 'about', action: 'Edit my bio' },
  photos: { label: 'Photos', emoji: '📷', step: 'photos', action: 'Update photos' },
  interests: { label: 'Interests', emoji: '🌱', step: 'interests', action: 'Edit interests' },
  lifestyle: { label: 'Lifestyle', emoji: '🏡', step: 'lifestyle', action: 'Edit lifestyle' },
  verification: { label: 'Trust', emoji: '🤳', step: 'verify', action: 'Verify now' },
};

// Tips for the last profile we asked about, so switching tabs doesn't ask again.
let cache: { key: string; tips: ProfileTips } | null = null;

export default function TipsScreen() {
  const { profile } = useAppState();
  const edit = useEditStep();
  const key = profile ? JSON.stringify(profile) : '';
  const [tips, setTips] = useState<ProfileTips | null>(cache?.key === key ? cache.tips : null);
  const [loading, setLoading] = useState(false);
  const [coach, setCoach] = useState<'server' | 'page' | null>(null);
  useEffect(() => {
    aiCoach().then(setCoach);
  }, []);

  const load = async (askPage = false) => {
    if (!profile) return;
    setLoading(true);
    try {
      const t = await getProfileTips(profile, { askPage });
      cache = { key, tips: t };
      setTips(t);
    } finally {
      setLoading(false);
    }
  };

  // Ask again whenever the profile changes.
  useEffect(() => {
    if (cache?.key !== key) load(false);
    else setTips(cache.tips);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!profile) return null;

  return (
    <Screen>
      <Text style={[type.title, { marginBottom: space.xs }]}>Be more you</Text>
      <Text style={[type.body, { color: colors.muted, marginBottom: space.xl }]}>
        Honest, specific profiles start better conversations. Here's what would help yours.
      </Text>

      {!tips || loading ? (
        <View style={s.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={type.small}>Reading your profile…</Text>
        </View>
      ) : (
        <>
          <View style={s.summary}>
            <Text style={type.quote}>{tips.summary}</Text>
          </View>

          {tips.strengths.length ? (
            <View style={s.strengths}>
              <Text style={[type.label, { color: colors.sage, marginBottom: space.sm }]}>What's already working</Text>
              {tips.strengths.map((t) => (
                <Text key={t} style={[type.body, { marginTop: 2 }]}>
                  <Text style={{ color: colors.sage }}>✓ </Text>
                  {t}
                </Text>
              ))}
            </View>
          ) : null}

          {tips.tips.map((t, i) => {
            const a = AREA[t.area] ?? AREA.bio;
            return (
              <View key={`${t.area}-${i}`} style={s.tip}>
                <Text style={s.area}>
                  {a.emoji}  {a.label}
                </Text>
                <Text style={[type.heading, { fontFamily: fonts.serif, fontSize: 19, marginBottom: space.xs }]}>{t.title}</Text>
                <Text style={[type.body, { color: colors.muted }]}>{t.suggestion}</Text>
                {t.example ? (
                  <View style={s.example}>
                    <Text style={[type.small, { marginBottom: 2 }]}>Something like:</Text>
                    <Text style={type.quote}>“{t.example}”</Text>
                  </View>
                ) : null}
                <Button title={a.action} variant="soft" onPress={() => edit(a.step)} style={{ marginTop: space.md, minHeight: 44 }} />
              </View>
            );
          })}

          {coach === 'page' && tips.source === 'quick' ? (
            <View style={s.coach}>
              <Text style={[type.label, { marginBottom: space.xs }]}>Want a closer read?</Text>
              <Text style={[type.small, { marginBottom: space.md }]}>Claude can read your bio and look at your photos, then give you personal tips. It uses your Claude account.</Text>
              <Button title="✨  Get personal tips from Claude" onPress={() => load(true)} />
            </View>
          ) : (
            <Button title="Check again" variant="ghost" onPress={() => load(tips.source === 'ai' && coach === 'page')} />
          )}
          <Text style={[type.small, { textAlign: 'center', marginTop: space.sm }]}>
            {tips.source === 'ai'
              ? 'Written by Claude from your profile and photos. Only you see these.'
              : coach
                ? 'Quick tips from a few simple checks.'
                : 'Quick tips from a few simple checks. The AI coach reads your bio and photos once it’s connected.'}
          </Text>
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  loading: { alignItems: 'center', gap: space.md, paddingVertical: space.xxl },
  summary: { backgroundColor: colors.primarySoft, borderRadius: radius.lg, padding: space.xl, marginBottom: space.lg },
  strengths: { backgroundColor: colors.sageSoft, borderRadius: radius.lg, padding: space.xl, marginBottom: space.lg },
  tip: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.xl, marginBottom: space.lg, ...shadow },
  area: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.muted, marginBottom: space.sm },
  coach: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.xl, marginBottom: space.md, borderWidth: 1, borderColor: colors.primarySoft },
  example: { borderLeftWidth: 3, borderLeftColor: colors.primarySoft, paddingLeft: space.md, marginTop: space.md },
});
