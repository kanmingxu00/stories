import { useEffect, useRef, useState } from 'react';

import { useSetLabel, useUpdateProfile } from '@/api/hooks';
import { addPersonError, useAddPerson } from '@/ui/addPerson';
import { Announced } from '@/ui/Announced';
import { Button, Field, Screen, useStacked } from '@/ui/components';
import { writeAboutAdded } from '@/ui/openWrite';
import { useLeaveGuard } from '@/ui/useLeaveGuard';

export default function NewPersonScreen() {
  const setTheirLabel = useSetLabel();
  const update = useUpdateProfile();
  // Added by an earlier try: whatever was changed since is still to be saved.
  const addPerson = useAddPerson(async (found, now) => {
    if (now.bio !== found.bio) await update.mutateAsync({ id: found.id, name: found.name, bio: now.bio });
    if (now.label !== (found.label ?? '')) await setTheirLabel.mutateAsync({ id: found.id, label: now.label });
  });
  const stacked = useStacked();
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [bio, setBio] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const leaveNow = useLeaveGuard({
    when: adding || [name, label, bio].some((text) => text.trim() !== ''),
    // They may be added already: "without adding them" could be untrue.
    ...(adding
      ? { title: 'Still adding them', body: 'One moment.', stay: 'OK' }
      : { title: 'Leave without adding them?', body: "What you typed won't be kept.", stay: 'Stay', leave: 'Leave' }),
  });

  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);

  const save = async () => {
    if (adding) return;
    setAdding(true);
    setError(null);
    try {
      const id = await addPerson({ name, label, bio });
      // Adding someone is almost always to write about them: open Write with them
      // chosen, keeping a story already being typed. Their page is one tap away
      // from People.
      if (!here.current) return;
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
        <Announced color="danger">{error}</Announced>
      ) : null}
      <Button testID="save-person" label={adding ? 'Adding…' : 'Add person'} onPress={save} disabled={!name.trim() || adding} />
    </Screen>
  );
}
