import { Screen } from '@/ui/components';
import { CantOpen } from '@/ui/ErrorState';

/** Save a copy of your stories. Registered in _layout; built later in round 5. */
export default function SaveCopyScreen() {
  return (
    <Screen>
      <CantOpen body="This isn't ready yet." />
    </Screen>
  );
}
