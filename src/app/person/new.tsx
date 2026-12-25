import { useState } from 'react';

import { useCreateProfile } from '@/api/hooks';
import { Button, Field, Screen, Text } from '@/ui/components';
import { writeAboutAdded } from '@/ui/openWrite';

export default function NewPersonScreen() {
  const create = useCreateProfile();
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [bio, setBio] = useState('');

  const save = async () => {
    const id = await create.mutateAsync({ name, label, bio }).catch(() => null);
    if (!id) return;
    // Adding someone is almost always to write about them: open Write with them
    // in the story, keeping one already being typed. Their page is one tap away
    // from People.
    writeAboutAdded({ id, name: name.trim(), label: label.trim() || null });
  };

  return (
    <Screen>
      <Field testID="person-name" label="Name" value={name} onChangeText={setName} placeholder="Walter Rivera" autoFocus />
      <Field
        testID="person-label"
        label="What you call them"
        value={label}
        onChangeText={setLabel}
        placeholder="Dad"
      />
      <Field label="Note" value={bio} onChangeText={setBio} placeholder="Optional" />
      {create.error ? <Text color="danger">{create.error.message}</Text> : null}
      <Button testID="save-person" label={create.isPending ? 'Adding…' : 'Add person'} onPress={save} disabled={!name.trim() || create.isPending} />
    </Screen>
  );
}
