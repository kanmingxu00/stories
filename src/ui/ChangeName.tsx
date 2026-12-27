import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { useProfiles, useSetMyName } from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';
import { LIMITS } from '@/domain/draft';

import { Announced } from './Announced';
import { AboveKeyboard, Button, Card, Field, Row, Text } from './components';

/** Change your name (US-SELF-03), under Account on You. */
export function ChangeName() {
  const [open, setOpen] = useState(false);
  if (open)
    return (
      <AboveKeyboard>
        <NameEditor onClose={() => setOpen(false)} />
      </AboveKeyboard>
    );
  return <Button testID="change-name" kind="ghost" small label="Change your name" onPress={() => setOpen(true)} />;
}

function NameEditor({ onClose }: { onClose: () => void }) {
  const me = useMeOrThrow();
  const profiles = useProfiles();
  const change = useSetMyName();
  const [name, setName] = useState(me.displayName);
  const ready = !!name.trim() && name.trim() !== me.displayName;

  const save = () => {
    if (!ready || change.isPending) return;
    change.mutate(name.trim(), {
      onSuccess: () => {
        AccessibilityInfo.announceForAccessibility('Your name is changed');
        onClose();
      },
    });
  };
  // The server's rule (api.set_my_name): the page follows only while the two are the same.
  const page = profiles.data?.find((p) => p.isSelf)?.name;
  return (
    <Card>
      {/* Above the field: whatever is under it is behind the keyboard. */}
      {page === undefined ? null : (
        <Text variant="caption" muted>
          {page === me.displayName
            ? 'Others see this name. Your page will use it too.'
            : `Others see this when you share a story or help with a page. Your page is called ${page}. You can change that on your page.`}
        </Text>
      )}
      <Field
        testID="my-name"
        label="Your name"
        value={name}
        onChangeText={(text) => {
          // The refusal was about the words before these.
          if (change.error) change.reset();
          setName(text);
        }}
        maxLength={LIMITS.name}
        autoFocus
        autoComplete="name"
        autoCapitalize="words"
        returnKeyType="done"
        editable={!change.isPending}
        onSubmitEditing={save}
      />
      {change.error ? <Announced color="danger">{change.error.message}</Announced> : null}
      <Row stack>
        <Button
          testID="save-name"
          small
          label={change.isPending ? 'Saving…' : 'Save'}
          accessibilityLabel={change.isPending ? 'Saving' : 'Save your name'}
          disabled={!ready || change.isPending}
          onPress={save}
        />
        <Button testID="cancel-name" kind="ghost" small label="Cancel" disabled={change.isPending} onPress={onClose} />
      </Row>
    </Card>
  );
}
