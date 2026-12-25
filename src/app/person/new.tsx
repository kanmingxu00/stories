import { useState } from 'react';

import { addPersonError, useAddPerson } from '@/ui/addPerson';
import { Button, Field, Screen, Text, useStacked } from '@/ui/components';
import { writeAboutAdded } from '@/ui/openWrite';
import { useLeaveGuard } from '@/ui/useLeaveGuard';

export default function NewPersonScreen() {
  const addPerson = useAddPerson();
  const stacked = useStacked();
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [bio, setBio] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const leaveNow = useLeaveGuard({
    when: [name, label, bio].some((text) => text.trim() !== ''),
    title: 'Leave without adding them?',
    body: "What you typed won't be kept.",
    stay: 'Stay',
    leave: 'Leave',
  });

  const save = async () => {
    if (adding) return;
    setAdding(true);
    setError(null);
    try {
      const id = await addPerson({ name, label, bio });
      // Adding someone is almost always to write about them: open Write with them
      // chosen, keeping a story already being typed. Their page is one tap away
      // from People.
      leaveNow();
      writeAboutAdded({ id, name: name.trim(), label: label.trim() || null });
    } catch (e) {
      setError(addPersonError(e));
    } finally {
      setAdding(false);
    }
  };

  return (
    <Screen>
      <Field testID="person-name" label="Name" value={name} onChangeText={setName} placeholder="Walter Rivera" autoFocus={!stacked} />
      <Field testID="person-label" label="What you call them (optional)" value={label} onChangeText={setLabel} placeholder="Dad" />
      <Field testID="person-note" label="Note (optional)" value={bio} onChangeText={setBio} placeholder="Born in Ohio. Loved to bake." />
      {error ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button testID="save-person" label={adding ? 'Adding…' : 'Add person'} onPress={save} disabled={!name.trim() || adding} />
    </Screen>
  );
}
