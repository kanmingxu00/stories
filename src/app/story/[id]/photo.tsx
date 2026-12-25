import { Screen } from '@/ui/components';
import { CantOpen } from '@/ui/ErrorState';

/** A story's photo, full screen. Registered in _layout; built later in round 5. */
export default function PhotoScreen() {
  return (
    <Screen>
      <CantOpen body="This isn't ready yet." />
    </Screen>
  );
}
