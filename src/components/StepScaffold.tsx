import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Text } from 'react-native';

import { useAppState } from '../state/AppState';
import { STEPS, toProfile, useDraft, validateStep, withSuggestedAgeRange, type Step } from '../state/Draft';
import { colors, fonts, space } from '../theme';
import { Button, Progress, Screen, Title } from './ui';

/**
 * Wraps one preference step. In onboarding it shows progress and "Continue";
 * opened from Preferences (`?edit=1`) it saves straight back to the profile.
 */
export function StepScaffold({
  step,
  title,
  subtitle,
  children,
  hideNext,
}: {
  step: Step;
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** For a screen with its own main button (like the consent before photos). */
  hideNext?: boolean;
}) {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const editing = edit === '1';
  const { draft, reset } = useDraft();
  const { profile, saveProfile } = useAppState();
  const [error, setError] = useState<string | null>(null);
  // Separate from `error`, which clears itself once the step is filled in.
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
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
    setSaveError(null);
    if ((editing && profile) || last) {
      setSaving(true);
      const failed = await saveProfile(editing && profile ? toProfile(draft, profile.id, [step]) : toProfile(draft, `me-${Date.now()}`));
      setSaving(false);
      if (failed) return setSaveError(failed);
      if (editing && profile) router.back();
      else router.replace('/matches');
    } else {
      if (step === 'about') reset(withSuggestedAgeRange(draft));
      router.push(`/onboarding/${STEPS[index + 1]}`);
    }
  };

  return (
    <Screen
      footer={
        hideNext ? undefined : (
          <>
            {error || saveError ? (
              <Text style={{ color: colors.danger, fontFamily: fonts.sans, fontSize: 14, marginBottom: space.sm, textAlign: 'center' }} accessibilityRole="alert">
                {error ?? saveError}
              </Text>
            ) : null}
            <Button title={editing ? 'Save' : last ? 'Meet my first match' : 'Next'} onPress={next} disabled={saving} />
          </>
        )
      }
    >
      {editing ? null : <Progress step={index + 1} total={STEPS.length} />}
      <Title subtitle={subtitle}>{title}</Title>
      {children}
    </Screen>
  );
}
