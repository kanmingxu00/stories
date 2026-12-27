import { router } from 'expo-router';
import { View } from 'react-native';

import { ApiError } from '@/api/contract';

import { Announced } from './Announced';
import { Button, EmptyState } from './components';
import { space } from './theme';

/**
 * A list that could not load: says so plainly, with one next step (US-OFFLINE-01, D10).
 * The raw network message is never shown; it rarely helps and often blames.
 */
export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <Announced muted>{`Couldn't load ${what}. Check your connection.`}</Announced>
      <Button kind="secondary" small label="Try again" onPress={onRetry} />
    </View>
  );
}

/**
 * Whether trying again could help: a dropped connection or an unexpected
 * failure, not a page that isn't there or isn't theirs (FN-R2-02, D10).
 */
export function canRetry(error: Error | null | undefined): boolean {
  if (!error) return false;
  return !(error instanceof ApiError) || error.kind === 'network' || error.kind === 'unknown';
}

/**
 * A page this person can't open (deleted, unshared or never theirs). Keeps the
 * server's reason, never blames, and offers a way back (US-AUD-04, D8).
 */
export function CantOpen({ body, onRetry }: { body: string; onRetry?: () => void }) {
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <EmptyState
      title="We can't open this"
      body={body}
      action={
        <View style={{ gap: space.sm }}>
          {onRetry ? <Button label="Try again" onPress={onRetry} /> : null}
          <Button kind="secondary" label="Back" onPress={back} />
        </View>
      }
    />
  );
}
