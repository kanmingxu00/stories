import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, View } from 'react-native';

import type { AccountRef, OfferAnswer, ProfileDetail } from '@/api/contract';
import {
  useCancelOffer,
  useGrantManager,
  useRevokeManager,
  useSetLabel,
  useTransferOwnership,
  useUpdateProfile,
} from '@/api/hooks';
import { useMeOrThrow } from '@/auth/SessionProvider';

import { Announced } from './Announced';
import { Avatar } from './Avatar';
import { Button, Card, Field, Row, Text, useStacked } from './components';
import { SAVING_FACE, useFace } from './Face';
import { space } from './theme';
import { useLeaveGuard } from './useLeaveGuard';

/**
 * The sections of a person's Settings (spec-reading 5.2), one component each.
 * Each decides for itself whether it applies to this page, so the screen only
 * puts them in order. The server enforces every rule here.
 */

/** What the viewer calls the person: "Dad", or "You" on their own page. */
export function pageHeading(profile: ProfileDetail): string {
  return profile.isSelf ? 'You' : (profile.label ?? profile.name);
}

/** "Settings for Dad's page", for the screen's title and the button that opens it. */
export function settingsTitle(profile: ProfileDetail): string {
  return profile.isSelf ? 'Settings for your page' : `Settings for ${pageHeading(profile)}'s page`;
}

/** A refusal, told to whoever asked in one plain line, never pressed (ACT-R2-01, G3). */
export function refusedLine(answer: OfferAnswer, profile: ProfileDetail): string {
  const whom = profile.isSelf ? 'your page' : pageHeading(profile);
  if (answer.kind === 'manager') return `${answer.who} said no thanks to helping look after ${whom}.`;
  return answer.kind === 'claim' ? `${answer.who} said they're not ${whom}.` : `${answer.who} said no thanks to looking after ${whom}.`;
}

/** Whether the page can be handed over, or an offer to do so is waiting. */
function canHandOver(profile: ProfileDetail): boolean {
  return profile.role === 'owner' && !profile.isSelf && (!profile.isRemembered || !!profile.pendingOffer);
}

/** The one thing worth saying on the page itself about offers its owner made, or null. Settings has the rest. */
export function pageNotice(profile: ProfileDetail): string | null {
  if (profile.role !== 'owner') return null;
  if (canHandOver(profile)) {
    const heading = pageHeading(profile);
    if (profile.pendingOffer) {
      return profile.pendingOffer.kind === 'claim'
        ? `Offered to ${heading}. Waiting for an answer.`
        : `You asked someone to look after ${heading}. Waiting for an answer.`;
    }
    if (profile.lastOfferAnswer) return refusedLine(profile.lastOfferAnswer, profile);
  }
  return profile.lastHelperAnswer ? refusedLine(profile.lastHelperAnswer, profile) : null;
}

/** What a section holds that leaving would lose: words not saved, or a change on its way. */
type Held = 'typed' | 'saving' | null;
type Unsaved = { report: (key: string, held: Held) => void; leaveNow: () => void };
const UnsavedContext = createContext<Unsaved>({ report: () => {}, leaveNow: () => {} });

/**
 * Asks once before Settings closes with something typed and not saved, in any
 * section: two guards on one screen would ask twice. While a change is on its
 * way it only says to wait, since "won't be kept" could be untrue by then.
 */
export function SettingsLeaveGuard({ children }: { children: ReactNode }) {
  const [held, setHeld] = useState<Readonly<Record<string, Held>>>({});
  const all = Object.values(held);
  const leaveNow = useLeaveGuard({
    when: all.some(Boolean),
    ...(all.includes('saving')
      ? { title: 'Still saving', body: 'One moment.', stay: 'OK' }
      : { title: 'Leave without saving?', body: "What you typed won't be kept.", stay: 'Stay', leave: 'Leave' }),
  });
  const report = useCallback((key: string, is: Held) => {
    setHeld((now) => ((now[key] ?? null) === is ? now : { ...now, [key]: is }));
  }, []);
  const value = useMemo(() => ({ report, leaveNow }), [report, leaveNow]);
  return <UnsavedContext.Provider value={value}>{children}</UnsavedContext.Provider>;
}

/** Tells the screen's guard what this section holds. */
function useHeld(key: string, held: Held) {
  const { report } = useContext(UnsavedContext);
  useEffect(() => {
    report(key, held);
    return () => report(key, null);
  }, [report, key, held]);
}

/** Text being edited over a saved value. A refreshed page updates it, unless something is typed. */
function useEdited(server: string) {
  const [state, setState] = useState({ server, saved: server, text: server, from: server });
  const changed = state.text.trim() !== state.saved;
  if (state.server !== server) setState({ server, saved: server, text: changed ? state.text : server, from: changed ? state.from : server });
  return {
    text: state.text,
    changed,
    /** What the text was made from: not always what the page says by now. */
    from: state.from,
    setText: (text: string) => setState((s) => ({ ...s, text })),
    /** What was sent is now the saved value, even before the page has reloaded. */
    markSaved: (saved: string) => setState((s) => ({ ...s, saved: saved.trim(), from: saved.trim() })),
    reset: () => setState((s) => ({ ...s, text: s.saved, from: s.saved })),
  };
}

export function WhatYouCallThem({ profile }: { profile: ProfileDetail }) {
  const setLabel = useSetLabel();
  const label = useEdited(profile.label ?? '');
  useHeld('label', setLabel.isPending ? 'saving' : !profile.isSelf && label.changed ? 'typed' : null);
  if (profile.isSelf) return null;

  const save = async () => {
    if (!label.changed || setLabel.isPending) return;
    const sent = label.text;
    // On failure the text stays and the field says why.
    await setLabel.mutateAsync({ id: profile.id, label: sent }).then(() => label.markSaved(sent), () => {});
  };
  return (
    <View style={{ gap: space.sm }}>
      <Field
        testID="page-label"
        label="What you call them"
        hint="Only you see this."
        value={label.text}
        onChangeText={(text) => {
          // The refusal was about the words before these.
          if (setLabel.error) setLabel.reset();
          label.setText(text);
        }}
        returnKeyType="done"
        onSubmitEditing={save}
        placeholder="Dad"
        error={setLabel.error?.message}
      />
      {label.changed ? (
        <Row>
          <Button
            testID="save-label"
            small
            label={setLabel.isPending ? 'Saving…' : 'Save'}
            accessibilityLabel={setLabel.isPending ? 'Saving' : 'Save what you call them'}
            disabled={setLabel.isPending}
            onPress={save}
          />
        </Row>
      ) : null}
    </View>
  );
}

/**
 * The page's photo, above its name and note (US-SELF-04). Only when there is
 * one: adding the first is on the page itself. Each button acts at once.
 */
export function ChangeFace({ profile }: { profile: ProfileDetail }) {
  return profile.face ? <FaceControls profile={profile} face={profile.face} /> : null;
}

function FaceControls({ profile, face }: { profile: ProfileDetail; face: string }) {
  const { busy, error, choose, remove } = useFace(profile.id);
  useHeld('face', busy ? 'saving' : null);
  const whose = profile.isSelf ? 'your' : `${pageHeading(profile)}'s`;
  // The old one isn't kept anywhere, so it asks.
  const askToRemove = () =>
    Alert.alert(`Remove ${whose} photo?`, `${profile.isSelf ? 'Your' : 'Their'} initials will show instead.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: remove },
    ]);
  return (
    <View style={{ gap: space.sm }}>
      <Row stack style={{ gap: space.md }}>
        <Avatar name={profile.label ?? profile.name} size={80} photo={face} />
        <View style={{ gap: space.sm, flexShrink: 1 }}>
          <Button
            testID="change-face"
            kind="secondary"
            small
            label={busy === 'choosing' ? SAVING_FACE : 'Change photo'}
            disabled={!!busy}
            onPress={() => choose('Photo changed.')}
          />
          <Button
            testID="remove-face"
            kind="ghost"
            small
            label="Remove photo"
            // Starts with the words on it, so "Tap Remove photo" works.
            accessibilityLabel={`Remove photo of ${profile.isSelf ? 'you' : pageHeading(profile)}`}
            disabled={!!busy}
            onPress={askToRemove}
          />
        </View>
      </Row>
      {error ? <Announced color="danger">{error}</Announced> : null}
    </View>
  );
}

export function NameAndNote({ profile, refetch }: { profile: ProfileDetail; refetch: () => Promise<unknown> }) {
  const update = useUpdateProfile();
  const [editing, setEditing] = useState(false);
  const name = useEdited(profile.name);
  const bio = useEdited(profile.bio);
  useHeld('details', update.isPending ? 'saving' : editing && (name.changed || bio.changed) ? 'typed' : null);

  if (!editing) return <Button kind="secondary" label="Edit name and note" onPress={() => setEditing(true)} />;

  const save = async () => {
    const sent = { name: name.text, bio: bio.text };
    // Only what was changed here: somebody else may have changed the other since.
    const changed = {
      ...(name.changed ? { name: sent.name } : {}),
      ...(bio.changed ? { bio: sent.bio, bioWas: bio.from } : {}),
    };
    if (!name.changed && !bio.changed) return setEditing(false);
    await update.mutateAsync({ id: profile.id, ...changed }).then(
      () => {
        if (name.changed) name.markSaved(sent.name);
        if (bio.changed) bio.markSaved(sent.bio);
        setEditing(false);
      },
      // Their note, for Cancel to show, when that is why.
      () => void refetch(),
    );
  };
  return (
    <Card>
      {/* Not while saving: the editor closes when it is saved, and would take newer words with it. */}
      <Field label="Name" value={name.text} onChangeText={name.setText} editable={!update.isPending} />
      <Field label="Note" value={bio.text} onChangeText={bio.setText} editable={!update.isPending} />
      {update.error ? (
        <Announced color="danger">{update.error.message}</Announced>
      ) : null}
      <Row style={{ flexWrap: 'wrap' }}>
        <Button
          testID="save-details"
          small
          label={update.isPending ? 'Saving…' : 'Save'}
          accessibilityLabel={update.isPending ? 'Saving' : 'Save name and note'}
          disabled={update.isPending}
          onPress={save}
        />
        <Button
          small
          kind="ghost"
          label="Cancel"
          disabled={update.isPending}
          onPress={() => {
            name.reset();
            bio.reset();
            update.reset();
            setEditing(false);
          }}
        />
      </Row>
    </Card>
  );
}

/** Who looks after the page, in the heading's own voice (JOY-14): never "Owner:". */
function ownerLine(owner: AccountRef | null, meId: string): string {
  if (!owner) return 'Nobody looks after this page yet';
  return owner.id === meId ? 'You look after this page' : `${owner.displayName} looks after this page`;
}

export function WhoLooksAfter({
  profile,
  refetch,
}: {
  profile: ProfileDetail;
  /** Re-read the page after a failed change, so a row the server already closed goes away (FN-R4-06). */
  refetch: () => Promise<unknown>;
}) {
  const me = useMeOrThrow();
  const grant = useGrantManager();
  const revoke = useRevokeManager();
  const transfer = useTransferOwnership();
  const cancel = useCancelOffer();
  const { leaveNow } = useContext(UnsavedContext);
  const stacked = useStacked();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const isOwner = profile.role === 'owner';
  // Your own page can't be handed over (US-SELF-08); the server refuses it.
  const canOffer = isOwner && !profile.isSelf;
  const helpers = profile.pendingHelpers ?? [];
  // Stepping down closes this screen by itself, so nothing may be asked meanwhile.
  useHeld('stepping-down', revoke.isPending && revoke.variables?.accountId === me.id ? 'saving' : null);

  const attempt = async (fn: () => Promise<unknown>) => {
    try {
      setError(null);
      await fn();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  };

  const addManager = async () => {
    if (email.trim() && (await attempt(() => grant.mutateAsync({ profileId: profile.id, email })))) setEmail('');
  };

  const removeOrStepDown = async (accountId: string) => {
    const ok = await attempt(() => revoke.mutateAsync({ profileId: profile.id, accountId }));
    if (!ok || accountId !== me.id) return;
    // The page behind is no longer theirs to open, so leave both.
    leaveNow();
    router.dismissTo('/people');
  };

  // Handing over takes the place of a waiting "this is you" / "look after them" offer (ux/F7).
  const replaces = profile.pendingOffer ? `This replaces your offer to ${profile.pendingOffer.email}. ` : '';
  const confirmTransfer = (target: { accountId: string } | { email: string }, name: string) =>
    Alert.alert(
      `Hand over ${profile.name}'s page to ${name}?`,
      `${replaces}Nothing changes until ${name} says yes. Then ${name} becomes the owner and decides who else can help, and you won't be able to open this page unless they add you back.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, hand over',
          style: 'destructive',
          onPress: async () => {
            // An offer: the page stays open, showing it waiting (FN-12).
            await attempt(() => transfer.mutateAsync({ profileId: profile.id, target }));
          },
        },
      ],
    );

  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        Who looks after this page
      </Text>
      <Text muted>{ownerLine(profile.owner, me.id)}</Text>
      {profile.managers.map((m) => {
        const mine = m.id === me.id;
        return (
          // The buttons sit under the sentence they belong to; only the first one is pulled to its edge.
          <View key={m.id}>
            <Text>{mine ? 'You help look after it' : `${m.displayName} helps look after it`}</Text>
            <Row stack>
              {canOffer ? (
                <Button
                  kind="ghost"
                  small
                  align="start"
                  label="Hand over"
                  accessibilityLabel={`Hand over to ${m.displayName}`}
                  onPress={() => confirmTransfer({ accountId: m.id }, m.displayName)}
                />
              ) : null}
              {isOwner || mine ? (
                <Button
                  kind="ghost"
                  small
                  align={!canOffer || stacked ? 'start' : undefined}
                  label={mine ? 'Step down' : 'Remove'}
                  accessibilityLabel={mine ? undefined : `Remove ${m.displayName} as a helper`}
                  onPress={() => removeOrStepDown(m.id)}
                />
              ) : null}
            </Row>
          </View>
        );
      })}
      {helpers.map((h) => (
        <View key={h.id}>
          <Text muted>Asked {h.email} to help · waiting for them to say yes</Text>
          <Row stack>
            <Button
              testID={`cancel-helper-${h.email}`}
              kind="ghost"
              small
              align="start"
              label="Cancel ask"
              accessibilityLabel={`Cancel ask, ${h.email}`}
              disabled={cancel.isPending}
              onPress={async () => {
                // "This offer has ended." when they already said yes: say so, and refresh the row away.
                if (!(await attempt(() => cancel.mutateAsync({ offerId: h.id, profileId: profile.id })))) await refetch();
              }}
            />
          </Row>
        </View>
      ))}
      {/* A no to helping is told here, on any page the owner looks after (consent/CR-1, G3). */}
      {isOwner && profile.lastHelperAnswer ? <Text muted>{refusedLine(profile.lastHelperAnswer, profile)}</Text> : null}
      {helpers.length > 0 ? (
        <Text variant="caption" muted>
          {"We don't send them anything, so let them know. They can say yes under You when they sign in to Stories with that email."}
        </Text>
      ) : null}
      {isOwner ? (
        <View style={{ gap: space.sm }}>
          <Field
            testID="access-email"
            label="Their email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="sam@example.com"
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={addManager}
          />
          <Row style={{ flexWrap: 'wrap' }}>
            <Button small label="Ask them to help" disabled={!email.trim()} onPress={addManager} />
          </Row>
        </View>
      ) : null}
      {error ? (
        <Announced color="danger">{error}</Announced>
      ) : null}
    </Card>
  );
}

export function HandOver({ profile }: { profile: ProfileDetail }) {
  const cancel = useCancelOffer();
  if (!canHandOver(profile)) return null;
  const heading = pageHeading(profile);
  const offer = profile.pendingOffer;
  if (!offer) {
    const answer = profile.lastOfferAnswer;
    return (
      <View style={{ gap: space.xs }}>
        {answer ? <Text muted>{refusedLine(answer, profile)}</Text> : null}
        <Button
          testID="give-profile"
          kind="secondary"
          label={`Hand over ${heading}'s page`}
          onPress={() => router.push({ pathname: '/person/[id]/give', params: { id: profile.id } })}
        />
      </View>
    );
  }
  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        {offer.kind === 'claim' ? `Offered to ${heading}` : `Offer to look after ${heading}`}
      </Text>
      <Text muted>For {offer.email}</Text>
      <Text>
        {offer.toAccount
          ? "They'll see it under You next time they open Stories. Nothing changes until they say yes."
          : "We don't send them anything. Let them know, and they can accept when they sign in to Stories with this email."}
      </Text>
      {cancel.error ? (
        <Announced color="danger">{cancel.error.message}</Announced>
      ) : null}
      <Row>
        <Button
          kind="ghost"
          small
          align="start"
          label={cancel.isPending ? 'Cancelling…' : 'Cancel offer'}
          disabled={cancel.isPending}
          onPress={() => cancel.mutate({ offerId: offer.id, profileId: profile.id })}
        />
      </Row>
    </Card>
  );
}
