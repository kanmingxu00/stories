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

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));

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
    canPurge: true,
    ...over,
  };
}

const SEEN_BY = { people: [{ name: 'Sam', pages: ['Dad'], helpsYou: false, readOnly: false }], others: [] };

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
    const label = storyCardLabel(story({ access: 'reader', canShare: false }));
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
    await render(<StoryCard story={story({ access: 'reader', canShare: false, versionCount: 2, seenBy: SEEN_BY })} />);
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
