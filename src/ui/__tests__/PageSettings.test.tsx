import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { renderRouter } from 'expo-router/testing-library';
import { readFileSync } from 'fs';
import { join } from 'path';
import type { ReactNode } from 'react';
import { AccessibilityInfo, Alert, StyleSheet, Text, type AlertButton } from 'react-native';

import { ApiProvider } from '@/api/ApiProvider';
import { ApiError, type AuthApi, type ProfileDetail, type StoriesApi } from '@/api/contract';
import GiveProfileScreen from '@/app/person/[id]/give';
import PersonSettingsScreen from '@/app/person/[id]/settings';
import { NameAndNote, pageNotice, WhatYouCallThem } from '@/ui/PageSettings';

/**
 * A page's settings (spec-reading 5.2), with the real router and the real data
 * hooks over a server we control: leaving, stepping down and saving all depend
 * on how those behave together. The other settings tests are in PersonRoles,
 * PersonConsent, PersonAccessReturn, MemorialMarker and polish.
 */

jest.mock('expo-image', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Image: (p: object) => <View {...p} /> };
});
/** Every photo is there, drawn from its id. */
jest.mock('@/photos/usePhotoUrl', () => ({
  usePhotoUrl: (id: string, size: string) => ({ source: { uri: `${id}/${size}` }, state: 'shown', attempt: 0, onLoad: jest.fn(), onError: jest.fn(), retry: jest.fn() }),
}));
const mockPickFace = jest.fn();
jest.mock('@/photos/pick', () => ({ pickFace: () => mockPickFace() }));
jest.mock('@/auth/SessionProvider', () => ({
  useMeOrThrow: () => ({ id: 'acc-alex', displayName: 'Alex Rivera', email: 'alex@example.com', selfProfileId: 'me' }),
}));
const mockScale = { current: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  default: () => ({ width: 375, height: 812, scale: 3, fontScale: mockScale.current }),
}));

const at = '2027-01-01T00:00:00Z';
const page = (over: Partial<ProfileDetail> = {}): ProfileDetail => ({
  id: 'dad',
  name: 'Walter Rivera',
  bio: 'Fixed every bike on Elm Street.',
  label: 'Dad',
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 0,
  owner: { id: 'acc-alex', displayName: 'Alex Rivera' },
  managers: [],
  pendingOffer: null,
  pendingHelpers: [],
  ...over,
});

let server: ProfileDetail;
const api = {
  getProfile: jest.fn(async () => server),
  setLabel: jest.fn(async (_id: string, label: string) => void (server = { ...server, label: label.trim() || null })),
  updateProfile: jest.fn(async (_id: string, input: { name: string; bio: string }) => void (server = { ...server, ...input })),
  revokeManager: jest.fn(async () => {}),
  offerProfile: jest.fn(async () => {}),
  cancelOffer: jest.fn(async () => {}),
  uploadPhoto: jest.fn(async () => 'new-face'),
  setFace: jest.fn(async (_id: string, face: string | null) => void (server = { ...server, face })),
};

let alert: jest.SpyInstance;
beforeEach(() => {
  server = page();
  mockScale.current = 1;
  Object.values(api).forEach((f) => f.mockClear());
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => alert.mockRestore());

function providers() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  return function Providers({ children }: { children: ReactNode }) {
    return (
      <ApiProvider value={{ api: api as unknown as StoriesApi, auth: {} as AuthApi }}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </ApiProvider>
    );
  };
}

// renderRouter runs on fake timers.
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(100)));

/** Settings, opened from the person's page over the tabs. */
async function open(over: Partial<ProfileDetail> = {}) {
  server = page(over);
  const Providers = providers();
  await renderRouter(
    {
      _layout: () => (
        <Providers>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          </Stack>
        </Providers>
      ),
      '(tabs)/_layout': () => (
        <Tabs>
          <Tabs.Screen name="index" />
          <Tabs.Screen name="people" />
        </Tabs>
      ),
      '(tabs)/index': () => <Text>Home</Text>,
      '(tabs)/people': () => <Text>Search</Text>,
      'person/[id]/index': () => <Text>The page</Text>,
      'person/[id]/settings': PersonSettingsScreen,
      'person/[id]/give': GiveProfileScreen,
    },
    { initialUrl: '/' },
  );
  await act(async () => router.push('/person/dad'));
  await act(async () => router.push('/person/dad/settings'));
  await settle();
}
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await settle();
};
const back = async () => {
  await act(async () => router.back());
  await settle();
};
/** Holds the next call to the server until `done` or `fail`. */
function hold(call: jest.Mock) {
  let done = () => {};
  let fail = (_e: Error) => {};
  call.mockImplementationOnce(() => new Promise<void>((resolve, reject) => ((done = resolve), (fail = reject))));
  const after = async (settled: () => void) => {
    await act(async () => settled());
    await settle();
  };
  return { done: () => after(() => done()), fail: (e: Error) => after(() => fail(e)) };
}
/** Presses without waiting for what it starts; fireEvent waits for the handler's promise. */
const start = async (button: { props: Record<string, any> }) => {
  await act(async () => void button.props.onClick({ stopPropagation() {}, persist() {} }));
  await settle();
};
const asked = () => {
  const [title, body, buttons] = alert.mock.calls.at(-1)!;
  return [title, body, ...(buttons as AlertButton[]).map((b) => b.text)];
};
const answer = async (text: string) => {
  const buttons = alert.mock.calls.at(-1)![2] as AlertButton[];
  await act(async () => buttons.find((b) => b.text === text)!.onPress?.());
  await settle();
};

describe('US-GHOST-04 what you call them', () => {
  it('US-GHOST-04: says only you see it, and Save appears only when it changed', async () => {
    await open();
    expect(screen.getByRole('header', { name: "Settings for Dad's page" })).toBeOnTheScreen();
    expect(screen.getByText('Only you see this.')).toBeOnTheScreen();
    expect(screen.queryByTestId('save-label')).toBeNull();
    await type('What you call them', 'Pop');
    // Leaving the field saves nothing by itself any more.
    await fireEvent(screen.getByLabelText('What you call them'), 'endEditing');
    expect(api.setLabel).not.toHaveBeenCalled();
    await type('What you call them', 'Dad ');
    expect(screen.queryByTestId('save-label')).toBeNull();
    await type('What you call them', 'Pop');
    await press('Save what you call them');
    expect(api.setLabel).toHaveBeenCalledWith('dad', 'Pop');
    expect(screen.queryByTestId('save-label')).toBeNull();
    expect(screen.getByRole('header', { name: "Settings for Pop's page" })).toBeOnTheScreen();
  });

  it('US-GHOST-04: Return saves too, and only a change', async () => {
    await open();
    const field = screen.getByLabelText('What you call them');
    await fireEvent(field, 'submitEditing');
    expect(api.setLabel).not.toHaveBeenCalled();
    await type('What you call them', 'Pop');
    await fireEvent(field, 'submitEditing');
    await settle();
    expect(api.setLabel).toHaveBeenCalledWith('dad', 'Pop');
  });

  it("US-GHOST-04: when it can't be saved the text stays, with the server's sentence under it", async () => {
    await open();
    api.setLabel.mockRejectedValueOnce(new ApiError('invalid', 'That name is too long.'));
    await type('What you call them', 'Pop');
    await press('Save what you call them');
    expect(screen.getByText('That name is too long.')).toBeOnTheScreen();
    expect(screen.getByLabelText('What you call them')).toHaveProp('value', 'Pop');
    expect(screen.getByTestId('save-label')).toBeEnabled();
  });

  it('US-GHOST-04: the refusal goes once the words change, and the hint comes back', async () => {
    await open();
    api.setLabel.mockRejectedValueOnce(new ApiError('invalid', 'That name is too long.'));
    await type('What you call them', 'Pop');
    await press('Save what you call them');
    expect(screen.queryByText('Only you see this.')).toBeNull();
    await type('What you call them', 'Dad');
    expect(screen.queryByText('That name is too long.')).toBeNull();
    expect(screen.getByText('Only you see this.')).toBeOnTheScreen();
  });

  it('US-GHOST-04: saved, even if the page then cannot reload, there is nothing left to ask about', async () => {
    await open();
    await type('What you call them', 'Pop');
    api.getProfile.mockRejectedValueOnce(new ApiError('network', "Can't reach the server."));
    await press('Save what you call them');
    expect(screen.queryByTestId('save-label')).toBeNull();
    await back();
    expect(alert).not.toHaveBeenCalled();
    expect(screen).toHavePathname('/person/dad');
  });

  it('US-GHOST-04: not on your own page', async () => {
    await open({ isSelf: true, isGhost: false, label: null });
    expect(screen.getByRole('header', { name: 'Settings for your page' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('What you call them')).toBeNull();
    expect(screen.queryByTestId('give-profile')).toBeNull();
  });
});

describe('US-GHOST-04 leaving with something unsaved', () => {
  it('US-GHOST-04: asks once, however many sections changed; Stay keeps it, Leave goes', async () => {
    await open();
    await type('What you call them', 'Pop');
    await press('Edit name and note');
    await type('Note', 'Whistled.');
    await back();
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.calls[0].slice(0, 2)).toEqual(['Leave without saving?', "What you typed won't be kept."]);
    expect((alert.mock.calls[0][2] as AlertButton[]).map((b) => b.text)).toEqual(['Stay', 'Leave']);
    expect(screen).toHavePathname('/person/dad/settings');
    expect(screen.getByLabelText('What you call them')).toHaveProp('value', 'Pop');
    await back();
    await answer('Leave');
    expect(screen).toHavePathname('/person/dad');
    expect(api.setLabel).not.toHaveBeenCalled();
  });

  it('US-GHOST-04: does not ask about nothing, a half-typed email, or an edit that was cancelled', async () => {
    await open();
    await fireEvent.changeText(screen.getByTestId('access-email'), 'sam@');
    await press('Edit name and note');
    await type('Name', 'Walt');
    await press('Cancel');
    await press('Edit name and note');
    expect(screen.getByLabelText('Name')).toHaveProp('value', 'Walter Rivera');
    await back();
    expect(alert).not.toHaveBeenCalled();
    expect(screen).toHavePathname('/person/dad');
  });
});

describe('US-OFFLINE-02 leaving while something is on its way', () => {
  const sending = async () => {
    await open();
    await press("Hand over Dad's page");
    expect(screen).toHavePathname('/person/dad/give');
    const reply = hold(api.offerProfile);
    await fireEvent.changeText(screen.getByTestId('give-email'), 'walter@example.com');
    await start(screen.getByTestId('send-offer'));
    expect(api.offerProfile).toHaveBeenCalledTimes(1);
    await back();
    expect(asked()).toEqual(['Still sending', 'One moment.', 'OK']);
    expect(screen).toHavePathname('/person/dad/give');
    return reply;
  };

  it('US-CLAIM-06: a hand-over being sent says to wait, then closes only its own sheet', async () => {
    const reply = await sending();
    await reply.done();
    expect(screen).toHavePathname('/person/dad/settings');
    await answer('OK');
    expect(screen).toHavePathname('/person/dad/settings');
  });

  it('US-CLAIM-06: a hand-over that failed can be left again, after the usual question', async () => {
    const reply = await sending();
    await reply.fail(new ApiError('network', "Can't reach the server."));
    await answer('OK');
    expect(screen).toHavePathname('/person/dad/give');
    await back();
    expect(asked()[0]).toBe('Leave without sending?');
    await answer('Leave');
    expect(screen).toHavePathname('/person/dad/settings');
  });

  it('US-GHOST-04: a name being saved says to wait, and then there is nothing to ask', async () => {
    await open();
    const reply = hold(api.setLabel);
    await type('What you call them', 'Pop');
    await start(screen.getByTestId('save-label'));
    await back();
    expect(asked()).toEqual(['Still saving', 'One moment.', 'OK']);
    await reply.done();
    await back();
    expect(alert).toHaveBeenCalledTimes(1);
    expect(screen).toHavePathname('/person/dad');
  });

  it('US-MANAGE-04: stepping down offers no way out that would close another screen afterwards', async () => {
    await open({
      role: 'manager',
      owner: { id: 'acc-sam', displayName: 'Sam Rivera' },
      managers: [{ id: 'acc-alex', displayName: 'Alex Rivera' }],
    });
    await type('What you call them', 'Pop');
    const reply = hold(api.revokeManager);
    await start(screen.getByRole('button', { name: 'Step down' }));
    await back();
    expect(asked()).toEqual(['Still saving', 'One moment.', 'OK']);
    await reply.done();
    await answer('OK');
    expect(screen).toHavePathname('/people');
  });
});

describe('US-SELF-02 name and note', () => {
  it('US-SELF-02: while it saves the fields and Cancel wait, so nothing typed is lost with the editor', async () => {
    await open();
    await press('Edit name and note');
    await type('Note', 'One');
    const reply = hold(api.updateProfile);
    await start(screen.getByTestId('save-details'));
    expect(screen.getByLabelText('Name')).toHaveProp('editable', false);
    expect(screen.getByLabelText('Note')).toHaveProp('editable', false);
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await reply.fail(new ApiError('network', "Can't reach the server."));
    expect(screen.getByLabelText('Note')).toHaveProp('editable', true);
    expect(screen.getByLabelText('Note')).toHaveProp('value', 'One');
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  });

  it('US-SELF-02: saves and closes; a failure keeps what was typed', async () => {
    await open();
    await press('Edit name and note');
    await type('Name', 'Walter J. Rivera');
    api.updateProfile.mockRejectedValueOnce(new ApiError('network', "Can't reach the server. Check your connection."));
    await press('Save name and note');
    expect(screen.getByText("Can't reach the server. Check your connection.")).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(screen.getByLabelText('Name')).toHaveProp('value', 'Walter J. Rivera');
    await press('Save name and note');
    expect(api.updateProfile).toHaveBeenLastCalledWith('dad', { name: 'Walter J. Rivera' });
    expect(screen.getByRole('button', { name: 'Edit name and note' })).toBeOnTheScreen();
  });

  it('US-SELF-02: a note is sent with the one it was made from, so nobody else’s words are written over', async () => {
    const Providers = providers();
    const refetch = jest.fn(async () => undefined);
    const editor = (bio?: string) => (
      <Providers>
        <NameAndNote profile={page(bio === undefined ? {} : { bio })} refetch={refetch} />
      </Providers>
    );
    const view = await render(editor());
    await press('Edit name and note');
    await type('Note', 'Fixed bikes and taught swimming.');
    // Sam's note arrives while it is being typed.
    await view.rerender(editor('Taught Sam to whistle, 1971.'));
    api.updateProfile.mockRejectedValueOnce(new ApiError('invalid', 'Someone else changed this note.'));
    await press('Save name and note');
    expect(api.updateProfile).toHaveBeenLastCalledWith('dad', { bio: 'Fixed bikes and taught swimming.', bioWas: 'Fixed every bike on Elm Street.' });
    expect(refetch).toHaveBeenCalled();
    expect(screen.getByLabelText('Note')).toHaveProp('value', 'Fixed bikes and taught swimming.');
    await press('Cancel');
    await press('Edit name and note');
    expect(screen.getByLabelText('Note')).toHaveProp('value', 'Taught Sam to whistle, 1971.');
    // Now made from theirs.
    await type('Note', 'Taught Sam to whistle, 1971. Fixed bikes.');
    await press('Save name and note');
    expect(api.updateProfile).toHaveBeenLastCalledWith('dad', { bio: 'Taught Sam to whistle, 1971. Fixed bikes.', bioWas: 'Taught Sam to whistle, 1971.' });
  });

  it('US-SELF-02: a page refreshed meanwhile updates what is shown, but never what is being typed', async () => {
    const Providers = providers();
    const view = await render(
      <Providers>
        <WhatYouCallThem profile={page()} />
        <NameAndNote profile={page()} refetch={jest.fn()} />
      </Providers>,
    );
    await type('What you call them', 'Pop');
    await fireEvent.press(screen.getByRole('button', { name: 'Edit name and note' }));
    await view.rerender(
      <Providers>
        <WhatYouCallThem profile={page({ label: 'Papa' })} />
        <NameAndNote profile={page({ name: 'Walt Rivera' })} refetch={jest.fn()} />
      </Providers>,
    );
    expect(screen.getByLabelText('What you call them')).toHaveProp('value', 'Pop');
    expect(screen.getByLabelText('Name')).toHaveProp('value', 'Walt Rivera');
  });
});

describe('US-MANAGE-04 who looks after this page', () => {
  const helping = { role: 'manager' as const, owner: { id: 'acc-sam', displayName: 'Sam Rivera' }, managers: [{ id: 'acc-alex', displayName: 'Alex Rivera' }] };

  it('US-MANAGE-04: stepping down leaves for Search, past the page that is no longer mine, without asking', async () => {
    await open(helping);
    await type('What you call them', 'Pop');
    await press('Step down');
    expect(api.revokeManager).toHaveBeenCalledWith('dad', 'acc-alex');
    expect(alert).not.toHaveBeenCalled();
    expect(screen).toHavePathname('/people');
    expect(screen.queryByText('The page')).toBeNull();
    expect(router.canDismiss()).toBe(false);
  });

  it('US-MANAGE-04: when it fails I stay, and it says why', async () => {
    await open(helping);
    api.revokeManager.mockRejectedValueOnce(new ApiError('network', "Can't reach the server."));
    await press('Step down');
    expect(screen).toHavePathname('/person/dad/settings');
    expect(screen.getByText("Can't reach the server.")).toBeOnTheScreen();
  });

  it('US-A11Y-02: each button says who it is about, starting with the words shown (VIS-2)', async () => {
    await open({
      managers: [
        { id: 'acc-sam', displayName: 'Sam' },
        { id: 'acc-priya', displayName: 'Priya' },
      ],
      pendingHelpers: [{ id: 'h1', email: 'june@example.com', kind: 'manager', keepSender: true, expiresAt: at }],
    });
    for (const [name, shown] of [
      ['Hand over to Sam', 'Hand over'],
      ['Remove Sam as a helper', 'Remove'],
      ['Hand over to Priya', 'Hand over'],
      ['Remove Priya as a helper', 'Remove'],
      ['Cancel ask, june@example.com', 'Cancel ask'],
    ]) {
      expect(within(screen.getByRole('button', { name })).getByText(shown)).toBeOnTheScreen();
    }
    await press('Remove Priya as a helper');
    expect(api.revokeManager).toHaveBeenCalledWith('dad', 'acc-priya');
    expect(screen).toHavePathname('/person/dad/settings');
  });

  it.each([
    ['side by side, only the first button is pulled to its edge (VIS-10)', 1, [-16, undefined]],
    ['stacked at large text, both line up', 3, [-16, -16]],
  ])('US-A11Y-01: %s', async (_name, scale, margins) => {
    mockScale.current = scale;
    await open({ managers: [{ id: 'acc-sam', displayName: 'Sam' }] });
    const pull = (name: string) => StyleSheet.flatten(screen.getByRole('button', { name }).props.style).marginLeft;
    expect([pull('Hand over to Sam'), pull('Remove Sam as a helper')]).toEqual(margins);
  });
});

describe('US-SELF-08 my own page', () => {
  it('US-SELF-08: a helper can be removed, but not handed the page, which is always refused', async () => {
    await open({ isSelf: true, isGhost: false, label: null, managers: [{ id: 'acc-sam', displayName: 'Sam' }] });
    expect(screen.queryByRole('button', { name: /Hand over/ })).toBeNull();
    const remove = screen.getByRole('button', { name: 'Remove Sam as a helper' });
    expect(StyleSheet.flatten(remove.props.style).marginLeft).toBe(-16);
  });
});

describe('US-CLAIM-06 a page that could not be loaded', () => {
  it('US-OFFLINE-01: says so, like the page itself, with Try again only when it could help', async () => {
    api.getProfile.mockRejectedValueOnce(new ApiError('network', "Can't reach the server. Check your connection."));
    await open();
    expect(screen.getByText("Can't reach the server. Check your connection.")).toBeOnTheScreen();
    await press('Try again');
    expect(screen.getByRole('header', { name: "Settings for Dad's page" })).toBeOnTheScreen();
  });

  it('US-CLAIM-06: pulling down asks again, so an answered offer goes away (REL-12)', async () => {
    await open({ pendingOffer: { id: 'o1', email: 'walter@example.com', kind: 'claim', keepSender: true, expiresAt: at } });
    expect(screen.getByRole('header', { name: 'Offered to Dad' })).toBeOnTheScreen();
    // Its words line up with the ones above (VIS-10).
    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Cancel offer' }).props.style).marginLeft).toBe(-16);
    server = page();
    await act(async () => screen.getByTestId('screen-scroll').props.refreshControl.props.onRefresh());
    await settle();
    expect(screen.queryByText('Offered to Dad')).toBeNull();
  });
});

describe('US-SELF-04 changing the photo of a page', () => {
  const chosen = { width: 512, height: 512, card: new ArrayBuffer(1), full: null, previewUri: 'file:///face.jpg' };
  const shown = () => screen.queryByTestId('avatar-photo', { includeHiddenElements: true })?.props.source.uri;
  beforeEach(() => mockPickFace.mockReset().mockResolvedValue(chosen));

  it('US-SELF-04: only when there is one; adding the first stays on the page', async () => {
    await open();
    for (const id of ['change-face', 'remove-face', 'add-face']) expect(screen.queryByTestId(id)).toBeNull();
  });

  it('US-SELF-04: Change photo acts at once', async () => {
    await open({ face: 'old-face', role: 'manager' });
    expect(shown()).toBe('old-face/card');
    await press('Change photo');
    expect(api.uploadPhoto).toHaveBeenCalledWith(chosen);
    expect(api.setFace).toHaveBeenCalledWith('dad', 'new-face');
    expect(shown()).toBe('new-face/card');
    expect(alert).not.toHaveBeenCalled();
  });

  it('US-SELF-04: while it saves it says so, neither button works, and leaving says to wait', async () => {
    await open({ face: 'old-face' });
    const reply = hold(api.uploadPhoto as jest.Mock);
    await start(screen.getByTestId('change-face'));
    expect(screen.getByTestId('change-face')).toHaveTextContent('Saving your photo…');
    expect(screen.getByTestId('change-face')).toBeDisabled();
    expect(screen.getByTestId('remove-face')).toBeDisabled();
    await back();
    expect(asked()).toEqual(['Still saving', 'One moment.', 'OK']);
    await reply.fail(new ApiError('network', "Can't reach the server."));
    expect(screen.getByText("The photo didn't upload. Check your connection and try again.")).toBeOnTheScreen();
    // The old one stays until the new one is saved.
    expect(shown()).toBe('old-face/card');
    expect(api.setFace).not.toHaveBeenCalled();
    await back();
    expect(screen).toHavePathname('/person/dad');
  });

  it('US-SELF-04: Remove asks first, because the old one is not kept', async () => {
    await open({ face: 'old-face' });
    await press('Remove photo of Dad');
    expect(asked()).toEqual(["Remove Dad's photo?", 'Their initials will show instead.', 'Cancel', 'Remove']);
    expect((alert.mock.calls[0][2] as AlertButton[])[1].style).toBe('destructive');
    expect(api.setFace).not.toHaveBeenCalled();
    await answer('Remove');
    expect(api.setFace).toHaveBeenCalledWith('dad', null);
    expect(shown()).toBeUndefined();
    expect(screen.queryByTestId('change-face')).toBeNull();
  });

  it('US-SELF-04: on your own page it is yours', async () => {
    await open({ face: 'old-face', isSelf: true, isGhost: false, label: null });
    await press('Remove photo of you');
    expect(asked().slice(0, 2)).toEqual(['Remove your photo?', 'Your initials will show instead.']);
  });

  it('US-OFFLINE-01: a removal that failed keeps it and says why, not that it did not upload', async () => {
    await open({ face: 'old-face' });
    api.setFace.mockRejectedValueOnce(new ApiError('network', "Can't reach the server. Check your connection."));
    await press('Remove photo of Dad');
    api.getProfile.mockClear();
    await answer('Remove');
    // Only the answer may have been lost, so it says neither, and looks.
    expect(screen.getByText("We couldn't tell if the photo was removed. Check your connection and look again.")).toBeOnTheScreen();
    expect(api.getProfile).toHaveBeenCalled();
    expect(shown()).toBe('old-face/card');
  });

  it('US-A11Y-02: VoiceOver hears that it was changed, and that it was removed', async () => {
    const heard = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {});
    heard.mockClear();
    await open({ face: 'old-face' });
    await press('Change photo');
    await press('Remove photo of Dad');
    await answer('Remove');
    expect(heard.mock.calls.map(([words]) => words)).toEqual(['Saving your photo…', 'Photo changed.', 'Photo removed.']);
    heard.mockRestore();
  });

  it('US-OFFLINE-01: pulling down asks for every photo again', async () => {
    const again = jest.spyOn(QueryClient.prototype, 'invalidateQueries');
    await open({ face: 'old-face' });
    again.mockClear();
    await act(async () => screen.getByTestId('screen-scroll').props.refreshControl.props.onRefresh());
    await settle();
    expect(again).toHaveBeenCalledWith({ queryKey: ['photo'] });
    again.mockRestore();
  });
});

describe('US-A11Y-02 what went wrong is heard on iPhone, where live regions are silent', () => {
  it('US-A11Y-02: what you call them, name and note, helpers, and cancelling an offer', async () => {
    const heard = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {});
    heard.mockClear();
    await open({ managers: [{ id: 'acc-sam', displayName: 'Sam' }], pendingOffer: { id: 'o1', email: 'walter@example.com', kind: 'claim', keepSender: true, expiresAt: at } });
    await type('What you call them', 'Pop');
    api.setLabel.mockRejectedValueOnce(new ApiError('invalid', 'That is too long.'));
    await press('Save what you call them');
    await press('Edit name and note');
    await type('Name', 'W');
    api.updateProfile.mockRejectedValueOnce(new ApiError('invalid', 'That name is too long.'));
    await press('Save name and note');
    api.revokeManager.mockRejectedValueOnce(new ApiError('invalid', 'They already left.'));
    await press('Remove Sam as a helper');
    api.cancelOffer.mockRejectedValueOnce(new ApiError('invalid', 'This offer has ended.'));
    await press('Cancel offer');
    expect(heard.mock.calls.map(([words]) => words)).toEqual(['That is too long.', 'That name is too long.', 'They already left.', 'This offer has ended.']);
    heard.mockRestore();
  });
});

// Takes over from handoverWording, which read the person page for words that now live here.
describe('hand-over wording (VC-21)', () => {
  const read = (file: string) => readFileSync(join(__dirname, '..', '..', file), 'utf8');

  it('US-CLAIM-06: "hand over" is the only verb, on the button and in the confirm', () => {
    const source = read('ui/PageSettings.tsx');
    expect(source).not.toMatch(/Make owner|their profile|Someone else|wants you to look after/);
    expect(source).toMatch(/label="Hand over"/);
    expect(source).toMatch(/`Hand over \$\{profile\.name\}'s page to \$\{name\}\?`/);
    expect(source).toMatch(/text: 'Yes, hand over'/);
    expect(source).toMatch(/`Hand over \$\{heading\}'s page`/);
    expect(read('app/person/[id]/give.tsx')).toMatch(/title=\{`Hand over \$\{name\}'s page`\}/);
    expect(read('ui/Waiting.tsx')).toMatch(/wants to hand over \$\{offer\.profileName\}'s page to you/);
  });

  it('US-CLAIM-06: a notice is only ever for the owner', () => {
    expect(pageNotice(page({ role: 'manager', lastOfferAnswer: { kind: 'claim', who: 'x@example.com', decidedAt: at } }))).toBeNull();
  });
});
