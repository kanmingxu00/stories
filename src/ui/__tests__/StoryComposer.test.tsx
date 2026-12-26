import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { createRef, useState, type ComponentProps, type ComponentRef } from 'react';
import { AccessibilityInfo, Dimensions, Keyboard, StyleSheet, TextInput } from 'react-native';

import { ApiError, type KnownPerson, type ProfileSummary, type StoryDraft } from '@/api/contract';
import { audienceSentence } from '@/domain/audience';
import { StoryComposer, type ComposerContent } from '@/ui/StoryComposer';

import { keyboardElsewhere, lowerKeyboard, raiseKeyboard, showKeyboard } from './keyboard';

const mockUseWindowDimensions = jest.fn();
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => mockUseWindowDimensions(),
}));
const fontScale = (scale: number) => mockUseWindowDimensions.mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: scale });

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));

const mockKnown: { current: KnownPerson[] } = { current: [] };
jest.mock('@/api/hooks', () => ({ usePeopleInMyStories: () => ({ data: mockKnown.current }) }));
jest.mock('@/auth/SessionProvider', () => ({}));

const profile = (over: Partial<ProfileSummary>): ProfileSummary => ({
  id: 'x', name: 'X', bio: '', label: null, role: 'owner', isGhost: true, isSelf: false, storyCount: 0, ...over,
});
const ME = profile({ id: 'me', name: 'Alex Rivera', isSelf: true, isGhost: false });
const DAD = profile({ id: 'dad', name: 'Walter Rivera', label: 'Dad' });
const GRAN = profile({ id: 'gran', name: 'June Rivera', label: 'Grandma' });
const PRIYA = { profileId: 'priya', displayName: 'Priya' };

const empty = { tellerProfileId: ME.id, title: '', plain: '', mentions: [], occurred: null };
type Props = ComponentProps<typeof StoryComposer>;

async function setup(extra: Partial<Props> = {}) {
  const onSubmit = jest.fn(async (_draft: StoryDraft) => {});
  const onCreatePerson = jest.fn(async (_name: string) => 'new');
  const props: Props = { initial: empty, profiles: [ME, DAD], submitLabel: 'Save story', onCreatePerson, onSubmit, ...extra };
  const { rerender } = await render(<StoryComposer {...props} />);
  return { onSubmit, onCreatePerson, update: (more: Partial<Props>) => rerender(<StoryComposer {...props} {...more} />) };
}

const input = () => screen.getByTestId('story-body');
const story = () => input().props.value as string;
async function type(text: string) {
  // "@" is answered on top of the keyboard.
  if (text.includes('@')) await raiseKeyboard();
  await fireEvent.changeText(input(), text);
  await fireEvent(input(), 'selectionChange', { nativeEvent: { selection: { start: text.length, end: text.length } } });
}
const tap = (id: string) => fireEvent.press(screen.getByTestId(id));
const chip = (name: string) => screen.getByRole('button', { name });
/** Whichever Save is on the screen: the keyboard has its own. */
const saveButton = () => (screen.queryByTestId('submit-story') ? 'submit-story' : 'submit-story-keyboard');
const save = () => tap(saveButton());
const saved = async (fn: jest.Mock, n = 1) => {
  await waitFor(() => expect(fn).toHaveBeenCalledTimes(n));
  return fn.mock.calls[n - 1][0] as StoryDraft;
};
/** Chips in the order they are on screen. */
const chips = () =>
  screen.getAllByTestId(/^about-(selected|person)-\d+$/).map((c) => `${c.props.accessibilityState.selected ? '*' : ''}${c.props.accessibilityLabel}`);
const row = () => within(screen.getByTestId('mention-row'));

beforeEach(() => {
  fontScale(1);
  mockKnown.current = [];
});

describe('StoryComposer: choosing who it is about', () => {
  it('US-A11Y-05: tap a person, write without "@", and the story is linked to them', async () => {
    const { onSubmit } = await setup();
    await fireEvent.press(chip('Dad'));
    expect(screen.getByTestId('about-selected-0')).toHaveProp('accessibilityLabel', 'Dad');
    await type('My dad taught me to whistle.');
    await save();
    expect(await saved(onSubmit)).toMatchObject({ tellerProfileId: 'me', body: 'My @[dad](p:dad) taught me to whistle.' });
  });

  it('US-A11Y-05: says "About Dad." when the story never names him', async () => {
    const { onSubmit } = await setup();
    await fireEvent.press(chip('Dad'));
    await type('He whistled all day.');
    await save();
    expect((await saved(onSubmit)).body).toBe('He whistled all day.\n\nAbout @[Dad](p:dad).');
  });

  // NEW-4, VIS-8
  it('US-COMPOSE-02: writing first is no mistake; Save asks who it is about, and choosing never saves by itself', async () => {
    const { onSubmit } = await setup();
    await type('He taught me to whistle.');
    expect(screen.queryByText(/@/)).toBeNull();
    expect(screen.queryByTestId('composer-problem')).toBeNull();
    expect(screen.getByTestId('submit-story')).toBeEnabled();
    await save();
    expect(screen.getByRole('header', { name: 'Who is this story about?' })).toBeOnTheScreen();
    await tap('picker-person-0');
    expect(screen.queryByTestId('person-picker')).toBeNull();
    expect(chips()).toEqual(['*Dad']);
    expect(onSubmit).not.toHaveBeenCalled();
    await save();
    await saved(onSubmit);
  });

  it('US-COMPOSE-05: Save waits only for words', async () => {
    await setup();
    expect(screen.getByTestId('submit-story')).toBeDisabled();
    await type('   ');
    expect(screen.getByTestId('submit-story')).toBeDisabled();
  });

  it('US-MENTION-01: chips never move, and one taken off comes back with the same tap', async () => {
    const { onSubmit } = await setup({ profiles: [ME, DAD, GRAN] });
    await fireEvent.press(chip('Grandma'));
    expect(chips()).toEqual(['Dad', '*Grandma']);
    await fireEvent.press(chip('Grandma'));
    expect(chips()).toEqual(['Dad', 'Grandma']);
    await fireEvent.press(chip('Grandma'));
    await type('Dad sang');
    await save();
    // Dad's name alone never adds him.
    expect((await saved(onSubmit)).body).toBe('Dad sang\n\nAbout @[Grandma](p:gran).');
  });

  it('US-MENTION-01: offers up to five people; the writer first when someone else tells it', async () => {
    const many = Array.from({ length: 7 }, (_, i) => profile({ id: `p${i}`, name: `Person ${i}` }));
    await setup({ profiles: [...many, ME], initial: { ...empty, tellerProfileId: 'p0' } });
    expect(chips()).toEqual(['Me', 'Person 1', 'Person 2', 'Person 3', 'Person 4']);
    expect(screen.getByTestId('about-more')).toHaveTextContent('Someone else');
  });

  it('US-MENTION-01: with nobody yet, the way in says so', async () => {
    await setup({ profiles: [ME] });
    expect(screen.getByTestId('about-more')).toHaveTextContent('Choose someone');
    await tap('about-more');
    expect(screen.getByText('Type a name to add the first person.')).toBeOnTheScreen();
    expect(screen.getByTestId('picker-name').props.autoFocus).toBe(true);
  });

  // REL-2
  it('US-MENTION-01: two people called the same are told apart, and both are saved', async () => {
    const rosa = profile({ id: 'rosa', name: 'Rosa Diaz', label: 'Grandma' });
    const { onSubmit } = await setup({ profiles: [ME, GRAN, rosa] });
    expect(chips()).toEqual(['Grandma · June Rivera', 'Grandma · Rosa Diaz']);
    await fireEvent.press(chip('Grandma · June Rivera'));
    await fireEvent.press(chip('Grandma · Rosa Diaz'));
    await type('Grandma met Grandma');
    await save();
    expect((await saved(onSubmit)).body).toBe('@[Grandma](p:gran) met @[Grandma](p:rosa)');
  });

  it('US-MENTION-01: whoever is mentioned is a chip; taking them off turns "@Dad" into "Dad"', async () => {
    const { onSubmit } = await setup({
      profiles: [ME, DAD, GRAN],
      initial: { ...empty, plain: 'Dad and @Dad with @Mom', mentions: [{ profileId: 'dad', display: 'Dad' }, { profileId: 'gran', display: 'Mom' }] },
    });
    expect(chips()).toEqual(['*Dad', '*Grandma']);
    await fireEvent.press(chip('Dad'));
    expect(story()).toBe('Dad and Dad with @Mom');
    await save();
    expect((await saved(onSubmit)).body).toBe('Dad and Dad with @[Mom](p:gran)');
    // Her words deleted: she is still chosen, so she is still in the story.
    await type('Dad and Dad');
    expect(chips()).toEqual(['Dad', '*Grandma']);
    await save();
    expect((await saved(onSubmit, 2)).body).toBe('Dad and Dad\n\nAbout @[Grandma](p:gran).');
  });

  it('US-MENTION-01: they are linked in the order they were picked, whatever order the chips are in', async () => {
    const rosa = profile({ id: 'rosa', name: 'Rosa Diaz', label: 'Grandma' });
    const { onSubmit } = await setup({ profiles: [ME, GRAN, rosa] });
    await fireEvent.press(chip('Grandma · Rosa Diaz'));
    await fireEvent.press(chip('Grandma · June Rivera'));
    await type('Grandma met Grandma');
    await save();
    expect((await saved(onSubmit)).body).toBe('@[Grandma](p:rosa) met @[Grandma](p:gran)');
  });

  it('US-COMPOSE-03: two tellers called the same are told apart, before and after choosing', async () => {
    const rosa = profile({ id: 'rosa', name: 'Rosa Diaz', label: 'Grandma' });
    await setup({ profiles: [ME, GRAN, rosa] });
    await tap('teller-change');
    expect(screen.getByTestId('teller-gran')).toHaveProp('accessibilityLabel', 'Grandma · June Rivera');
    await tap('teller-rosa');
    expect(screen.getByTestId('composer-voice')).toHaveTextContent("In Rosa Diaz's words, written down by you.");
  });

  it.each([
    [profile({ id: 'p', name: 'Will', label: 'Will' }), 'He left it in my will.', 'He left it in my will.\n\nAbout @[Will](p:p).'],
    [profile({ id: 'p', name: 'Joy' }), 'You are my joy.', 'You are my joy.\n\nAbout @[Joy](p:p).'],
    // Added while writing, so only "Dad" is known of him.
    [profile({ id: 'p', name: 'Dad', label: 'Dad' }), 'My dad sang.', 'My @[dad](p:p) sang.'],
    [profile({ id: 'p', name: 'Bob (Uncle)' }), 'Bob (Uncle) sang.', '@[Bob (Uncle)](p:p) sang.'],
  ])('US-A11Y-05: "my dad" is him, but "my will" is only a word: %#', async (p, text, body) => {
    const { onSubmit } = await setup({ profiles: [ME, p] });
    await fireEvent.press(chip(p.name));
    await type(text);
    await save();
    expect((await saved(onSubmit)).body).toBe(body);
  });

  it('US-A11Y-05: a saved story that called him "dad" links "Dad" once it says that instead', async () => {
    const about = [{ profileId: 'dad', display: 'dad', inText: true }];
    const { onSubmit } = await setup({ initial: { ...empty, plain: 'My dad taught me.', about } });
    await type('Dad taught me.');
    await save();
    expect((await saved(onSubmit)).body).toBe('@[Dad](p:dad) taught me.');
    // Named only in its last line: the text gains no links by itself.
    const { onSubmit: again } = await setup({ initial: { ...empty, plain: 'Walter Rivera sang.', about: [{ profileId: 'dad', display: 'Dad' }] } });
    await fireEvent.press(screen.getAllByTestId('submit-story').at(-1)!);
    expect((await saved(again)).body).toBe('Walter Rivera sang.\n\nAbout @[Dad](p:dad).');
  });

  it("US-COMPOSE-03: in someone else's words the person goes by their own name", async () => {
    const { onSubmit } = await setup({ profiles: [ME, DAD, GRAN] });
    await fireEvent.press(chip('Dad'));
    await type('He was a quiet boy.');
    await tap('teller-change');
    await tap('teller-gran');
    expect(screen.getByTestId('composer-voice')).toHaveTextContent("In Grandma's words, written down by you.");
    await save();
    expect(await saved(onSubmit)).toMatchObject({ tellerProfileId: 'gran', body: 'He was a quiet boy.\n\nAbout @[Walter Rivera](p:dad).' });
  });

  it('US-COMPOSE-03: who tells it is one line until changed, and nothing when it can only be you', async () => {
    const { update } = await setup();
    expect(screen.getByTestId('composer-teller')).toHaveTextContent(/Told by you/);
    expect(screen.queryByText('Who is telling it?')).toBeNull();
    await tap('teller-change');
    expect(screen.getByText('Who is telling it?')).toBeOnTheScreen();
    // Whoever tells it is never also who it is about; the choice comes back with them.
    await tap('about-person-0');
    expect(chips()).toEqual(['*Dad']);
    await tap('teller-dad');
    expect(chips()).toEqual(['Me']);
    await tap('teller-me');
    expect(chips()).toEqual(['*Dad']);
    await update({ key: 'alone', profiles: [ME] } as Partial<Props>);
    expect(screen.queryByTestId('composer-teller')).toBeNull();
  });

  it('US-COMPOSE-03: a teller who cannot change has no Change', async () => {
    await setup({ initial: { ...empty, tellerProfileId: 'priya' }, tellerFixed: true, knownNames: { priya: 'Priya' }, writtenByMe: false });
    expect(screen.getByTestId('composer-teller')).toHaveTextContent('Told by Priya');
    expect(screen.queryByTestId('teller-change')).toBeNull();
    expect(screen.queryByTestId('composer-voice')).toBeNull();
  });

  it('US-GHOST-05: someone added on another screen joins the story, which stays as it is', async () => {
    const { update, onSubmit } = await setup();
    await type('June sang.');
    await update({ added: { id: 'june', name: 'June', label: null } });
    expect(story()).toBe('June sang.');
    expect(chips()).toEqual(['Dad', '*June']);
    await save();
    expect((await saved(onSubmit)).body).toBe('@[June](p:june) sang.');
  });

  it('US-OFFLINE-02: someone chosen earlier who can no longer be chosen is taken out, with a line that says so', async () => {
    const about = [{ profileId: 'gone', display: 'Ray', names: ['Ray', 'Ray'] }, { profileId: 'dad', display: 'Dad', names: ['Dad', 'Walter Rivera'] }];
    const { update } = await setup({ initial: { ...empty, plain: 'We fished.', about }, checkPeople: true });
    expect(chips()).toContain('*Ray');
    await update({ connectionsLoaded: true });
    expect(chips()).toEqual(['*Dad']);
    expect(screen.getByTestId('composer-problem')).toHaveTextContent("Someone you'd chosen isn't available any more. Check who it's about.");
  });

  it('US-OFFLINE-02: if whoever told it is gone, the writer tells it, and is asked to check', async () => {
    await setup({ initial: { ...empty, tellerProfileId: 'gone', plain: 'We fished.' }, checkPeople: true, connectionsLoaded: true });
    expect(screen.getByTestId('composer-teller')).toHaveTextContent(/Told by you/);
    expect(screen.getByTestId('composer-problem')).toHaveTextContent("Check who is telling this story and who it's about.");
  });

  it("US-OFFLINE-01: words don't wait for the list of people", async () => {
    const retry = jest.fn();
    const { update } = await setup({ profiles: undefined, selfId: 'me' });
    await type('He whistled.');
    await update({ profiles: undefined, selfId: 'me', onRetryPeople: retry });
    expect(screen.getByText("Couldn't load your people. Check your connection.")).toBeOnTheScreen();
    await fireEvent.press(chip('Try again'));
    expect(retry).toHaveBeenCalled();
    await update({ profiles: [ME, DAD], selfId: 'me' });
    expect(story()).toBe('He whistled.');
    expect(chips()).toEqual(['Dad']);
  });
});

describe('StoryComposer: who may be added when editing (SEC-2, owner answer 1)', () => {
  const editing = {
    mayAdd: false,
    knownNames: { dad: 'Walter' },
    profiles: [ME, GRAN],
    connections: [PRIYA],
    initial: { ...empty, plain: 'Dad sang.', about: [{ profileId: 'dad', display: 'Dad' }, { profileId: 'me', display: 'Al' }], tellerProfileId: 'x' },
  };
  it('US-MENTION-02: offers nobody new, but someone taken out can be put back', async () => {
    const { onSubmit } = await setup(editing);
    expect(chips()).toEqual(['*Walter', '*Me']);
    expect(screen.queryByTestId('about-more')).toBeNull();
    await type('Dad sang with @Gr');
    expect(screen.queryByTestId('mention-row')).toBeNull();
    await fireEvent.press(chip('Walter'));
    await fireEvent.press(chip('Me'));
    await type('Dad sang.');
    await save();
    expect(screen.queryByTestId('person-picker')).toBeNull();
    await lowerKeyboard();
    expect(screen.getByTestId('composer-problem')).toHaveTextContent('Choose who this story is about.');
    await fireEvent.press(chip('Walter'));
    await save();
    expect((await saved(onSubmit)).body).toBe('@[Dad](p:dad) sang.');
  });
});

describe('StoryComposer: "@" for those who know it', () => {
  it('US-MENTION-01: suggestions sit on the keyboard bar; choosing writes the name and selects the chip', async () => {
    const { onSubmit } = await setup({ connections: [PRIYA] });
    await type('We went fishing with @Da');
    expect(within(screen.getByTestId('composer-keyboard-bar')).getByText('Dad · Walter Rivera')).toBeOnTheScreen();
    expect(within(screen.getByTestId('screen-scroll')).queryByText('Dad · Walter Rivera')).toBeNull();
    await fireEvent.press(row().getByText('Dad · Walter Rivera'));
    expect(story()).toBe('We went fishing with Dad ');
    expect(input().props.selection).toEqual({ start: 25, end: 25 });
    expect(chips()).toEqual(['*Dad']);
    expect(screen.queryByTestId('mention-row')).toBeNull();
    await save();
    expect((await saved(onSubmit)).body).toBe('We went fishing with @[Dad](p:dad)');
  });

  // REL-8, NEW-2
  it('US-MENTION-01: with a keyboard of its own, that covers nothing, they are above Save while Story is typed in', async () => {
    const { onSubmit } = await setup();
    await fireEvent(input(), 'focus');
    const text = 'With @Da';
    await fireEvent.changeText(input(), text);
    await fireEvent(input(), 'selectionChange', { nativeEvent: { selection: { start: text.length, end: text.length } } });
    expect(screen.queryByTestId('composer-keyboard-bar')).toBeNull();
    await fireEvent.press(row().getByText('Dad · Walter Rivera'));
    await save();
    expect((await saved(onSubmit)).body).toBe('With @[Dad](p:dad)');
    await fireEvent.changeText(input(), text);
    await fireEvent(input(), 'selectionChange', { nativeEvent: { selection: { start: text.length, end: text.length } } });
    expect(row().getByText('Dad · Walter Rivera')).toBeOnTheScreen();
    await fireEvent(input(), 'blur');
    expect(screen.queryByTestId('mention-row')).toBeNull();
  });

  it('US-MENTION-01: the words after a chosen name never bring it back or offer "Dad went"', async () => {
    await setup();
    await fireEvent.press(chip('Dad'));
    for (const text of ['@Dad', '@Dad w', '@Dad went', '@Dad went to']) {
      await type(text);
      expect(screen.queryByTestId('mention-row')).toBeNull();
    }
  });

  it('US-MENTION-01: "@Dad" typed in full without tapping is still Dad, never a new person', async () => {
    const { onSubmit } = await setup();
    for (const text of ['@Dad', '@Dad w', '@Dad went', '@Dad’s', '@Dad.', '@Dad!', 'Hello @Dad, hi']) {
      await type(text);
      expect(row().getByText('Dad · Walter Rivera')).toBeOnTheScreen();
      expect(screen.queryByTestId('mention-add')).toBeNull();
    }
    await type('@Dad went');
    await fireEvent.press(row().getByText('Dad · Walter Rivera'));
    expect(story()).toBe('Dad went');
    expect(input().props.selection).toEqual({ start: 8, end: 8 });
    await save();
    expect((await saved(onSubmit)).body).toBe('@[Dad](p:dad) went');
  });

  it.each(['I miss you @Dad.', '@Dad went fishing', '@Dad went'])('US-COMPOSE-02: Save with "%s" and nobody chosen offers Dad, first', async (text) => {
    const { onSubmit, onCreatePerson } = await setup({ profiles: [ME, GRAN, DAD] });
    await type(text);
    await save();
    expect(screen.getByTestId('picker-name').props.value).toBe('');
    expect(screen.queryByTestId('picker-add')).toBeNull();
    await tap('picker-person-0');
    await save();
    expect((await saved(onSubmit)).body).toBe(text.replace('@Dad', '@[Dad](p:dad)'));
    expect(onCreatePerson).not.toHaveBeenCalled();
  });

  it('US-PEOPLE-02: the same for a Dad only in a story they can read', async () => {
    mockKnown.current = [{ names: ['Dad'], storyId: 's9', toldBy: 'Alex' }];
    await setup({ profiles: [ME] });
    await type('@Dad went');
    expect(screen.queryByTestId('mention-add')).toBeNull();
    await tap('mention-more');
    expect(screen.getByTestId('picker-name').props.value).toBe('Dad');
    await tap('picker-elsewhere');
    await tap('picker-own-page');
    expect(story()).toBe('Dad went');
  });

  // REL-2
  it('US-GHOST-05: Save waits for someone being added, so they are in the story', async () => {
    let answer: (id: string) => void = () => {};
    const { onSubmit } = await setup({ onCreatePerson: jest.fn(() => new Promise<string>((resolve) => (answer = resolve))) });
    await fireEvent.press(chip('Dad'));
    await type('Dad met @June');
    await act(async () => {
      void fireEvent.press(row().getByText('+ Add “June” as a new person'));
      void fireEvent.press(screen.getByTestId('submit-story-keyboard'));
    });
    expect(screen.getByTestId('mention-add')).toHaveTextContent('Adding…');
    for (const id of ['submit-story-keyboard', 'submit-story']) {
      expect(screen.getByTestId(id)).toBeDisabled();
      expect(screen.getByTestId(id)).toHaveTextContent('Adding…');
      await lowerKeyboard();
    }
    await save();
    expect(onSubmit).not.toHaveBeenCalled();
    await act(async () => answer('june'));
    await save();
    expect((await saved(onSubmit)).body).toBe('@[Dad](p:dad) met @[June](p:june)');
  });

  it('US-GHOST-05: adds a new name from the bar', async () => {
    const { onCreatePerson, onSubmit } = await setup();
    await type('A day with @Aunt Lou');
    await fireEvent.press(row().getByText('+ Add “Aunt Lou” as a new person'));
    expect(onCreatePerson).toHaveBeenCalledWith('Aunt Lou');
    expect(chips()).toEqual(['Dad', '*Aunt Lou']);
    await save();
    expect((await saved(onSubmit)).body).toBe('A day with @[Aunt Lou](p:new)');
  });

  // REL-4
  it('US-GHOST-05: words typed while someone is being added are kept, and the cursor is left alone', async () => {
    let answer: (id: string) => void = () => {};
    await setup({ onCreatePerson: jest.fn(() => new Promise<string>((resolve) => (answer = resolve))) });
    await type('@Ray');
    await act(async () => void fireEvent.press(row().getByText('+ Add “Ray” as a new person')));
    await type('@Ray taught me to drive in the old truck');
    await act(async () => answer('ray'));
    expect(story()).toBe('Ray taught me to drive in the old truck');
    expect(input().props.selection).toBeUndefined();
    expect(chips()).toEqual(['Dad', '*Ray']);
  });

  it('US-GHOST-05: if adding fails, it says so and the text stays', async () => {
    await setup({ onCreatePerson: jest.fn(async () => Promise.reject(new ApiError('network', 'x'))) });
    await type('@Ray');
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
    await fireEvent.press(row().getByText('+ Add “Ray” as a new person'));
    // The keyboard would cover it.
    expect(dismiss).toHaveBeenCalled();
    dismiss.mockRestore();
    await lowerKeyboard();
    expect(screen.getByTestId('composer-problem')).toHaveTextContent("Couldn't add them. Check your connection and try again.");
    expect(story()).toBe('@Ray');
  });

  it('US-CONNECT-01: a connection is chosen only in the picker, which says what they will be able to do', async () => {
    const { onSubmit } = await setup({ connections: [PRIYA] });
    await type('Swimming with @Pri');
    expect(row().queryByText('Priya')).toBeNull();
    await fireEvent.press(row().getByText('Someone else'));
    expect(screen.getByTestId('picker-name').props.value).toBe('Pri');
    expect(screen.getByRole('header', { name: 'People you’re connected with' })).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole('button', { name: "Priya. You're connected. They'll be able to read this story and change it." }),
    );
    expect(story()).toBe('Swimming with Priya ');
    await save();
    expect((await saved(onSubmit)).body).toBe('Swimming with @[Priya](p:priya)');
  });

  it('US-GHOST-05: never offers to add a name that is already someone', async () => {
    await setup({ connections: [PRIYA] });
    await type('With @Priya');
    expect(screen.queryByText(/Add “Priya”/)).toBeNull();
    await type('With @walter rivera');
    expect(screen.queryByText(/^\+ Add/)).toBeNull();
  });
});

describe('PersonPicker', () => {
  const open = async (extra: Partial<Props> = {}, text = '') => {
    const all = await setup({ profiles: [ME, DAD, GRAN], connections: [PRIYA], ...extra });
    if (text) await type(text);
    await tap('about-more');
    return all;
  };
  const rows = () => screen.queryAllByTestId(/^picker-person-/).map((r) => r.props.accessibilityLabel.split('. ')[0]);

  it('US-A11Y-05: people named in the story come first, in any case, each once', async () => {
    await open({}, 'Priya and my grandma sang.');
    expect(screen.getByRole('header', { name: 'In your story' })).toBeOnTheScreen();
    expect(rows()).toEqual(['Grandma', 'Priya', 'Dad']);
    // What a connection can do is said here too.
    expect(screen.getByRole('button', { name: /^Priya\. You're connected\./ })).toBeOnTheScreen();
    expect(screen.queryByText('People you’re connected with')).toBeNull();
    expect(screen.getByTestId('picker-name').props.autoFocus).toBe(false);
  });

  it('US-GHOST-05: typing filters, and offers to add only a name nobody has', async () => {
    const { onCreatePerson } = await open();
    await fireEvent.changeText(screen.getByTestId('picker-name'), 'rivera');
    expect(rows()).toEqual(['Dad', 'Grandma']);
    await fireEvent.changeText(screen.getByTestId('picker-name'), 'DAD');
    expect(screen.queryByTestId('picker-add')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('picker-name'), 'Aunt Lou');
    expect(screen.getByText('Add “Aunt Lou” as a new person')).toBeOnTheScreen();
    await tap('picker-add');
    expect(onCreatePerson).toHaveBeenCalledWith('Aunt Lou');
    expect(chips()).toEqual(['Dad', 'Grandma', '*Aunt Lou']);
  });

  it('US-GHOST-05: finds a name however its apostrophe was typed', async () => {
    await open({ profiles: [ME, profile({ id: 'tim', name: "Tim O'Brien" })] });
    await fireEvent.changeText(screen.getByTestId('picker-name'), 'Tim O’Brien');
    expect(rows()).toEqual(["Tim O'Brien"]);
    expect(screen.queryByTestId('picker-add')).toBeNull();
  });

  it('US-GHOST-05: a failed add says so in the sheet, which stays open', async () => {
    await open({ onCreatePerson: jest.fn(async () => Promise.reject(new ApiError('network', 'x'))) });
    await fireEvent.changeText(screen.getByTestId('picker-name'), 'Aunt Lou');
    await tap('picker-add');
    expect(screen.getByTestId('picker-error')).toHaveTextContent("Couldn't add them. Check your connection and try again.");
  });

  it('US-GHOST-05: cancelling while someone is being added chooses nobody', async () => {
    let answer: (id: string) => void = () => {};
    await open({ onCreatePerson: jest.fn(() => new Promise<string>((resolve) => (answer = resolve))) });
    await fireEvent.changeText(screen.getByTestId('picker-name'), 'Aunt Lou');
    await act(async () => void fireEvent.press(screen.getByTestId('picker-add')));
    await tap('picker-cancel');
    await act(async () => answer('lou'));
    expect(chips()).toEqual(['Dad', 'Grandma']);
  });

  // NEW-5
  describe('someone already in a story the writer can read', () => {
    beforeEach(() => {
      mockKnown.current = [{ names: ['Dad', 'Walter Marsh'], storyId: 's9', toldBy: 'Alex' }];
    });

    it('US-PEOPLE-02: says so before making a second Dad, and promises nothing about who will see it', async () => {
      const onAddMemoryTo = jest.fn();
      const { onCreatePerson } = await open({ profiles: [ME], onAddMemoryTo }, 'My dad sang.');
      expect(screen.getByText('In a story told by Alex')).toBeOnTheScreen();
      await tap('picker-elsewhere');
      expect(screen.getByTestId('picker-explain')).toHaveTextContent(
        /^Dad is already in a story you can read\. To add to it, add your memory\. Or make your own page for Dad\. For now, only you will see that page\./,
      );
      expect(onCreatePerson).not.toHaveBeenCalled();
      await tap('picker-own-page');
      expect(onCreatePerson).toHaveBeenCalledWith('Dad');
      expect(chips()).toEqual(['*Dad']);
    });

    it('US-PEOPLE-02: "Add your memory" closes the sheet first, then opens that story', async () => {
      const onAddMemoryTo = jest.fn();
      await open({ profiles: [ME], onAddMemoryTo });
      await fireEvent.changeText(screen.getByTestId('picker-name'), 'dad');
      expect(screen.queryByTestId('picker-add')).toBeNull();
      await tap('picker-elsewhere');
      const closed = screen.getByTestId('person-picker').props.onDismiss;
      await tap('picker-memory');
      expect(onAddMemoryTo).not.toHaveBeenCalled();
      await act(async () => closed());
      expect(onAddMemoryTo).toHaveBeenCalledWith('s9');
    });

    it('US-PEOPLE-02: says nothing when the writer has a Dad of their own', async () => {
      await open({}, 'My dad sang.');
      expect(screen.queryByTestId('picker-elsewhere')).toBeNull();
    });

    it('US-PEOPLE-02: the keyboard bar leaves it to the sheet too', async () => {
      await setup({ profiles: [ME] });
      await type('With @Dad');
      expect(screen.queryByTestId('mention-add')).toBeNull();
      expect(screen.getByTestId('mention-more')).toBeOnTheScreen();
    });
  });
});

describe('StoryComposer: Save', () => {
  const ready = { initial: { ...empty, plain: 'Dad sang.', about: [{ profileId: 'dad', display: 'Dad', names: ['Dad', 'Walter Rivera'] }] } };

  it('US-COMPOSE-05: is always on screen, outside what scrolls, with who can see it', async () => {
    await setup();
    const footer = within(screen.getByTestId('composer-footer'));
    expect(footer.getByTestId('submit-story')).toBeOnTheScreen();
    expect(footer.getByTestId('composer-audience')).toHaveTextContent(audienceSentence([]));
    expect(within(screen.getByTestId('screen-scroll')).queryByTestId('submit-story')).toBeNull();
  });

  it('US-AUD-07: uses the audience the screen knows when editing', async () => {
    await setup({ audience: 'Shown to the people in it.' });
    expect(screen.getByTestId('composer-audience')).toHaveTextContent('Shown to the people in it.');
  });

  it('US-COMPOSE-05: Done and Save ride on the keyboard for all four fields', async () => {
    const { onSubmit } = await setup({ ...ready, initial: { ...ready.initial, occurred: { from: { year: 2003, month: 7, day: 12 } } } });
    await tap('occurred-change');
    for (const field of ['story-body', 'story-title', 'occurred-year', 'occurred-day']) {
      expect(screen.queryByTestId('composer-keyboard-bar')).toBeNull();
      expect(screen.getByTestId('submit-story')).toBeOnTheScreen();
      await raiseKeyboard(field);
      expect(screen.getByTestId('composer-keyboard-done')).toBeOnTheScreen();
      // One Save at a time: the one at the bottom is under the keyboard.
      expect(screen.queryByTestId('submit-story')).toBeNull();
      if (field !== 'occurred-day') await lowerKeyboard();
    }
    const bar = screen.getByTestId('composer-keyboard-bar');
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
    await fireEvent.press(within(bar).getByTestId('composer-keyboard-done'));
    expect(dismiss).toHaveBeenCalled();
    dismiss.mockRestore();
    await fireEvent.press(within(bar).getByTestId('submit-story-keyboard'));
    await saved(onSubmit);
  });

  it('US-COMPOSE-05: the bar sits on the keyboard, and only for a field of its own screen', async () => {
    await setup(ready);
    // A sheet over this one has the keyboard.
    await raiseKeyboard();
    await lowerKeyboard();
    await keyboardElsewhere();
    expect(screen.queryByTestId('composer-keyboard-bar')).toBeNull();
    await raiseKeyboard();
    expect(StyleSheet.flatten(screen.getByTestId('composer-keyboard-bar').parent?.props.style)).toMatchObject({ paddingBottom: 336 });
  });

  it('US-COMPOSE-05: the bar comes back with a keyboard that went and came for the same field', async () => {
    await setup(ready);
    await raiseKeyboard();
    await lowerKeyboard();
    expect(screen.queryByTestId('composer-keyboard-bar')).toBeNull();
    await showKeyboard();
    expect(screen.getByTestId('composer-keyboard-bar')).toBeOnTheScreen();
  });

  it('US-COMPOSE-05: the bar is there from the start when the keyboard is up already', async () => {
    const up = jest.spyOn(Keyboard, 'metrics').mockReturnValue({ screenX: 0, screenY: Dimensions.get('window').height - 336, width: 390, height: 336 });
    await setup(ready);
    await fireEvent(screen.getByTestId('screen-scroll'), 'focus');
    expect(screen.getByTestId('composer-keyboard-bar')).toBeOnTheScreen();
    up.mockRestore();
  });

  it("US-COMPOSE-05: a field in the sheet over it doesn't move the page behind", async () => {
    await setup(ready);
    await raiseKeyboard();
    await tap('about-more');
    await lowerKeyboard();
    const bubbles = { stopPropagation: jest.fn() };
    await fireEvent(screen.getByTestId('picker-name'), 'focus', bubbles);
    expect(bubbles.stopPropagation).toHaveBeenCalled();
  });

  it('US-A11Y-01: the page scrolls, never the words in the field, and a swipe on them is not a tap', async () => {
    await setup(ready);
    expect(input().props).toMatchObject({ scrollEnabled: false, rejectResponderTermination: false });
  });

  it('US-A11Y-01: at large text a failed save leaves room for the words, and so do the names on the keyboard', async () => {
    fontScale(3.1);
    await setup({ ...ready, kept: true, onSubmit: jest.fn(async () => Promise.reject(new ApiError('network', 'x'))) });
    await save();
    expect(screen.getByTestId('composer-problem').props.maxFontSizeMultiplier).toBe(1.5);
    await type('Dad sang. @D');
    for (const name of ['Dad · Walter Rivera', 'Someone else']) expect(row().getByText(name).props.maxFontSizeMultiplier).toBe(1.5);
  });

  describe('US-COMPOSE-06: opened about someone while a sheet still closes', () => {
    /** Every field here shares these. As on the phone: a field is taken as focused once asked, and isn't asked again until blurred. */
    async function phone() {
      const any = createRef<ComponentRef<typeof TextInput>>();
      await render(<TextInput ref={any} />);
      const { focus, blur } = any.current as unknown as Record<'focus' | 'blur', jest.Mock>;
      await screen.unmount();
      let now: unknown = null;
      const asked = jest.fn();
      jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockImplementation(() => now as never);
      focus.mockImplementation(function (this: unknown) {
        if (now === this) return;
        now = this;
        asked(this);
      });
      blur.mockImplementation(function (this: unknown) {
        if (now === this) now = null;
      });
      return { asked, focused: () => now, tapElsewhere: () => void (now = {}) };
    }
    const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
    beforeEach(() => void jest.useFakeTimers());
    afterEach(() => {
      jest.restoreAllMocks();
      jest.useRealTimers();
    });

    it('US-COMPOSE-06: Story is asked for the keyboard again until it has it', async () => {
      const { asked } = await phone();
      await setup({ focusBody: true });
      await wait(1000);
      expect(asked.mock.calls.length).toBeGreaterThan(2);
      const tries = asked.mock.calls.length;
      await fireEvent(input(), 'focus');
      // It has it: no more asking, so Done keeps the keyboard down.
      await wait(3000);
      expect(asked).toHaveBeenCalledTimes(tries);
    });

    it('US-COMPOSE-06: asks again when the closing sheet takes the keyboard back at once', async () => {
      const { asked } = await phone();
      await setup({ focusBody: true });
      // Seen on the simulator: Story gets it as it opens, and loses it a moment later.
      await wait(150);
      await fireEvent(input(), 'focus');
      await fireEvent(input(), 'blur');
      await wait(150);
      expect(asked).toHaveBeenCalledTimes(1);
    });

    it('US-COMPOSE-06: gives up in the end, without believing it has the keyboard', async () => {
      const { asked, focused } = await phone();
      await setup({ focusBody: true });
      await wait(10_000);
      expect(asked).toHaveBeenCalledTimes(6);
      expect(focused()).toBeNull();
    });

    it('US-COMPOSE-06: never takes it from another field, or from the sheet', async () => {
      const { asked, tapElsewhere } = await phone();
      await setup({ focusBody: true });
      tapElsewhere();
      await wait(3000);
      expect(asked).not.toHaveBeenCalled();
      await screen.unmount();
      await phone();
      await setup({ focusBody: true });
      await tap('about-more');
      await wait(3000);
      expect(asked).not.toHaveBeenCalled();
    });
  });

  it('US-OFFLINE-06: two presses at once save once, and nothing can be typed meanwhile', async () => {
    let done: () => void = () => {};
    const onSubmit = jest.fn(() => new Promise<void>((resolve) => (done = resolve)));
    await setup({ ...ready, onSubmit });
    await act(async () => {
      void fireEvent.press(screen.getByTestId(saveButton()));
      void fireEvent.press(screen.getByTestId(saveButton()));
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(input().props.editable).toBe(false);
    expect(screen.getByTestId('story-title').props.editable).toBe(false);
    expect(screen.getByTestId('submit-story')).toHaveTextContent('Saving…');
    await act(async () => done());
    expect(input().props.editable).toBe(true);
  });

  it.each([
    ['network', true, "Couldn't save yet. Everything you wrote is kept on this phone. Check your connection, then tap Save story again."],
    ['network', false, "Couldn't save yet. Stay on this screen so you don't lose it. Check your connection, then tap Save story again."],
    ['unknown', true, "Something went wrong and it isn't saved yet. Everything you wrote is kept on this phone. Try again in a moment."],
    ['forbidden', true, 'Not allowed. What you wrote is kept on this phone.'],
    ['invalid', false, "Not allowed. Stay on this screen so you don't lose it."],
  ] as const)('US-OFFLINE-01: after a %s failure (kept: %s) the words stay and it says what to do', async (kind, kept, line) => {
    await setup({ ...ready, kept, onSubmit: jest.fn(async () => Promise.reject(new ApiError(kind, 'Not allowed.'))) });
    await save();
    expect(screen.getByTestId('composer-problem')).toHaveTextContent(line);
    expect(story()).toBe('Dad sang.');
    await type('Dad sang. And');
    expect(screen.queryByTestId('composer-problem')).toBeNull();
  });

  it('US-A11Y-02: VoiceOver on iPhone is told, each time', async () => {
    const say = AccessibilityInfo.announceForAccessibilityWithOptions as jest.Mock;
    say.mockClear();
    await setup({ ...ready, kept: true, onSubmit: jest.fn(async () => Promise.reject(new ApiError('network', 'x'))) });
    await save();
    await save();
    expect(say.mock.calls.map(([line]) => line)).toEqual([expect.stringMatching(/^Couldn't save yet\./), expect.stringMatching(/^Couldn't save yet\./)]);
  });

  it('US-SELF-07: says nothing when the account is closing: the app moves on by itself', async () => {
    await setup({ ...ready, onSubmit: jest.fn(async () => Promise.reject(new ApiError('closing', 'x'))) });
    await save();
    expect(screen.queryByTestId('composer-problem')).toBeNull();
  });

  // REL-10
  it('US-DATE-05: a half-typed year holds Save instead of being lost', async () => {
    const { onSubmit } = await setup(ready);
    await tap('occurred-change');
    await fireEvent.changeText(screen.getByTestId('occurred-year'), '19');
    await save();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByTestId('composer-problem')).toHaveTextContent('Type all four digits of the year, or remove the date.');
    await fireEvent.changeText(screen.getByTestId('occurred-year'), '1985');
    await save();
    expect((await saved(onSubmit)).occurred).toEqual({ from: { year: 1985 } });
    await tap('occurred-remove');
    await save();
    expect((await saved(onSubmit, 2)).occurred).toBeNull();
  });

  it('US-COMPOSE-04: a story that is too long is said once, without asking the server', async () => {
    const { onSubmit } = await setup(ready);
    expect(screen.getByTestId('story-title').props.maxLength).toBe(120);
    await type(`Dad ${'a'.repeat(20_000)}`);
    await save();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getAllByText('That story is too long.')).toHaveLength(1);
  });

  it('US-DATE-01: nothing about a date until one is added', async () => {
    const { onSubmit } = await setup(ready);
    expect(screen.queryByText(/^When:/)).toBeNull();
    expect(screen.queryByTestId('occurred-year')).toBeNull();
    expect(screen.getByTestId('occurred-change')).toHaveTextContent('Add when it happened (optional)');
    await save();
    expect((await saved(onSubmit)).occurred).toBeNull();
  });
});

describe('StoryComposer: the page', () => {
  it('US-COMPOSE-01: who it is about, then the story, then the title and the rest', async () => {
    await setup();
    const json = JSON.stringify(screen.toJSON());
    const at = ['Who is it about?', '"story-body"', '"story-title"', '"composer-teller"', '"occurred-change"', '"composer-audience"', '"submit-story"'].map((x) => json.indexOf(x));
    expect(at.every((x) => x > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it('US-PROMPT-02: shows a starter question without putting it in the story', async () => {
    const { update } = await setup({ prompt: 'What did Dad teach you?' });
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent('What did Dad teach you?');
    expect(story()).toBe('');
    await update({ prompt: undefined });
    expect(screen.queryByTestId('composer-prompt')).toBeNull();
  });

  it('US-OFFLINE-02: says what is kept, only while it is true, and nothing for an empty page', async () => {
    const { update } = await setup({ kept: true });
    expect(screen.queryByTestId('draft-kept')).toBeNull();
    await type('He');
    expect(screen.getByTestId('draft-kept')).toHaveTextContent('Kept on this phone until you save it.');
    await update({ kept: false, keepFailed: true });
    expect(screen.queryByTestId('draft-kept')).toBeNull();
    expect(screen.getByText("This phone couldn't keep a copy. Save your story before you leave.")).toBeOnTheScreen();
  });

  it('US-COMPOSE-06: the cursor is in the story only when it opened about someone', async () => {
    await setup({ focusBody: true });
    expect(input().props.autoFocus).toBe(true);
    await screen.unmount();
    await setup();
    expect(input().props.autoFocus).toBe(false);
  });

  it('US-A11Y-01: at the largest text nothing is focused, and who can see it scrolls, so Save has room', async () => {
    fontScale(3);
    await setup({ focusBody: true });
    expect(input().props.autoFocus).toBe(false);
    expect(within(screen.getByTestId('composer-footer')).queryByTestId('composer-audience')).toBeNull();
    expect(within(screen.getByTestId('screen-scroll')).getByTestId('composer-audience')).toBeOnTheScreen();
  });

  it('US-A11Y-05: keeps dictated text exactly, and never moves the cursor while it is typed', async () => {
    await setup();
    await type('  so   dad  said ');
    expect(story()).toBe('  so   dad  said ');
    expect(input().props.selection).toBeUndefined();
  });

  it('US-OFFLINE-02: reports everything in it, with whoever is chosen', async () => {
    const seen: { current?: ComposerContent } = {};
    function Host() {
      const [, again] = useState(0);
      return (
        <StoryComposer
          initial={empty}
          profiles={[ME, DAD]}
          submitLabel="Save story"
          onCreatePerson={async () => 'x'}
          onSubmit={async () => {}}
          onContentChange={(c) => {
            seen.current = c;
            again((n) => n + 1);
          }}
        />
      );
    }
    await render(<Host />);
    await fireEvent.press(chip('Dad'));
    await type('He sang.');
    expect(seen.current).toMatchObject({ plain: 'He sang.', tellerProfileId: 'me', about: [{ profileId: 'dad', display: 'Dad' }] });
  });
});
