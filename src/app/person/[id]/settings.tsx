import { Screen } from '@/ui/components';
import { CantOpen } from '@/ui/ErrorState';

/** A page's settings. Registered in _layout; built later in round 5. */
export default function PersonSettingsScreen() {
  return (
    <Screen>
      <CantOpen body="This isn't ready yet." />
    </Screen>
  );
}
