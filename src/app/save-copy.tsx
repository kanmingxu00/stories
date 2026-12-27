import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { useApis } from '@/api/ApiProvider';
import { copyFileName, copyHtml, gatherCopy, NOT_IN_COPY } from '@/domain/copy';
import { Announced } from '@/ui/Announced';
import { Button, Card, Screen, Text } from '@/ui/components';
import { CloseWithDone } from '@/ui/modal';
import { saveFile, SaveFileError, type SaveProblem } from '@/ui/saveFile';

const PROBLEMS: Record<SaveProblem | 'gather', string> = {
  gather: "Couldn't gather your stories. Check your connection. Nothing was saved.",
  write: "Couldn't make the file. Your phone may be out of space.",
  unavailable: "Sharing isn't available on this device.",
  share: "Couldn't open the sharing choices. Nothing was saved.",
};

/** Everything you can read, as one file to keep (US-EXPORT-01, -02). Made on the phone. */
export default function SaveCopyScreen() {
  const { api } = useApis();
  const [state, setState] = useState<'ready' | 'working' | 'made' | keyof typeof PROBLEMS>('ready');
  // The share sheet must never open over whatever comes after this screen.
  const closed = useRef(false);
  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
    };
  }, []);

  const make = async () => {
    const isClosed = () => closed.current;
    setState('working');
    try {
      const copy = await gatherCopy(api, isClosed);
      if (!copy) return;
      await saveFile(copyFileName(copy.madeAt), copyHtml(copy), isClosed);
      setState('made');
    } catch (e) {
      setState(e instanceof SaveFileError ? e.problem : 'gather');
    }
  };

  const problem = state === 'ready' || state === 'working' || state === 'made' ? null : PROBLEMS[state];
  return (
    <Screen title="Save a copy">
      <Text>Every story you can read, and the people you look after, in one file. It opens in any web browser, without Stories.</Text>
      <Card>
        <Text variant="heading" accessibilityRole="header">
          What isn&apos;t in it
        </Text>
        {NOT_IN_COPY.map((line) => (
          <Text key={line}>{line}</Text>
        ))}
      </Card>
      <Text>Anyone who has the file can read it, so keep it somewhere safe.</Text>
      <Text>It can include stories shared with you. A saved copy can&apos;t be taken back.</Text>
      {problem ? <Announced color="danger">{problem}</Announced> : null}
      {state === 'made' ? (
        <>
          <CloseWithDone />
          <Announced testID="copy-made">{"Your copy was made. If you didn't save it, you can make it again."}</Announced>
          <Button testID="copy-done" label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </>
      ) : null}
      <Button
        testID="make-copy"
        kind={state === 'made' ? 'secondary' : 'primary'}
        label={state === 'working' ? 'Gathering your stories…' : state === 'made' ? 'Make it again' : problem ? 'Try again' : 'Make my copy'}
        disabled={state === 'working'}
        onPress={make}
      />
    </Screen>
  );
}
