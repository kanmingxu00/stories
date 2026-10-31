import { router } from 'expo-router';
import { useState } from 'react';

import { useCreateProfile } from '@/api/hooks';
import { Button, Card, Field, Screen, Text } from '@/ui/components';

export default function NewPersonScreen() {
  const create = useCreateProfile();
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [bio, setBio] = useState('');

  const save = async () => {
    const id = await create.mutateAsync({ name, label, bio }).catch(() => null);
    if (!id) return;
    router.dismiss();
    router.push(`/person/${id}`);
  };

  return (
    <Screen>
      <Card>
        <Text variant="heading">They don&apos;t need an account</Text>
        <Text muted>
          You&apos;ll own this profile and can tell their stories. If they join later, you can hand it to them.
        </Text>
      </Card>
      <Field testID="person-name" label="Name" value={name} onChangeText={setName} placeholder="Walter Rivera" autoFocus />
      <Field
        testID="person-label"
        label="What you call them (optional)"
        value={label}
        onChangeText={setLabel}
        placeholder="Dad, Grandma, Uncle Ray"
        hint="Only you see this."
      />
      <Field label="A note (optional)" value={bio} onChangeText={setBio} placeholder="Where they grew up, what they loved" />
      {create.error ? <Text color="danger">{create.error.message}</Text> : null}
      <Button testID="save-person" label={create.isPending ? 'Adding…' : 'Add person'} onPress={save} disabled={!name.trim() || create.isPending} />
    </Screen>
  );
}
