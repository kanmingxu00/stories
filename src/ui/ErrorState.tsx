import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, EmptyState, Text } from './components';
import { space } from './theme';

/**
 * A list that could not load: says so plainly, with one next step (US-OFFLINE-01, D10).
 * The raw network message is never shown; it rarely helps and often blames.
 */
export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <View style={{ gap: space.sm }} accessibilityLiveRegion="polite">
      <Text muted>Couldn&apos;t load {what}. Check your connection.</Text>
      <Button kind="secondary" small label="Try again" onPress={onRetry} />
    </View>
  );
}

/**
 * A page this person can't open (deleted, unshared or never theirs). Keeps the
 * server's reason, never blames, and offers a way back (US-AUD-04, D8).
 */
export function CantOpen({ body }: { body: string }) {
  return (
    <EmptyState
      title="We can't open this"
      body={body}
      action={<Button kind="secondary" label="Back" onPress={() => router.back()} />}
    />
  );
}
