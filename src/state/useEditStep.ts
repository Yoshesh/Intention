import { router } from 'expo-router';
import { useCallback } from 'react';

import { useAppState } from './AppState';
import { draftFromProfile, useDraft, type Step } from './Draft';

/** Opens one profile step to edit, prefilled from the saved profile. */
export function useEditStep() {
  const { profile } = useAppState();
  const { reset } = useDraft();
  return useCallback(
    (step: Step) => {
      if (!profile) return;
      reset(draftFromProfile(profile));
      router.push({ pathname: `/onboarding/${step}`, params: { edit: '1' } });
    },
    [profile, reset],
  );
}
