import { useRef, useState } from 'react';
import { View } from 'react-native';

import { ApiError } from '@/api/contract';
import { keys, useSetFace, useUploadPhoto } from '@/api/hooks';
import { pickFace } from '@/photos/pick';

import { announce, Announced } from './Announced';
import { Button, Text } from './components';
import { space } from './theme';
import { useLeaveGuard } from './useLeaveGuard';
import { useRefresh } from './useRefresh';

export const SAVING_FACE = 'Saving your photo…';

const offline = (e: unknown) => e instanceof ApiError && e.kind === 'network';

/**
 * Choosing, changing and removing a page's photo (US-SELF-04). Each acts at
 * once; the old photo stays until it is done. What happened is said from here,
 * because the buttons go away when it works and a face says nothing itself.
 */
export function useFace(profileId: string) {
  const upload = useUploadPhoto();
  const setFace = useSetFace();
  const [busy, setBusy] = useState<'choosing' | 'removing' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  const refresh = useRefresh();

  const run = async (what: 'choosing' | 'removing', work: () => Promise<unknown>) => {
    // A second tap can come before the button is drawn as disabled.
    if (running.current) return;
    running.current = true;
    setBusy(what);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      running.current = false;
      setBusy(null);
    }
  };

  const put = async (photoId: string | null, done: string) => {
    try {
      await setFace.mutateAsync({ profileId, photoId });
    } catch (e) {
      if (!offline(e)) throw e;
      // Only the answer may have been lost, so it could be there for everyone: look, and claim neither.
      void refresh(keys.profile(profileId), keys.profiles, keys.stories(), ['story']);
      throw new Error(`We couldn't tell if the photo was ${photoId ? 'saved' : 'removed'}. Check your connection and look again.`);
    }
    announce(done);
  };

  return {
    busy,
    error,
    /** `done` is what to say once it is saved. */
    choose: (done: 'Photo added.' | 'Photo changed.') =>
      run('choosing', async () => {
        const photo = await pickFace();
        if (!photo) return;
        announce(SAVING_FACE);
        const photoId = await upload.mutateAsync(photo).catch((e: unknown) => {
          throw offline(e) ? new Error("The photo didn't upload. Check your connection and try again.") : e;
        });
        await put(photoId, done);
      }),
    remove: () => run('removing', () => put(null, 'Photo removed.')),
  };
}

/** On the page itself, only while it has no photo. Changing one is in Settings. `who`: "Dad", or "you". */
export function AddFace({ profileId, who }: { profileId: string; who: string }) {
  const { busy, error, choose } = useFace(profileId);
  // As in Settings: it would go on without them, and nobody would hear that it failed.
  useLeaveGuard({ when: !!busy, title: 'Still saving', body: 'One moment.', stay: 'OK' });
  return (
    <View style={{ gap: space.xs }}>
      <Button
        testID="add-face"
        kind="ghost"
        small
        align="start"
        label={busy ? SAVING_FACE : `Add a photo of ${who}`}
        disabled={!!busy}
        onPress={() => choose('Photo added.')}
      />
      <Text variant="caption" muted>
        Everyone who can open this page will see it.
      </Text>
      {error ? <Announced color="danger">{error}</Announced> : null}
    </View>
  );
}
