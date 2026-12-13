import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import type { OfferKind } from '@/api/contract';
import { useOfferProfile, useProfile } from '@/api/hooks';
import { Button, Field, Row, Screen, Segmented, Text } from '@/ui/components';
import { space, useTheme } from '@/ui/theme';

/** Hand a page over: to the person it is about, or to someone to look after them. */
export default function GiveProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useProfile(id);
  const offer = useOfferProfile();
  const t = useTheme();
  const [kind, setKind] = useState<OfferKind>('claim');
  const [email, setEmail] = useState('');
  const [keepMe, setKeepMe] = useState(true);

  const name = profile.data ? (profile.data.label ?? profile.data.name) : '';
  const send = async () => {
    if (!email.trim() || offer.isPending) return;
    await offer.mutateAsync({ profileId: id, email, kind, keepMe }).then(() => router.back(), () => {});
  };

  return (
    <Screen title={`Hand over ${name}'s page`}>
      <Segmented
        label="Hand it to"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'claim', label: name },
          { value: 'owner', label: `Someone to look after ${name}` },
        ]}
      />
      <Field
        testID="give-email"
        autoFocus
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
        <Text>Keep helping look after them</Text>
        <Switch testID="keep-me" value={keepMe} onValueChange={setKeepMe} trackColor={{ true: t.success }} />
      </Row>
      {offer.error ? <Text color="danger">{offer.error.message}</Text> : null}
      <View style={{ gap: space.sm }}>
        <Button testID="send-offer" label={offer.isPending ? 'Sending…' : 'Send'} onPress={send} disabled={!email.trim() || offer.isPending} />
        <Text variant="caption" muted style={{ textAlign: 'center' }}>
          {"We don't send them anything, so let them know. Nothing changes until they sign in to Stories with this email and accept."}
        </Text>
      </View>
    </Screen>
  );
}
