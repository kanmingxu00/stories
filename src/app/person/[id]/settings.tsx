import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { useProfile } from '@/api/hooks';
import { Screen } from '@/ui/components';
import { canRetry, CantOpen } from '@/ui/ErrorState';
import { HomeQuiet } from '@/ui/HomeQuiet';
import { HandOver, NameAndNote, SettingsLeaveGuard, settingsTitle, WhatYouCallThem, WhoLooksAfter } from '@/ui/PageSettings';
import { RememberControl } from '@/ui/Remembered';

/**
 * Everything administrative about a page, one tap from it. Draws its own
 * title: a native one neither wraps nor grows with the text size (G2.3).
 */
export default function PersonSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useProfile(id);

  if (profile.isPending) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }
  if (!profile.data) {
    return (
      <Screen>
        <CantOpen
          body={profile.error?.message ?? "This person doesn't exist or you don't have access."}
          onRetry={canRetry(profile.error) ? () => profile.refetch() : undefined}
        />
      </Screen>
    );
  }
  const page = profile.data;
  return (
    <SettingsLeaveGuard>
      <Screen title={settingsTitle(page)} onRefresh={() => profile.refetch()}>
        <WhatYouCallThem profile={page} />
        <HomeQuiet profile={page} />
        <NameAndNote profile={page} />
        <WhoLooksAfter profile={page} refetch={() => profile.refetch()} />
        <HandOver profile={page} />
        <RememberControl profile={page} />
      </Screen>
    </SettingsLeaveGuard>
  );
}
