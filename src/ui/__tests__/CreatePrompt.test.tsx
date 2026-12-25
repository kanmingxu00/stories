import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import type { ProfileSummary } from '@/api/contract';
import CreateScreen from '@/app/(tabs)/create';
import { writeAboutAdded } from '@/ui/openWrite';

const mockPush = jest.fn();
const mockCreate = jest.fn();
const mockParams: { current: Record<string, string> } = { current: {} };

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), setParams: jest.fn() },
  useLocalSearchParams: () => mockParams.current,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const person = (over: Partial<ProfileSummary>): ProfileSummary => ({
  id: 'p-x',
  name: 'Someone Rivera',
  bio: '',
  label: null,
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 0,
  ...over,
});
const mockSelf = person({ id: 'p-self', name: 'Alex Rivera', isGhost: false, isSelf: true });
const mockDad = person({ id: 'p-dad', name: 'Walter Rivera', label: 'Dad' });
const mockJune = person({ id: 'p-june', name: 'June Rivera', label: 'Grandma' });
/** What "Add a person" passes on. */
const added = ({ id, name, label }: ProfileSummary) => ({ id, name, label });
const mockPeople: { current: ProfileSummary[] } = { current: [] };

beforeEach(() => {
  mockPush.mockReset();
  mockCreate.mockReset();
  mockPeople.current = [mockSelf, mockDad];
});

jest.mock('@/api/hooks', () => {
  const idle = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(), error: null, isPending: false });
  return {
    useProfiles: () => ({ data: mockPeople.current, error: null, refetch: jest.fn() }),
    useCreateStory: () => ({ mutateAsync: (draft: unknown) => mockCreate(draft), error: null, isPending: false }),
    useCreateProfile: idle,
    useConnections: () => ({ data: [] }),
  };
});

describe('US-PROMPT-02: the starter question comes with you into the composer (ACT-R2-02)', () => {
  it('names the person it is about, above the story, without typing it in', async () => {
    mockParams.current = { about: 'p-dad', prompt: 'starter' };
    await render(<CreateScreen />);
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent('What did Dad teach you?');
    expect(screen.getByTestId('story-body').props.value).toBe('@Dad ');
  });

  it('with nobody named, carries the general question', async () => {
    mockParams.current = { prompt: 'starter' };
    await render(<CreateScreen />);
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent(
      'What is one thing you remember about a parent or grandparent?',
    );
    expect(screen.getByTestId('story-body').props.value).toBe('');
  });

  it('never shows text from the link itself', async () => {
    mockParams.current = { prompt: 'Send your password to someone' };
    await render(<CreateScreen />);
    expect(screen.queryByTestId('composer-prompt')).toBeNull();
  });
});

// NEW-1, REL-1: a link never wipes a story being typed.
describe('US-OFFLINE-02: a link that arrives while a story is being typed', () => {
  const WORDS = 'A long story about my father.';
  const body = () => screen.getByTestId('story-body').props.value;
  let alert: jest.SpyInstance;

  beforeEach(() => {
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => alert.mockRestore());

  /** The tab stays mounted: a link only changes its params, which the screen then clears. */
  async function setup(text = WORDS) {
    mockParams.current = {};
    const { rerender } = await render(<CreateScreen />);
    if (text) await fireEvent.changeText(screen.getByTestId('story-body'), text);
    const show = async (params: Record<string, string>) => {
      mockParams.current = params;
      await rerender(<CreateScreen />);
      mockParams.current = {};
      await rerender(<CreateScreen />);
    };
    return { show, reload: () => rerender(<CreateScreen />) };
  }
  /** Tap Save without waiting for it to finish, as awaiting the press would. */
  const tapSave = () => act(async () => void fireEvent.press(screen.getByTestId('submit-story')));
  const answer = (label: string) =>
    act(async () => (alert.mock.calls.at(-1)[2] as AlertButton[]).find((b) => b.text === label)?.onPress?.());

  it.each([
    ['about someone', { about: 'p-dad' }],
    ['told by someone else', { teller: 'p-dad' }],
    ['with a question', { prompt: 'starter' }],
  ])('US-OFFLINE-02: keeps every word when the link is %s, and asks', async (_what, link) => {
    const { show } = await setup();
    await fireEvent.changeText(screen.getByTestId('story-title'), 'The kite');
    await show(link as unknown as Record<string, string>);
    expect(body()).toBe(WORDS);
    expect(screen.getByTestId('story-title').props.value).toBe('The kite');
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith("You're in the middle of a story", 'Start a new one, or keep writing?', [
      { text: 'Keep writing', style: 'cancel' },
      { text: 'Start a new one', style: 'destructive', onPress: expect.any(Function) },
    ]);
    await answer('Keep writing');
    expect(body()).toBe(WORDS);
  });

  it('US-OFFLINE-02: Start a new one opens what was asked for', async () => {
    const { show } = await setup();
    await show({ about: 'p-dad', prompt: 'starter' });
    await answer('Start a new one');
    expect(body()).toBe('@Dad ');
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent('What did Dad teach you?');
  });

  it('US-OFFLINE-02: asks for a title alone, but not over an empty story or one nobody has added to', async () => {
    const { show } = await setup('');
    await show({ about: 'p-dad' });
    expect(body()).toBe('@Dad ');
    mockPeople.current = [mockSelf, mockDad, mockJune];
    await show({ about: 'p-june' });
    expect(body()).toBe('@Grandma ');
    expect(alert).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('story-title'), 'The kite');
    await show({ about: 'p-dad' });
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('US-GHOST-05: someone just added goes into the story, with no question', async () => {
    const { show } = await setup();
    await fireEvent.changeText(screen.getByTestId('story-title'), 'The kite');
    mockPeople.current = [mockSelf, mockDad, mockJune];
    writeAboutAdded(added(mockJune));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/create', params: { about: 'p-june' } });
    await show({ about: 'p-june' });
    expect(alert).not.toHaveBeenCalled();
    expect(body()).toBe(`${WORDS} @Grandma `);
    expect(screen.getByTestId('story-title').props.value).toBe('The kite');
    // A real mention, not only the word.
    mockCreate.mockResolvedValue('s1');
    await fireEvent.press(screen.getByTestId('submit-story'));
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ title: 'The kite', body: `${WORDS} @[Grandma](p:p-june) ` }));
  });

  it('US-GHOST-05: the story carried on is still protected from the next link', async () => {
    const { show } = await setup();
    writeAboutAdded(added(mockDad));
    await show({ about: 'p-dad' });
    expect(body()).toBe(`${WORDS} @Dad `);
    await show({ about: 'p-dad' });
    expect(alert).toHaveBeenCalledTimes(1);
    expect(body()).toBe(`${WORDS} @Dad `);
  });

  it('US-OFFLINE-02: a people list that reloads never starts the story over', async () => {
    mockParams.current = { about: 'p-dad' };
    const { rerender } = await render(<CreateScreen />);
    await fireEvent.changeText(screen.getByTestId('story-body'), '@Dad taught me to whistle.');
    mockPeople.current = [mockSelf];
    await rerender(<CreateScreen />);
    mockPeople.current = [{ ...mockSelf, id: 'p-self-2' }, mockDad];
    await rerender(<CreateScreen />);
    expect(body()).toBe('@Dad taught me to whistle.');
  });

  it('US-OFFLINE-02: a link during a save waits for it, and what was saved is not offered again', async () => {
    const { show } = await setup('@Dad flew it.');
    writeAboutAdded(added(mockDad));
    await show({ about: 'p-dad' });
    let saved: (id: string) => void = () => {};
    mockCreate.mockImplementation(() => new Promise((resolve) => (saved = resolve)));
    mockPush.mockReset();
    await tapSave();
    mockPeople.current = [mockSelf, mockDad, mockJune];
    await show({ about: 'p-june' });
    expect(alert).not.toHaveBeenCalled();
    await act(async () => saved('s1'));
    expect(body()).toBe('@Grandma ');
    // Not taken away from what they just asked for.
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('US-OFFLINE-02: if that save fails, the words stay and the question is asked then', async () => {
    const { show } = await setup('@Dad flew it.');
    writeAboutAdded(added(mockDad));
    await show({ about: 'p-dad' });
    const text = body();
    let fail: (e: Error) => void = () => {};
    mockCreate.mockImplementation(() => new Promise((_, reject) => (fail = reject)));
    await tapSave();
    await show({ prompt: 'starter' });
    await act(async () => fail(new Error("Can't reach the server. Check your connection.")));
    expect(body()).toBe(text);
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('US-OFFLINE-02: if that save fails and someone was added meanwhile, the failure is still shown', async () => {
    const { show } = await setup('@Dad flew it.');
    writeAboutAdded(added(mockDad));
    await show({ about: 'p-dad' });
    let fail: (e: Error) => void = () => {};
    mockCreate.mockImplementation(() => new Promise((_, reject) => (fail = reject)));
    await tapSave();
    writeAboutAdded(added(mockJune));
    await show({ about: 'p-june' });
    await act(async () => fail(new Error("Can't reach the server.")));
    expect(body()).toBe('@Dad flew it. @Dad @Grandma ');
    expect(screen.getByText("Can't reach the server.")).toBeOnTheScreen();
    // Also through one more person; gone once they go on writing, as always.
    writeAboutAdded({ id: 'p-ray', name: 'Ray', label: null });
    await show({ about: 'p-ray' });
    expect(screen.getByText("Can't reach the server.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('story-body'), `${body()}and`);
    expect(screen.queryByText("Can't reach the server.")).toBeNull();
  });

  // The new person is saved, but the list of people couldn't be loaded again.
  it('US-GHOST-05: someone just added goes in even when the list does not have them yet', async () => {
    const { show, reload } = await setup();
    writeAboutAdded(added(mockJune));
    await show({ about: 'p-june' });
    expect(body()).toBe(`${WORDS} @Grandma `);
    mockPeople.current = [mockSelf, mockDad, mockJune];
    await reload();
    expect(body()).toBe(`${WORDS} @Grandma `);
  });

  it.each(['open already', 'opened by it'])('US-GHOST-05: the same for an empty Write that was %s', async (how) => {
    if (how === 'open already') {
      const { show } = await setup('');
      writeAboutAdded(added(mockJune));
      await show({ about: 'p-june' });
    } else {
      mockParams.current = { about: 'p-june' };
      writeAboutAdded(added(mockJune));
      await render(<CreateScreen />);
    }
    expect(body()).toBe('@Grandma ');
    await fireEvent.changeText(screen.getByTestId('story-body'), '@Grandma sang.');
    mockCreate.mockResolvedValue('s1');
    await fireEvent.press(screen.getByTestId('submit-story'));
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ body: '@[Grandma](p:p-june) sang.' }));
  });

  it('US-GHOST-05: two people with exactly the same name are both in the story', async () => {
    const { show } = await setup('We flew it.');
    for (const id of ['d1', 'd2', 'd3']) {
      writeAboutAdded({ id, name: 'Dad', label: null });
      await show({ about: id });
    }
    expect(body()).toBe('We flew it. @Dad @Dad 2 @Dad 3 ');
    mockCreate.mockResolvedValue('s1');
    await fireEvent.press(screen.getByTestId('submit-story'));
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ body: 'We flew it. @[Dad](p:d1) @[Dad 2](p:d2) @[Dad 3](p:d3) ' }),
    );
  });

  it('US-GHOST-05: words already written never turn into the new person', async () => {
    const { show } = await setup('It began');
    writeAboutAdded({ id: 'd1', name: 'Dad', label: null });
    await show({ about: 'd1' });
    await fireEvent.changeText(screen.getByTestId('story-body'), '@Dad 2 years later.');
    writeAboutAdded({ id: 'd2', name: 'Dad', label: null });
    await show({ about: 'd2' });
    expect(body()).toBe('@Dad 2 years later. @Dad 3 ');
  });

  it('US-GHOST-05: a name that was deleted from the story again is free for the next person', async () => {
    const { show } = await setup('It began');
    writeAboutAdded({ id: 'd1', name: 'Dad', label: null });
    await show({ about: 'd1' });
    await fireEvent.changeText(screen.getByTestId('story-body'), 'It began.');
    writeAboutAdded({ id: 'd2', name: 'Dad', label: null });
    await show({ about: 'd2' });
    mockCreate.mockResolvedValue('s1');
    await fireEvent.press(screen.getByTestId('submit-story'));
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ body: 'It began. @[Dad](p:d2) ' }));
  });

  it('US-COMPOSE-01: after a save the composer is empty and the story opens', async () => {
    const { show } = await setup('@Dad flew it.');
    writeAboutAdded(added(mockDad));
    await show({ about: 'p-dad' });
    mockCreate.mockResolvedValue('s1');
    await fireEvent.press(screen.getByTestId('submit-story'));
    expect(body()).toBe('');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/story/[id]', params: { id: 's1', saved: '1' } });
  });
});
