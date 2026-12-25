import { useRef, useState } from 'react';
import { View } from 'react-native';

import { ApiError } from '@/api/contract';
import { useSetFace, useUploadPhoto } from '@/api/hooks';
import { pickFace } from '@/photos/pick';

import { Announced } from './Announced';
import { Button, Text } from './components';
import { space } from './theme';

export const SAVING_FACE = 'Saving your photo…';

/** Choosing, changing and removing a page's photo (US-SELF-04). Each acts at once; the old photo stays until it is done. */
export function useFace(profileId: string) {
  const upload = useUploadPhoto();
  const setFace = useSetFace();
  const [busy, setBusy] = useState<'choosing' | 'removing' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const run = async (what: 'choosing' | 'removing', work: () => Promise<unknown>) => {
    // A second tap can come before the button is drawn as disabled.
    if (running.current) return;
    running.current = true;
    setBusy(what);
    setError(null);
    try {
      await work();
    } catch (e) {
      const offline = what === 'choosing' && e instanceof ApiError && e.kind === 'network';
      setError(offline ? "The photo didn't upload. Check your connection and try again." : (e as Error).message);
    } finally {
      running.current = false;
      setBusy(null);
    }
  };

  return {
    busy,
    error,
    choose: () =>
      run('choosing', async () => {
        const photo = await pickFace();
        if (photo) await setFace.mutateAsync({ profileId, photoId: await upload.mutateAsync(photo) });
      }),
    remove: () => run('removing', () => setFace.mutateAsync({ profileId, photoId: null })),
  };
}

/** On the page itself, only while it has no photo. Changing one is in Settings. `who`: "Dad", or "you". */
export function AddFace({ profileId, who }: { profileId: string; who: string }) {
  const { busy, error, choose } = useFace(profileId);
  return (
    <View style={{ gap: space.xs }}>
      <Button
        testID="add-face"
        kind="ghost"
        small
        align="start"
        label={busy ? SAVING_FACE : `Add a photo of ${who}`}
        disabled={!!busy}
        onPress={choose}
      />
      <Text variant="caption" muted>
        Everyone who can open this page will see it.
      </Text>
      {error ? <Announced color="danger">{error}</Announced> : null}
    </View>
  );
}
