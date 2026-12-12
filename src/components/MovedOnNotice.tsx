import { router } from 'expo-router';

import { useAppState } from '../state/AppState';
import { HeartBreak } from './HeartBreak';

/**
 * When someone you were matched with moves on, a breaking heart and a kind word, wherever you are
 * in the app (or the next time you open it). It never says why or whether they reported you.
 */
export function MovedOnNotice() {
  const { movedOn, acknowledgeMovedOn, currentMatch } = useAppState();
  if (!movedOn) return null;
  return (
    <HeartBreak
      visible
      variant="them"
      name={movedOn.firstName}
      action={currentMatch ? 'Meet someone new' : 'See my matches'}
      onDone={() => {
        acknowledgeMovedOn();
        router.navigate('/matches');
      }}
    />
  );
}
