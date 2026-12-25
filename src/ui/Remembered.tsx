import { useState } from 'react';
import { Alert } from 'react-native';

import type { ProfileDetail, ProfileSummary } from '@/api/contract';
import { useSetRemembered } from '@/api/hooks';
import { Button, Card, Field, Row, Text } from '@/ui/components';

/**
 * Remembering someone who has died (decision 10, US-MEMORIAL-01/-03). A remembered
 * profile shows "Remembered" (with the year if known) where a living person
 * would show nothing, and is never offered to anyone to claim. Only the owner
 * sets or clears it; the server enforces that (api.set_remembered).
 */

/** The identity line for a remembered person, or null for everyone else. */
export function rememberedLine(profile: Pick<ProfileSummary, 'isRemembered' | 'passedYear'>): string | null {
  if (!profile.isRemembered) return null;
  return profile.passedYear ? `Remembered · passed away in ${profile.passedYear}` : 'Remembered';
}

/** Owner only, for a page nobody has as their own; nothing on any other page. */
export function RememberControl({ profile }: { profile: ProfileDetail }) {
  const heading = profile.label ?? profile.name;
  const set = useSetRemembered();
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState('');
  const [error, setError] = useState<string | null>(null);

  const save = async (remembered: boolean, passedYear?: number | null) => {
    try {
      setError(null);
      await set.mutateAsync(remembered ? { profileId: profile.id, remembered, year: passedYear ?? null } : { profileId: profile.id, remembered });
      setOpen(false);
      setYear('');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (profile.role !== 'owner' || !profile.isGhost || profile.isSelf) return null;

  if (profile.isRemembered) {
    return (
      <>
        <Button
          testID="clear-remembered"
          kind="ghost"
          small
          label="Undo remembered"
          onPress={() =>
            Alert.alert(`Undo remembered for ${heading}?`, `${heading} won't be shown as remembered any more. Their stories stay as they are.`, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Undo remembered', onPress: () => save(false) },
            ])
          }
        />
        {error ? (
          <Text color="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </>
    );
  }

  if (!open) {
    return <Button testID="mark-remembered" kind="ghost" small label="Mark as remembered" onPress={() => setOpen(true)} />;
  }

  const confirm = () => {
    const typed = year.trim();
    if (typed && !/^\d{1,4}$/.test(typed)) {
      setError('Enter a year, like 1999, or leave it empty.');
      return;
    }
    void save(true, typed ? Number(typed) : null);
  };

  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        Remember {heading}
      </Text>
      <Text>
        {`${heading}'s page will show them as remembered, and nobody will be offered it as their own. Their stories stay, and you can keep adding to them. You can undo this.`}
      </Text>
      <Field
        testID="passed-year"
        label="Year they died (optional)"
        value={year}
        onChangeText={setYear}
        keyboardType="number-pad"
        maxLength={4}
        placeholder="1999"
      />
      {error ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Row style={{ flexWrap: 'wrap' }}>
        <Button
          testID="confirm-remembered"
          small
          label={set.isPending ? 'Saving…' : 'Mark as remembered'}
          disabled={set.isPending}
          onPress={confirm}
        />
        <Button
          small
          kind="ghost"
          label="Cancel"
          onPress={() => {
            setOpen(false);
            setError(null);
          }}
        />
      </Row>
    </Card>
  );
}
