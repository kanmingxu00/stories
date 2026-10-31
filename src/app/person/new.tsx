import { router } from 'expo-router';
import { useState } from 'react';

import { createProfile } from '@/domain/commands';
import { useStore } from '@/store/StoreProvider';
import { Button, Card, Field, Screen, Text } from '@/ui/components';

export default function NewPersonScreen() {
  const { run } = useStore();
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [bio, setBio] = useState('');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const r = run((s, ctx, actor) => createProfile(s, ctx, actor, { name, label, bio }));
    if (!r.ok) return setError(r.reason);
    router.dismiss();
    router.push(`/person/${r.value}`);
  };

  return (
    <Screen>
      <Card>
        <Text variant="heading">They don&apos;t need an account</Text>
        <Text muted>
          You&apos;ll own this profile and can tell their stories. If they join later, you can hand it to them.
        </Text>
      </Card>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Walter Rivera" autoFocus />
      <Field
        label="What you call them (optional)"
        value={label}
        onChangeText={setLabel}
        placeholder="Dad, Grandma, Uncle Ray"
        hint="Only you see this."
      />
      <Field label="A note (optional)" value={bio} onChangeText={setBio} placeholder="Where they grew up, what they loved" />
      {error ? <Text color="danger">{error}</Text> : null}
      <Button label="Add person" onPress={save} disabled={!name.trim()} />
    </Screen>
  );
}
