import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { AccessibilityInfo, Keyboard, StyleSheet, type ViewProps } from 'react-native';

import { ApiError, type ProfileSummary, type StoryDraft } from '@/api/contract';
import type { Picked } from '@/photos/pick';
import type { LocalPhoto } from '@/photos/prepare';
import type { PhotoImage } from '@/photos/usePhotoUrl';
import { StoryComposer } from '@/ui/StoryComposer';

import { lowerKeyboard, raiseKeyboard } from './keyboard';

const mockWindow = jest.fn();
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => mockWindow() }));
const fontScale = (scale: number) => mockWindow.mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: scale });
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/api/hooks', () => ({ usePeopleInMyStories: () => ({ data: [] }) }));
jest.mock('@/auth/SessionProvider', () => ({}));
jest.mock('expo-image', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Image: (p: ViewProps) => <View testID="picture" {...p} /> };
});
const mockUrl = jest.fn();
jest.mock('@/photos/usePhotoUrl', () => ({ usePhotoUrl: (...a: unknown[]) => mockUrl(...a) }));
const picture = (over: Partial<PhotoImage> = {}): PhotoImage => ({
  source: { uri: 'https://photos.test/lake', headers: {}, cacheKey: 'lake/card' },
  state: 'shown', attempt: 0, onLoad: jest.fn(), onError: jest.fn(), retry: jest.fn(), ...over,
});

const ME: ProfileSummary = { id: 'me', name: 'Alex Rivera', bio: '', label: null, role: 'owner', isGhost: false, isSelf: true, storyCount: 0 };
const DAD: ProfileSummary = { ...ME, id: 'dad', name: 'Walter Rivera', label: 'Dad', isGhost: true, isSelf: false };
const local = (name: string): LocalPhoto => ({
  width: 1600, height: 1200, card: new ArrayBuffer(1), full: new ArrayBuffer(2), previewUri: `file:///${name}.jpg`,
});
const LAKE = { id: 'lake', caption: 'At the lake', width: 1600, height: 1200 };
const PORCH = { id: 'porch', caption: '', width: 1200, height: 1600 };

type Props = ComponentProps<typeof StoryComposer>;
const words = { tellerProfileId: 'me', title: '', plain: 'He sang.', mentions: [], occurred: null, about: [{ profileId: 'dad', display: 'Dad' }] };

async function setup(extra: Partial<Props> = {}, chosen: string[] = ['a']) {
  const onSubmit = jest.fn(async (_draft: StoryDraft) => {});
  const pickPhotos = jest.fn(async (_places: number): Promise<Picked> => ({ photos: chosen.map(local), failed: 0 }));
  let n = 0;
  const uploadPhoto = jest.fn(async (_photo: LocalPhoto) => `up-${++n}`);
  const onContentChange = jest.fn();
  await render(
    <StoryComposer
      initial={words}
      profiles={[ME, DAD]}
      submitLabel="Save story"
      onCreatePerson={async () => 'x'}
      onSubmit={onSubmit}
      pickPhotos={pickPhotos}
      uploadPhoto={uploadPhoto}
      onContentChange={onContentChange}
      {...extra}
    />,
  );
  return { onSubmit, pickPhotos, uploadPhoto, changed: () => onContentChange.mock.calls.at(-1)?.[1] as boolean };
}
const tap = (id: string) => fireEvent.press(screen.getByTestId(id));
const save = () => tap('submit-story');
const caption = (n: number, text: string) => fireEvent.changeText(screen.getByTestId(`photo-caption-${n}`), text);
const problem = () => screen.getByTestId('composer-problem');
const sent = (fn: jest.Mock) => (fn.mock.calls.at(-1)?.[0] as StoryDraft).photos;

beforeEach(() => {
  fontScale(1);
  mockUrl.mockReset().mockReturnValue(picture());
});

describe('US-MEDIA-01: photos on a story being written', () => {
  it('US-MEDIA-01: a screen that cannot take photos shows nothing and says nothing about them', async () => {
    const { onSubmit } = await setup({ pickPhotos: undefined, uploadPhoto: undefined, initial: { ...words, photos: [LAKE] } });
    expect(screen.queryByTestId('add-photos')).toBeNull();
    expect(screen.queryByTestId('composer-photos')).toBeNull();
    await save();
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('photos');
  });

  it('US-MEDIA-01: one quiet button between the story and the title until there is one', async () => {
    const { onSubmit } = await setup();
    const json = JSON.stringify(screen.toJSON());
    const at = ['"story-body"', '"add-photos"', '"story-title"'].map((x) => json.indexOf(x));
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(screen.getByTestId('add-photos')).toHaveTextContent('Add photos');
    expect(screen.queryByTestId('composer-photos')).toBeNull();
    expect(screen.queryByTestId('photos-note')).toBeNull();
    await save();
    // Never []: a try before a restart may have saved some.
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('photos');
  });

  it('US-MEDIA-01: chosen photos keep their order and their words, and go with the story', async () => {
    const { onSubmit, pickPhotos, uploadPhoto, changed } = await setup({}, ['a', 'b']);
    expect(changed()).toBe(false);
    await tap('add-photos');
    expect(pickPhotos).toHaveBeenCalledWith(4);
    expect(changed()).toBe(true);
    // Nothing leaves the phone until Save.
    expect(uploadPhoto).not.toHaveBeenCalled();
    expect(screen.getByRole('header', { name: 'Photos' })).toBeOnTheScreen();
    expect(screen.getByTestId('photo-caption-1')).toHaveProp('accessibilityLabel', "Photo 1: who's in it, and where? (optional)");
    expect(screen.getByTestId('photo-caption-2')).toHaveProp('accessibilityLabel', "Photo 2: who's in it, and where? (optional)");
    expect(screen.getByTestId('photos-note')).toHaveTextContent(
      'Whoever can see the story can see its photos. Where and when they were taken is removed first.',
    );
    expect(screen.getByTestId('add-photos')).toHaveTextContent('Add more photos');
    await caption(2, ' Grandma and Ray ');
    await save();
    expect(uploadPhoto.mock.calls.map(([p]) => p.previewUri)).toEqual(['file:///a.jpg', 'file:///b.jpg']);
    expect(sent(onSubmit)).toEqual([{ id: 'up-1', caption: '' }, { id: 'up-2', caption: 'Grandma and Ray' }]);
  });

  it('US-MEDIA-01: the words about a photo wrap, end with Return, and keep Save above the keyboard', async () => {
    await setup();
    await tap('add-photos');
    const field = screen.getByTestId('photo-caption-1');
    expect(field.props).toMatchObject({
      accessibilityLabel: "Who's in it, and where? (optional)",
      placeholder: 'Grandma and Ray on the porch',
      maxLength: 200,
      multiline: true,
      submitBehavior: 'blurAndSubmit',
    });
    expect(StyleSheet.flatten(field.props.style).minHeight).toBe(52);
    await raiseKeyboard('photo-caption-1');
    expect(screen.getByTestId('submit-story-keyboard')).toBeOnTheScreen();
  });

  it('US-MEDIA-01: four is the most, and removing one makes room', async () => {
    const { pickPhotos } = await setup({}, ['a', 'b', 'c', 'd']);
    await tap('add-photos');
    expect(screen.queryByTestId('add-photos')).toBeNull();
    expect(screen.getByText("That's 4 photos, the most a story can hold.")).toBeOnTheScreen();
    await caption(3, 'The third');
    await fireEvent.press(screen.getByRole('button', { name: 'Remove photo 2' }));
    expect(screen.getByTestId('photo-caption-2').props.value).toBe('The third');
    await tap('add-photos');
    expect(pickPhotos).toHaveBeenLastCalledWith(1);
  });

  // P 9.1: a try before the app was closed may have saved a photo, and [] would take it off.
  it('US-OFFLINE-06: chosen and removed again before any save says nothing about photos', async () => {
    const { onSubmit, uploadPhoto, changed } = await setup({ restored: "Here's the story you started." });
    await tap('add-photos');
    await tap('photo-remove-1');
    expect(changed()).toBe(false);
    await save();
    expect(uploadPhoto).not.toHaveBeenCalled();
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('photos');
  });

  it('US-OFFLINE-06: removed after a try that may have saved it, it is said as none', async () => {
    const onSubmit = jest.fn().mockRejectedValueOnce(new ApiError('network', 'x')).mockResolvedValue(undefined);
    await setup({ onSubmit });
    await tap('add-photos');
    await save();
    await tap('photo-remove-1');
    await save();
    expect(sent(onSubmit)).toEqual([]);
  });

  it('US-OFFLINE-06: removed after only its upload worked, nothing is said about photos', async () => {
    const uploadPhoto = jest.fn().mockResolvedValueOnce('one').mockRejectedValueOnce(new ApiError('network', 'x'));
    const { onSubmit } = await setup({ uploadPhoto }, ['a', 'b']);
    await tap('add-photos');
    await save();
    await tap('photo-remove-2');
    await tap('photo-remove-1');
    await save();
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('photos');
  });

  it('US-MEDIA-01: while they are being made ready Save waits, so none is left out', async () => {
    let ready: (p: Picked) => void = () => {};
    const { onSubmit } = await setup({ pickPhotos: () => new Promise((resolve) => (ready = resolve)) });
    await act(async () => void fireEvent.press(screen.getByTestId('add-photos')));
    expect(screen.getByTestId('add-photos')).toHaveTextContent('Getting your photos…');
    expect(screen.getByTestId('add-photos')).toBeDisabled();
    expect(screen.getByTestId('submit-story')).toBeDisabled();
    await act(async () => ready({ photos: [local('a')], failed: 0 }));
    await save();
    expect(sent(onSubmit)).toHaveLength(1);
  });

  it('US-MEDIA-01: on their way, they count as photos to lose, and both Save buttons say why they wait', async () => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
    let ready: (p: Picked) => void = () => {};
    const { changed } = await setup({
      pickPhotos: () => new Promise((resolve) => (ready = resolve)),
      initial: { ...words, plain: '' },
      children: <Text>Not finished yet</Text>,
    });
    await act(async () => void fireEvent.press(screen.getByTestId('add-photos')));
    expect(changed()).toBe(true);
    expect(screen.queryByText('Not finished yet')).toBeNull();
    expect(screen.getByTestId('submit-story')).toHaveTextContent('Getting your photos…');
    await raiseKeyboard();
    expect(screen.getByTestId('submit-story-keyboard')).toHaveTextContent('Getting your photos…');
    await lowerKeyboard();
    // Cancelled: as it was.
    await act(async () => ready({ photos: [], failed: 0 }));
    expect(changed()).toBe(false);
    expect(screen.getByText('Not finished yet')).toBeOnTheScreen();
    expect(screen.getByTestId('submit-story')).toHaveTextContent('Save story');
  });

  it('US-MEDIA-01: a picker that never answers can be given up on, and what it says later is ignored', async () => {
    const answers: { resolve: (p: Picked) => void; reject: (e: Error) => void }[] = [];
    const { onSubmit, changed } = await setup({ pickPhotos: () => new Promise((resolve, reject) => answers.push({ resolve, reject })) });
    const add = () => act(async () => void fireEvent.press(screen.getByTestId('add-photos')));
    expect(screen.queryByTestId('photos-stop')).toBeNull();
    await add();
    await fireEvent.press(screen.getByRole('button', { name: 'Stop waiting' }));
    expect(changed()).toBe(false);
    expect(screen.queryByTestId('photos-stop')).toBeNull();
    expect(screen.getByTestId('submit-story')).toBeEnabled();
    // Another go; the first one's late answers don't end it or add to it.
    await add();
    await act(async () => answers[0].resolve({ photos: [local('late')], failed: 1 }));
    expect(screen.getByTestId('photos-stop')).toBeOnTheScreen();
    expect(screen.queryByTestId('photo-caption-1')).toBeNull();
    expect(screen.queryByTestId('photos-problem')).toBeNull();
    await tap('photos-stop');
    await act(async () => answers[1].reject(new Error('Too late.')));
    expect(screen.queryByText('Too late.')).toBeNull();
    await save();
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('photos');
  });

  it('US-MEDIA-01: Add photos and Save pressed together: Save waits', async () => {
    let ready: (p: Picked) => void = () => {};
    const { onSubmit } = await setup({ pickPhotos: () => new Promise((resolve) => (ready = resolve)) });
    const [add, submit] = [screen.getByTestId('add-photos'), screen.getByTestId('submit-story')];
    await act(async () => {
      void fireEvent.press(add);
      void fireEvent.press(submit);
    });
    await act(async () => ready({ photos: [local('a')], failed: 0 }));
    expect(onSubmit).not.toHaveBeenCalled();
    await save();
    expect(sent(onSubmit)).toHaveLength(1);
  });

  it('US-MEDIA-01: VoiceOver hears that photos were added, unless the page is gone', async () => {
    const say = AccessibilityInfo.announceForAccessibilityWithOptions as jest.Mock;
    let ready: (p: Picked) => void = () => {};
    await setup({}, ['a', 'b']);
    await tap('add-photos');
    expect(say).toHaveBeenCalledWith('2 photos added.', { queue: true });
    await screen.unmount();
    say.mockClear();
    await setup({ pickPhotos: () => new Promise((resolve) => (ready = resolve)) });
    await act(async () => void fireEvent.press(screen.getByTestId('add-photos')));
    await screen.unmount();
    await act(async () => ready({ photos: [local('a')], failed: 0 }));
    expect(say).not.toHaveBeenCalled();
  });

  it.each([
    [1, "One photo couldn't be used. Try another one."],
    [2, "Some photos couldn't be used. Try other ones."],
  ])('US-MEDIA-01: %i that cannot be used are said, and the good ones stay', async (failed, line) => {
    await setup({ pickPhotos: async () => ({ photos: [local('a')], failed }) });
    await tap('add-photos');
    expect(screen.getByText(line)).toBeOnTheScreen();
    expect(screen.getByTestId('photo-caption-1')).toBeOnTheScreen();
    await tap('photo-remove-1');
    expect(screen.queryByText(line)).toBeNull();
  });

  it('US-MEDIA-01: when the picker cannot open them it says what to do; cancelling says nothing', async () => {
    const say = AccessibilityInfo.announceForAccessibilityWithOptions as jest.Mock;
    const line = "Those photos couldn't be opened. Check your connection and try again, or choose them one at a time.";
    const pickPhotos = jest.fn().mockRejectedValueOnce(new Error(line)).mockResolvedValue({ photos: [], failed: 0 });
    const { changed } = await setup({ pickPhotos });
    await tap('add-photos');
    expect(screen.getByText(line)).toBeOnTheScreen();
    expect(say).toHaveBeenCalledWith(line, { queue: true });
    await tap('add-photos');
    expect(screen.queryByText(line)).toBeNull();
    expect(changed()).toBe(false);
  });

  it('US-MEDIA-01: at large text the picture is above its words, whole', async () => {
    const box = () => StyleSheet.flatten(screen.getByTestId('composer-photo-1').props.style);
    await setup();
    await tap('add-photos');
    expect(box()).toMatchObject({ width: 96, height: 96 });
    await screen.unmount();
    fontScale(3);
    await setup();
    await tap('add-photos');
    expect(box()).toMatchObject({ width: '100%', aspectRatio: 1600 / 1200 });
  });
});

describe('US-MEDIA-01: saving with photos', () => {
  it('US-MEDIA-01: says how far it is on both buttons, and nothing can be changed meanwhile', async () => {
    const answers: ((id: string) => void)[] = [];
    let done: () => void = () => {};
    const onSaving = jest.fn();
    await setup(
      {
        uploadPhoto: () => new Promise<string>((resolve) => answers.push(resolve)),
        onSubmit: () => new Promise<void>((resolve) => (done = resolve)),
        onSaving,
      },
      ['a', 'b'],
    );
    await tap('add-photos');
    await act(async () => void fireEvent.press(screen.getByTestId('submit-story')));
    // The screen is told from the first photo on, so it can't be closed halfway.
    expect(onSaving.mock.calls).toEqual([[true]]);
    expect(screen.getByTestId('submit-story')).toHaveTextContent('Saving photo 1 of 2…');
    await raiseKeyboard();
    expect(within(screen.getByTestId('composer-keyboard-bar')).getByTestId('submit-story-keyboard')).toHaveTextContent('Saving photo 1 of 2…');
    await lowerKeyboard();
    expect(screen.getByTestId('add-photos')).toBeDisabled();
    expect(screen.getByTestId('photo-remove-1')).toBeDisabled();
    expect(screen.getByTestId('photo-caption-1').props.editable).toBe(false);
    await act(async () => answers[0]('x'));
    expect(screen.getByTestId('submit-story')).toHaveTextContent('Saving photo 2 of 2…');
    await act(async () => answers[1]('y'));
    expect(screen.getByTestId('submit-story')).toHaveTextContent('Saving…');
    await act(async () => done());
    expect(onSaving.mock.calls).toEqual([[true], [false]]);
  });

  it('US-MEDIA-01: VoiceOver hears which photo is being saved', async () => {
    const say = AccessibilityInfo.announceForAccessibilityWithOptions as jest.Mock;
    const answers: ((id: string) => void)[] = [];
    await setup({ uploadPhoto: () => new Promise((resolve) => answers.push(resolve)) }, ['a', 'b']);
    await tap('add-photos');
    say.mockClear();
    await act(async () => void fireEvent.press(screen.getByTestId('submit-story')));
    await act(async () => answers[0]('x'));
    expect(say.mock.calls.map(([line]) => line)).toEqual(['Saving photo 1 of 2…', 'Saving photo 2 of 2…']);
  });

  it('US-DATE-05: the date cannot be changed while a photo uploads: the keyboard closes, and anything typed is undone', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    let done: (id: string) => void = () => {};
    const { onSubmit } = await setup({
      uploadPhoto: () => new Promise((resolve) => (done = resolve)),
      initial: { ...words, occurred: { from: { year: 1950 } } },
    });
    await tap('add-photos');
    await tap('occurred-change');
    dismiss.mockClear();
    await raiseKeyboard('occurred-year');
    await act(async () => void fireEvent.press(screen.getByTestId('submit-story-keyboard')));
    expect(dismiss).toHaveBeenCalled();
    // A key already on its way to the field.
    await act(async () => screen.getByTestId('occurred-year').props.onChangeText('1962'));
    expect(screen.queryByDisplayValue('1962')).toBeNull();
    await act(async () => done('x'));
    expect(onSubmit.mock.calls[0][0].occurred).toEqual({ from: { year: 1950 } });
    dismiss.mockRestore();
  });

  it('US-MEDIA-01: the long label gives way on the keyboard bar instead of running off it', async () => {
    await setup();
    await raiseKeyboard();
    expect(StyleSheet.flatten(screen.getByTestId('submit-story-keyboard').parent?.props.style)).toMatchObject({ flexShrink: 1 });
  });

  it.each([
    ['network', "Couldn't save yet. ", ' Check your connection, then tap Save story again.'],
    ['unknown', "Something went wrong and it isn't saved yet. ", ' Try again in a moment.'],
    ['invalid', 'No. ', ''],
  ] as const)('US-OFFLINE-02: after a %s failure it says the photos and their words are not kept, only while there are some', async (kind, before, after) => {
    await setup({ kept: true, onSubmit: async () => Promise.reject(new ApiError(kind, 'No.')) });
    await tap('add-photos');
    await caption(1, 'The lake');
    await save();
    expect(problem()).toHaveTextContent(
      `${before}Your story is kept on this phone. Photos and their words aren't, so stay on this screen.${after}`,
    );
    await tap('photo-remove-1');
    expect(problem()).toHaveTextContent(/(Everything|What) you wrote is kept on this phone\./);
  });

  it('US-MEDIA-01: one photo has no number', async () => {
    await setup({ uploadPhoto: () => new Promise<string>(() => {}) });
    await tap('add-photos');
    await act(async () => void fireEvent.press(screen.getByTestId('submit-story')));
    expect(screen.getByTestId('submit-story')).toHaveTextContent('Saving your photo…');
  });

  it.each([
    ['network', "Your photos didn't upload, so the story isn't saved yet. Check your connection, then tap Save story again."],
    ['unknown', "A photo didn't upload, so the story isn't saved yet. Tap Save story to try again."],
    ['invalid', "That's a lot of photos at once. Wait an hour, then add more."],
  ] as const)('US-MEDIA-01: after a %s failure all of it stays, and the next try sends only what is missing', async (kind, line) => {
    const failure = new ApiError(kind, kind === 'invalid' ? line : 'x');
    const uploadPhoto = jest.fn().mockResolvedValueOnce('one').mockRejectedValueOnce(failure).mockResolvedValue('two');
    const onFailed = jest.fn();
    const { onSubmit } = await setup({ uploadPhoto, onFailed, kept: true }, ['a', 'b']);
    await tap('add-photos');
    await caption(1, 'The lake');
    await save();
    expect(problem()).toHaveTextContent(line);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onFailed).toHaveBeenCalledWith(failure);
    expect(screen.getByTestId('photo-caption-1').props.value).toBe('The lake');
    await save();
    expect(uploadPhoto.mock.calls.map(([p]) => p.previewUri)).toEqual(['file:///a.jpg', 'file:///b.jpg', 'file:///b.jpg']);
    expect(sent(onSubmit)).toEqual([{ id: 'one', caption: 'The lake' }, { id: 'two', caption: '' }]);
  });

  it('US-SELF-07: a photo refused because the account is closing says nothing', async () => {
    await setup({ uploadPhoto: async () => Promise.reject(new ApiError('closing', 'x')) });
    await tap('add-photos');
    await save();
    expect(screen.queryByTestId('composer-problem')).toBeNull();
  });

  it('US-MEDIA-01: when the story fails after its photos, they are not sent twice', async () => {
    const onSubmit = jest.fn().mockRejectedValueOnce(new ApiError('network', 'x')).mockResolvedValue(undefined);
    const { uploadPhoto } = await setup({ onSubmit, kept: true });
    await tap('add-photos');
    await save();
    expect(problem()).toHaveTextContent(/^Couldn't save yet\./);
    await save();
    expect(uploadPhoto).toHaveBeenCalledTimes(1);
    expect(sent(onSubmit)).toEqual([{ id: 'up-1', caption: '' }]);
  });

  it.each(["One of these photos isn't available any more. Remove it and add it again.", "A photo didn't finish uploading. Try again."])(
    'US-MEDIA-01: "%s" sends them all again on the next tap',
    async (line) => {
      const onSubmit = jest.fn().mockRejectedValueOnce(new ApiError('invalid', line)).mockResolvedValue(undefined);
      const { uploadPhoto } = await setup({ onSubmit });
      await tap('add-photos');
      await save();
      await save();
      expect(uploadPhoto).toHaveBeenCalledTimes(2);
      expect(sent(onSubmit)).toEqual([{ id: 'up-2', caption: '' }]);
    },
  );

  it('US-OFFLINE-02: says photos are not kept on the phone, only while there are some to lose', async () => {
    await setup({ kept: true });
    expect(screen.getByTestId('draft-kept')).toHaveTextContent('Kept on this phone until you save it.');
    await tap('add-photos');
    expect(screen.getByTestId('draft-kept')).toHaveTextContent(
      "Your story is kept on this phone until you save. Photos and their words aren't, so add them just before you save.",
    );
    // Under the photos, so at large text the new ones are what is on the screen (G2.3).
    const json = JSON.stringify(screen.toJSON());
    expect(json.indexOf('"composer-photo-1"')).toBeGreaterThan(-1);
    expect(json.indexOf('"draft-kept"')).toBeGreaterThan(json.indexOf('"composer-photo-1"'));
  });

  it('US-A11Y-01: the words of a photo never scroll inside their field, and a swipe on them is not a tap', async () => {
    await setup();
    await tap('add-photos');
    expect(screen.getByTestId('photo-caption-1').props).toMatchObject({ scrollEnabled: false, rejectResponderTermination: false });
  });

  it('US-MEDIA-01: with a photo chosen the page is not empty, so nothing else is offered to open over it', async () => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
    await setup({ initial: { ...words, plain: '' }, children: <Text>Not finished yet</Text> });
    expect(screen.getByText('Not finished yet')).toBeOnTheScreen();
    await tap('add-photos');
    expect(screen.queryByText('Not finished yet')).toBeNull();
    // A photo doesn't replace words.
    expect(screen.getByTestId('submit-story')).toBeDisabled();
  });
});

describe('US-MEDIA-03: photos of a story being edited', () => {
  const edit = { initial: { ...words, photos: [LAKE, PORCH] }, submitLabel: 'Save changes' };

  it('US-MEDIA-03: are there with their words, open as saved photos do, and are always sent', async () => {
    const { onSubmit, uploadPhoto, changed } = await setup(edit);
    expect(screen.getByTestId('photo-caption-1').props.value).toBe('At the lake');
    expect(screen.getByLabelText('Photo: At the lake')).toBeOnTheScreen();
    expect(screen.getByLabelText('Photo 2 of 2, no description yet')).toBeOnTheScreen();
    expect(mockUrl).toHaveBeenCalledWith('lake', 'card');
    expect(changed()).toBe(false);
    await save();
    expect(uploadPhoto).not.toHaveBeenCalled();
    expect(sent(onSubmit)).toEqual([{ id: 'lake', caption: 'At the lake' }, { id: 'porch', caption: '' }]);
  });

  it('US-MEDIA-03: removing a saved one says where it stays; the last one gone is sent as none', async () => {
    const history = 'Photos you take off stay in History for the people in the story.';
    const { onSubmit, changed } = await setup(edit);
    await tap('add-photos');
    await tap('photo-remove-3');
    expect(screen.queryByText(history)).toBeNull();
    await tap('photo-remove-1');
    expect(screen.getByText(history)).toBeOnTheScreen();
    expect(changed()).toBe(true);
    await tap('photo-remove-1');
    expect(screen.getByText(history)).toBeOnTheScreen();
    await save();
    expect(sent(onSubmit)).toEqual([]);
  });

  it('US-MEDIA-03: other words on a photo are a change', async () => {
    const { changed } = await setup(edit);
    await caption(1, 'At the lake, 1962');
    expect(changed()).toBe(true);
    await caption(1, 'At the lake');
    expect(changed()).toBe(false);
  });

  it('US-MEDIA-02: a saved photo that does not load says so and can still be removed', async () => {
    mockUrl.mockReturnValue(picture({ source: null, state: 'failed' }));
    await setup({ ...edit, initial: { ...words, photos: [LAKE] } });
    expect(screen.getByText("Photo didn't load.", { includeHiddenElements: true })).toBeOnTheScreen();
    await tap('photo-remove-1');
    expect(screen.queryByTestId('composer-photo-1')).toBeNull();
  });

  it('US-MEDIA-02: one that does not load can be tried again, says so to VoiceOver, and has room at large text', async () => {
    const retry = jest.fn();
    mockUrl.mockImplementation((id: string) => (id === 'porch' ? picture({ source: null, state: 'failed', retry }) : picture()));
    fontScale(3);
    await setup(edit);
    expect(screen.getByLabelText("Photo 2 of 2, no description yet. It didn't load.")).toBeOnTheScreen();
    expect(screen.queryByTestId('photo-retry-1')).toBeNull();
    expect(StyleSheet.flatten(screen.getByTestId('composer-photo-1').props.style).aspectRatio).toBe(1600 / 1200);
    expect(StyleSheet.flatten(screen.getByTestId('composer-photo-2').props.style).aspectRatio).toBeUndefined();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again, photo 2' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('US-OFFLINE-06: the server says the story was changed since', () => {
  const REFUSED = 'This story was changed somewhere else since. Open it to change it, or start a new one.';

  it('US-OFFLINE-06: the words and photos stay, and "Start a new one" saves them as another story', async () => {
    const onSubmit = jest.fn().mockRejectedValueOnce(new ApiError('invalid', REFUSED)).mockResolvedValue(undefined);
    const onNewKey = jest.fn();
    const onStartNew = jest.fn();
    const { uploadPhoto } = await setup({ onSubmit, onNewKey, onStartNew, kept: true, restored: "Here's the story you started." });
    await tap('add-photos');
    await save();
    expect(problem()).toHaveTextContent(`${REFUSED} Your story is kept on this phone. Photos and their words aren't, so stay on this screen.`);
    expect(screen.getAllByTestId('draft-start-new')).toHaveLength(1);
    await tap('draft-start-new');
    expect(onNewKey).toHaveBeenCalledTimes(1);
    expect(onStartNew).not.toHaveBeenCalled();
    expect(screen.getByTestId('story-body').props.value).toBe('He sang.');
    expect(screen.queryByTestId('composer-problem')).toBeNull();
    expect(screen.getByText('What you wrote will be saved as a new one.')).toBeOnTheScreen();
    await save();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    // The first try may have given its photos to the other story.
    expect(uploadPhoto).toHaveBeenCalledTimes(2);
  });

  it('US-OFFLINE-06: any other refusal does not offer it', async () => {
    await setup({ onNewKey: jest.fn(), onSubmit: async () => Promise.reject(new ApiError('invalid', 'No.')) });
    await save();
    expect(screen.queryByTestId('draft-start-new')).toBeNull();
  });
});
