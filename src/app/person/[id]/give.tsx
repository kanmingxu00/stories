import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Switch, View } from 'react-native';

import { ApiError, type OfferKind } from '@/api/contract';
import { useOfferProfile, useProfile } from '@/api/hooks';
import { Announced } from '@/ui/Announced';
import { Button, Field, Row, Screen, Segmented, Text, useStacked } from '@/ui/components';
import { space, useTheme } from '@/ui/theme';
import { useLeaveGuard } from '@/ui/useLeaveGuard';

/** Hand a page over: to the person it is about, or to someone to look after them. */
export default function GiveProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useProfile(id);
  const offer = useOfferProfile();
  const t = useTheme();
  const [chosen, setKind] = useState<OfferKind>('claim');
  const [email, setEmail] = useState('');
  const [keepMe, setKeepMe] = useState(true);
  // At large text the keyboard would scroll "Hand over Dad's page" out of view.
  const stacked = useStacked();
  const leaveNow = useLeaveGuard({
    when: offer.isPending || !!email.trim(),
    // On its way it may already have arrived, so there is nothing to ask; it ends by itself.
    ...(offer.isPending
      ? { title: 'Still sending', body: 'One moment.', stay: 'OK' }
      : { title: 'Leave without sending?', body: "What you typed won't be kept.", stay: 'Stay', leave: 'Leave' }),
  });
  // Something else can close this while it is sending; going back then would close the screen under it.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  // Nobody who has died can say a page is theirs (US-MEMORIAL-01; the server refuses it).
  const remembered = profile.data?.isRemembered === true;
  const kind = remembered ? 'owner' : chosen;
  const name = profile.data ? (profile.data.label ?? profile.data.name) : '';
  const send = async () => {
    if (!email.trim() || offer.isPending || !profile.data) return;
    await offer.mutateAsync({ profileId: id, email, kind, keepMe }).then(
      () => {
        if (!open.current) return;
        leaveNow();
        router.back();
      },
      () => {},
    );
  };

  return (
    <Screen title={`Hand over ${name}'s page`}>
      {remembered ? (
        <Text>{`To someone who will look after ${name}'s page.`}</Text>
      ) : (
        <Segmented
          label="Hand it to"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'claim', label: name },
            { value: 'owner', label: `Someone to look after ${name}` },
          ]}
        />
      )}
      <Field
        testID="give-email"
        autoFocus={!stacked}
        label={kind === 'claim' ? `${name}'s email` : 'Their email'}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        placeholder="name@example.com"
        returnKeyType="send"
        onSubmitEditing={send}
      />
      <Row style={{ justifyContent: 'space-between' }}>
        {/* The switch says these words itself (VIS-1). */}
        <Text accessibilityElementsHidden importantForAccessibility="no" style={{ flexShrink: 1 }}>
          Keep helping look after them
        </Text>
        <Switch
          testID="keep-me"
          accessibilityLabel="Keep helping look after them"
          value={keepMe}
          onValueChange={setKeepMe}
          trackColor={{ true: t.switchTrack }}
        />
      </Row>
      {offer.error ? (
        <Announced color="danger">
          {offer.error instanceof ApiError && offer.error.kind === 'network'
            ? "Couldn't send. Check your connection and try again."
            : offer.error.message}
        </Announced>
      ) : null}
      <View style={{ gap: space.sm }}>
        <Button testID="send-offer" label={offer.isPending ? 'Sending…' : 'Send'} onPress={send} disabled={!email.trim() || offer.isPending || !profile.data} />
        <Text variant="caption" muted style={{ textAlign: 'center' }}>
          {"We don't send them anything, so let them know. Nothing changes until they sign in to Stories with this email and accept."}
        </Text>
      </View>
    </Screen>
  );
}
