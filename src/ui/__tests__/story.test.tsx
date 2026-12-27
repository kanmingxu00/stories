import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { LiveStory, StoryPerson } from '@/api/contract';
import { Chip, SectionHeader } from '@/ui/components';
import {
  MentionText,
  StoryCard,
  StoryList,
  StoryPersonChip,
  StoryTeller,
  aboutLine,
  storyByline,
  storyCardLabel,
  writtenDownBy,
} from '@/ui/story';

const mockUseWindowDimensions = jest.fn(() => ({ width: 390, height: 844, scale: 3, fontScale: 1 }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => mockUseWindowDimensions() }));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));

jest.mock('expo-image', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Image: (p: object) => <View {...p} /> };
});
/** Every photo is there, drawn from its id. */
jest.mock('@/photos/usePhotoUrl', () => ({
  usePhotoUrl: (id: string, size: string) => ({ source: { uri: `${id}/${size}` }, state: 'shown', attempt: 0, onLoad: jest.fn(), onError: jest.fn(), retry: jest.fn() }),
}));

const DAD = '00000000-0000-4000-8000-000000000002';
const JUNE = '00000000-0000-4000-8000-000000000004';

const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) ?? {};

function story(over: Partial<LiveStory> = {}): LiveStory {
  return {
    id: 's1',
    isDeleted: false,
    title: 'Fishing at the lake',
    body: `We went out early with @[Dad](p:${DAD}).`,
    occurred: { from: { year: 1962 }, circa: true },
    tellerProfileId: DAD,
    createdAt: '2026-01-01T00:00:00Z',
    createdByName: 'Alex Rivera',
    createdByMe: true,
    versionCount: 1,
    lastEditedAt: '2026-01-01T00:00:00Z',
    lastEditorName: 'Alex Rivera',
    lastEditedByMe: true,
    currentVersionId: 'v1',
    people: [{ id: DAD, displayName: 'Dad', isTeller: true, isSelf: false, canOpen: true }],
    access: 'coowner',
    canShare: true,
    canChange: true,
    canPurge: true,
    ...over,
  };
}

const SEEN_BY = { people: [{ name: 'Sam', pages: ['Dad'], helpsYou: false, readOnly: false }], others: [] };

const HIDDEN = { includeHiddenElements: true };
/** The faces on screen, top to bottom, by photo id and size. */
const faces = () => screen.queryAllByTestId('avatar-photo', HIDDEN).map((n) => n.props.source.uri);
const photo = (id: string, caption = '') => ({ id, caption, width: 1600, height: 1200 });

beforeEach(() => mockPush.mockClear());

describe('US-A11Y-02: a story card is read from its parts', () => {
  it('names the title, the spoken date, the teller and who can see it', async () => {
    await render(<StoryCard story={story({ seenBy: SEEN_BY })} />);
    const card = screen.getByRole('button', { name: /^Story: Fishing at the lake\./ });
    const label = card.props.accessibilityLabel as string;
    expect(label).toMatch(/Around 1962, told by Dad, written down by you\./);
    expect(label).not.toMatch(/c\. 1962/);
    expect(label).toMatch(/You and Sam can see this\.$/);
  });

  it('a reader card is read as shared with you, and nothing about who else', () => {
    const label = storyCardLabel(story({ access: 'reader', canShare: false, canChange: false }));
    expect(label).toBe('Story: Fishing at the lake. Around 1962, told by Dad, written down by you. Shared with you.');
  });

  it('section headers, not just screen titles, are headings', async () => {
    await render(<SectionHeader title="Stories" />);
    expect(screen.getByRole('header', { name: 'Stories' })).toBeTruthy();
  });

  it('an openable mention looks like a link; one that cannot be opened does not', async () => {
    const body = `With @[Dad](p:${DAD}) and @[Grandma](p:${JUNE}).`;
    await render(<MentionText body={body} openable={new Set([DAD])} />);
    expect(flat(screen.getByRole('link', { name: 'Dad' })).textDecorationLine).toBe('underline');
    expect(flat(screen.getByText('Grandma')).textDecorationLine).toBeUndefined();
  });
});

describe('US-HOME-04: every card says who can see it', () => {
  it('US-HOME-04: in one line that VoiceOver reads too, with whether it was edited', async () => {
    await render(<StoryCard story={story({ seenBy: SEEN_BY, versionCount: 2 })} />);
    const line = screen.getByText('You and Sam can see this · Edited');
    expect(flat(line).fontSize).toBeGreaterThanOrEqual(15);
    expect(screen.getByRole('button', { name: /^Story: Fishing/ }).props.accessibilityLabel).toMatch(/You and Sam can see this\. Edited\.$/);
  });

  it('US-HOME-04: a server that sends no audience still gets the whole rule, never a narrower one', async () => {
    await render(<StoryCard story={story()} />);
    expect(screen.getByText("The people in it, whoever looks after them, and anyone it's shared with can see this")).toBeTruthy();
  });

  it('US-AUD-04: a shared-with-you card says only that', async () => {
    await render(<StoryCard story={story({ access: 'reader', canShare: false, canChange: false, versionCount: 2, seenBy: SEEN_BY })} />);
    expect(flat(screen.getByText('Shared with you')).fontSize).toBeGreaterThanOrEqual(15);
    expect(screen.getByText('Edited')).toBeTruthy();
    expect(screen.queryByText(/can see/)).toBeNull();
  });

  it('US-HOME-04: the list adds no paragraph of its own', async () => {
    const items = [story({ id: 'a', seenBy: SEEN_BY }), story({ id: 'b', seenBy: { people: [], others: [] } })];
    await render(<StoryList pages={[{ items }]} hasNextPage={false} isFetchingNextPage={false} fetchNextPage={jest.fn()} empty={null} />);
    expect(screen.queryByTestId('list-audience')).toBeNull();
    expect(screen.getAllByText(/can see/).map((n) => n.props.children)).toEqual(['You and Sam can see this', 'Only you can see this']);
  });
});

describe('US-HOME-07: the top of a story says who told it', () => {
  it('US-HOME-07: then who wrote it down and when, as one button that opens their page', async () => {
    await render(<StoryTeller story={story()} />);
    expect(screen.getByText('Told by Dad')).toBeTruthy();
    expect(screen.getByText('Written down by you · c. 1962')).toBeTruthy();
    const row = screen.getByRole('button', { name: 'Told by Dad. Written down by you, around 1962' });
    expect(row.props.accessibilityHint).toBe('Opens their page');
    await fireEvent.press(row);
    expect(mockPush).toHaveBeenCalledWith(`/person/${DAD}`);
  });

  it("US-PRIVACY-08: is plain text when their page can't be opened", async () => {
    await render(<StoryTeller story={story({ people: [{ id: DAD, displayName: 'Walter Rivera', isTeller: true, isSelf: false, canOpen: false }] })} />);
    expect(screen.queryByRole('button')).toBeNull();
    await fireEvent.press(screen.getByText('Told by Walter Rivera'));
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe('US-CLAIM-06: a chip says what it does', () => {
  const person = (over: Partial<StoryPerson>): StoryPerson => ({
    id: JUNE,
    displayName: 'June Rivera',
    isTeller: false,
    isSelf: false,
    canOpen: false,
    ...over,
  });

  it('a profile the viewer cannot open offers a visible "Ask about" verb', async () => {
    await render(<StoryPersonChip person={person({})} />);
    fireEvent.press(screen.getByRole('button', { name: 'Ask about June Rivera' }));
    expect(screen.getByText('Ask about June Rivera')).toBeTruthy();
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/ask/[id]', params: { id: JUNE, name: 'June Rivera' } });
  });

  it('a profile the viewer can open keeps the plain name and opens it', async () => {
    await render(<StoryPersonChip person={person({ id: DAD, displayName: 'Dad', canOpen: true })} />);
    fireEvent.press(screen.getByRole('button', { name: 'Dad' }));
    expect(mockPush).toHaveBeenCalledWith(`/person/${DAD}`);
  });

  it('the viewer themself is a plain name, not a button', async () => {
    await render(<StoryPersonChip person={person({ isSelf: true })} />);
    expect(screen.getByText('You')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('a chip with nothing to do renders as a plain name', async () => {
    await render(<Chip label="Grandma" />);
    expect(screen.getByText('Grandma')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

// TAP-02: a story with no date yet shows no empty date anywhere.
describe('a story with no date yet', () => {
  const ME = '00000000-0000-4000-8000-000000000001';
  const undated = () =>
    story({
      occurred: null,
      tellerProfileId: ME,
      people: [
        { id: ME, displayName: 'Alex Rivera', isTeller: true, isSelf: true, canOpen: true },
        { id: DAD, displayName: 'Dad', isTeller: false, isSelf: false, canOpen: true },
      ],
    });

  it('US-DATE-01: the byline says there is no date yet, and the top of the page just who told it', async () => {
    expect(storyByline(undated())).toBe('about Dad · no date yet');
    expect(aboutLine(undated())).toBe('about Dad');
    await render(<StoryTeller story={undated()} />);
    expect(screen.getByRole('button', { name: 'Told by you' }).props.accessibilityHint).toBe('Opens your page');
    expect(screen.queryByText(/date/)).toBeNull();
  });

  it('the card is read without a date', () => {
    expect(storyCardLabel(undated())).toMatch(/^Story: Fishing at the lake\. Told by you\. /);
  });
});

// JOY-R4-02: voice and authorship are never confused.
describe('US-HOME-07: the byline names who wrote it down', () => {
  const WALTER = '00000000-0000-4000-8000-000000000003';
  const toldByJune = (over: Partial<LiveStory> = {}) =>
    story({
      tellerProfileId: JUNE,
      createdByMe: false,
      createdByName: 'Alex Rivera',
      writerIsTeller: false,
      people: [
        { id: JUNE, displayName: 'Grandma June', isTeller: true, isSelf: false, canOpen: true },
        { id: WALTER, displayName: 'Walter Rivera', isTeller: false, isSelf: false, canOpen: true },
      ],
      ...over,
    });

  it('a story told by someone else says who wrote it down, on screen and to VoiceOver', async () => {
    await render(<StoryCard story={toldByJune()} />);
    expect(screen.getByText('Grandma June')).toBeTruthy();
    expect(screen.getByText('written down by Alex Rivera')).toBeTruthy();
    const label = screen.getByRole('button', { name: /^Story: Fishing/ }).props.accessibilityLabel as string;
    expect(label).toMatch(/told by Grandma June, written down by Alex Rivera\./);
  });

  it('a story you wrote down for someone else says "written down by you"', () => {
    expect(writtenDownBy(story({ createdByMe: true }))).toBe('you');
  });

  it('a story its teller wrote themself has no "written down by"', async () => {
    await render(<StoryCard story={toldByJune({ writerIsTeller: true, createdByName: 'June Rivera' })} />);
    expect(screen.queryByText(/written down by/)).toBeNull();
    const ME = '00000000-0000-4000-8000-000000000001';
    const mineToo = story({
      createdByMe: true,
      people: [{ id: ME, displayName: 'Alex Rivera', isTeller: true, isSelf: true, canOpen: true }],
    });
    expect(writtenDownBy(mineToo)).toBeNull();
  });
});

// VC-R4-05 / JOY-R4-04: a memory says what it is wherever it appears.
describe('US-MEMORY-01: a memory card reads as a memory', () => {
  const memory = () =>
    story({
      title: 'The red boat',
      isMemory: true,
      replyTo: 's-root',
      people: [
        { id: JUNE, displayName: 'Sam Rivera', isTeller: true, isSelf: false, canOpen: true },
        { id: DAD, displayName: 'Dad', isTeller: false, isSelf: false, canOpen: true },
      ],
    });

  it('its byline reads "a memory of" a story, not a story of its own', async () => {
    expect(storyByline(memory())).toBe('a memory of a story about Dad · c. 1962');
    await render(<StoryCard story={memory()} />);
    expect(screen.getByText(/^a memory of a story about Dad/)).toBeTruthy();
  });

  it('its VoiceOver name starts "Memory:"', () => {
    expect(storyCardLabel(memory())).toMatch(/^Memory: The red boat\. /);
    expect(storyCardLabel(story())).toMatch(/^Story: /);
  });

  it('an undated memory is not told it has no date', () => {
    expect(storyByline({ ...memory(), occurred: null })).toBe('a memory of a story about Dad');
  });
});

describe('US-MEDIA-01: a card with photos', () => {
  const three = [photo('p1', 'Grandma and Ray on the porch'), photo('p2'), photo('p3')];

  it('US-MEDIA-01: shows the first between who told it and the title, and says how many more there are', async () => {
    await render(<StoryCard story={story({ photos: three })} />);
    const tree = JSON.stringify(screen.toJSON());
    const at = ['written down by you', 'p1/card', 'and 2 more photos', 'Fishing at the lake', 'We went out early'].map((x) => tree.lastIndexOf(x));
    expect(at).not.toContain(-1);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(tree).not.toContain('p2/');
    // Its words are read by VoiceOver, not shown; and the card stays one button.
    expect(screen.queryByText(/porch/)).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await render(<StoryCard story={story({ photos: three.slice(0, 2) })} />);
    expect(screen.getByText('and 1 more photo')).toBeTruthy();
    await render(<StoryCard story={story({ photos: three.slice(0, 1) })} />);
    expect(screen.queryByText(/more photo/)).toBeNull();
  });

  it.each([
    [[photo('p1', 'Grandma and Ray on the porch')], 'With a photo: Grandma and Ray on the porch.'],
    [[photo('p1', 'Is that Ray?')], 'With a photo: Is that Ray?'],
    [[photo('p1')], 'With a photo.'],
    [three, 'With 3 photos. First: Grandma and Ray on the porch.'],
    [[photo('p1'), photo('p2'), photo('p3', 'The dock')], 'With 3 photos.'],
  ])('US-MEDIA-04: VoiceOver hears it after who told it (%#)', (photos, sentence) => {
    expect(storyCardLabel(story({ photos, seenBy: SEEN_BY }))).toBe(
      `Story: Fishing at the lake. Around 1962, told by Dad, written down by you. ${sentence} You and Sam can see this.`,
    );
  });

  it('US-MEDIA-01: with none, nothing is shown or said about them', async () => {
    await render(<StoryCard story={story({ photos: [] })} />);
    expect(JSON.stringify(screen.toJSON())).not.toContain('/card');
    expect(storyCardLabel(story({ photos: [] }))).not.toMatch(/photo/i);
  });
});

describe('US-SELF-04: the teller’s face', () => {
  const withFace = (face?: string) => story({ people: [{ id: DAD, displayName: 'Dad', isTeller: true, isSelf: false, canOpen: true, face }] });

  it('US-SELF-04: is on the card and at the top of the story', async () => {
    await render(<StoryCard story={withFace('dad-face')} />);
    expect(faces()).toEqual(['dad-face/card']);
    await render(<StoryTeller story={withFace('dad-face')} />);
    expect(faces()).toEqual(['dad-face/card']);
  });

  it('US-SELF-04: a viewer who was sent none sees initials', async () => {
    await render(<StoryCard story={withFace()} />);
    expect(faces()).toEqual([]);
    expect(screen.getByText('D', HIDDEN)).toBeTruthy();
  });
});

describe('US-A11Y-01: the header of a card at large text', () => {
  it('US-A11Y-01: the face goes above the words, which then have the whole width', async () => {
    const row = () => {
      let node = screen.getByText('about Grandma June · c. 1962').parent!;
      while (flat(node).flexDirection === undefined) node = node.parent!;
      return flat(node).flexDirection;
    };
    const june = story({ people: [...story().people, { id: JUNE, displayName: 'Grandma June', isTeller: false, isSelf: false, canOpen: true }] });
    const { unmount } = await render(<StoryCard story={june} />);
    expect(row()).toBe('row');
    await unmount();
    mockUseWindowDimensions.mockReturnValueOnce({ width: 390, height: 844, scale: 3, fontScale: 3.1 }).mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 3.1 });
    await render(<StoryCard story={june} />);
    expect(row()).toBe('column');
    mockUseWindowDimensions.mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 });
  });
});

describe('US-A11Y-02: a story with no title', () => {
  it.each([
    ['He whistled.', 'Story: He whistled.'],
    [`We fished with @[Dad](p:${DAD}) all day`, 'Story: We fished with Dad all day.'],
    ['“Come in!” she said. Then we ate.', 'Story: “Come in!” she said.'],
    ['One two three four five six seven eight nine ten eleven, twelve, thirteen fourteen fifteen.', 'Story: One two three four five six seven eight nine ten eleven, twelve…'],
    ['Mr. Rivera taught us all to swim. We sank.', 'Story: Mr. Rivera taught us all to swim.'],
    ['Dr. Smith came at night.', 'Story: Dr. Smith came at night.'],
    ['We moved to St. Louis in 1962. It rained.', 'Story: We moved to St. Louis in 1962.'],
    ['J. R. was loud. We laughed.', 'Story: J. R. was loud.'],
    ['Walter Rivera Jr. was born at 5 a.m. Tuesday. It snowed.', 'Story: Walter Rivera Jr. was born at 5 a.m. Tuesday.'],
    ['We lost. Then we won.', 'Story: We lost.'],
    ['', 'Story: Untitled.'],
  ])('US-A11Y-02: VoiceOver hears how %j begins', (body, starts) => {
    const label = storyCardLabel(story({ title: '', body }));
    expect(label.startsWith(`${starts} `)).toBe(true);
    expect(label).toContain('told by Dad');
  });
});

it('US-DATE-01: under its teller, a date with nobody else who wrote it stays "c. 1962"', async () => {
  await render(<StoryTeller story={story({ writerIsTeller: true })} />);
  expect(screen.getByText('c. 1962')).toBeOnTheScreen();
});
