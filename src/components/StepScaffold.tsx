import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Text } from 'react-native';

import { averageScore } from '../lib/photoAnalysis';
import { useAppState } from '../state/AppState';
import { STEPS, toProfile, useDraft, validateStep, withSuggestedAgeRange, type Step } from '../state/Draft';
import { colors, fonts, space } from '../theme';
import { Button, Progress, Screen, Title } from './ui';

/**
 * Wraps one preference step. In onboarding it shows progress and "Continue";
 * opened from Preferences (`?edit=1`) it saves straight back to the profile.
 */
export function StepScaffold({ step, title, subtitle, children }: { step: Step; title: string; subtitle?: string; children: ReactNode }) {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const editing = edit === '1';
  const { draft, reset } = useDraft();
  const { profile, saveProfile } = useAppState();
  const [error, setError] = useState<string | null>(null);
  // Clear the warning as soon as the step is complete.
  useEffect(() => {
    if (error && !validateStep(step, draft)) setError(null);
  }, [error, step, draft]);
  const index = STEPS.indexOf(step);
  const last = index === STEPS.length - 1;

  const next = async () => {
    const err = validateStep(step, draft);
    if (err) return setError(err);
    setError(null);
    if (editing && profile) {
      await saveProfile(toProfile(draft, profile.id, [step]), averageScore(draft.photoScores));
      router.back();
    } else if (last) {
      await saveProfile(toProfile(draft, `me-${Date.now()}`), averageScore(draft.photoScores));
      router.replace('/matches');
    } else {
      if (step === 'about') reset(withSuggestedAgeRange(draft));
      router.push(`/onboarding/${STEPS[index + 1]}`);
    }
  };

  return (
    <Screen
      footer={
        <>
          {error ? (
            <Text style={{ color: colors.danger, fontFamily: fonts.sans, fontSize: 14, marginBottom: space.sm, textAlign: 'center' }} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <Button title={editing ? 'Save' : last ? 'Meet my first match' : 'Next'} onPress={next} />
        </>
      }
    >
      {editing ? null : <Progress step={index + 1} total={STEPS.length} />}
      <Title subtitle={subtitle}>{title}</Title>
      {children}
    </Screen>
  );
}
