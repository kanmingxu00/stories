import { Alert, View } from 'react-native';

import type { ProfileDetail } from '@/api/contract';
import { useHomeQuiet, useSetHomeQuiet } from '@/api/hooks';

import { Announced } from './Announced';
import { Button, Text } from './components';

/**
 * "Don't bring up Grandma on Home" (US-RESURF-04), in her page's Settings.
 * Only the person who chooses it sees it, and it changes nothing but their own
 * Home. For someone who died recently it is already so, until they say otherwise.
 */
export function HomeQuiet({ profile }: { profile: ProfileDetail }) {
  const { data } = useHomeQuiet();
  const set = useSetHomeQuiet();
  if (profile.isSelf || !data) return null;

  const name = profile.label ?? profile.name;
  const quiet = data.includes(profile.id);
  const choose = (to: boolean) => set.mutate({ profileId: profile.id, quiet: to });
  return (
    <View>
      {quiet ? <Text muted>{`Home doesn't bring up ${name}.`}</Text> : null}
      <Button
        testID={quiet ? 'home-quiet-off' : 'home-quiet-on'}
        kind="ghost"
        small
        align="start"
        label={quiet ? `Bring up ${name} again` : `Don't bring up ${name} on Home`}
        disabled={set.isPending}
        onPress={() => {
          if (quiet) return choose(false);
          Alert.alert(
            `Don't bring up ${name} on Home?`,
            `Home won't ask about ${name} or bring back older stories. New stories still show, and only you see this change.`,
            [
              { text: 'Cancel', style: 'cancel' },
              { text: "Don't bring up", onPress: () => choose(true) },
            ],
          );
        }}
      />
      {set.error ? <Announced color="danger">{set.error.message}</Announced> : null}
    </View>
  );
}
