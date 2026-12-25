import { Screen } from '@/ui/components';
import { CantOpen } from '@/ui/ErrorState';

/** Who can see a story, and sharing it. Registered in _layout; built later in round 5. */
export default function ShareStoryScreen() {
  return (
    <Screen>
      <CantOpen body="This isn't ready yet." />
    </Screen>
  );
}
