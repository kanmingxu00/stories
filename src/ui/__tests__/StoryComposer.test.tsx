import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import type { ProfileSummary, StoryDraft } from '@/api/contract';
import { audienceSentence } from '@/domain/audience';
import { StoryComposer } from '@/ui/StoryComposer';

const profile = (over: Partial<ProfileSummary>): ProfileSummary => ({
  id: 'x',
  name: 'X',
  bio: '',
  label: null,
  role: 'owner',
  isGhost: true,
  isSelf: false,
  storyCount: 0,
  ...over,
});

const ME = profile({ id: '00000000-0000-4000-8000-000000000001', name: 'Alex Rivera', isSelf: true, isGhost: false });
const DAD = profile({ id: '00000000-0000-4000-8000-000000000002', name: 'Walter Rivera', label: 'Dad' });

async function setup(extra: Partial<ComponentProps<typeof StoryComposer>> = {}) {
  const onSubmit = jest.fn(async (_draft: StoryDraft) => {});
  const onCreatePerson = jest.fn(async (_name: string) => '00000000-0000-4000-8000-000000000099');
  await render(
    <StoryComposer
      initial={{ tellerProfileId: ME.id, title: '', plain: '', mentions: [], occurred: { from: { year: 2001 } } }}
      profiles={[ME, DAD]}
      submitLabel="Save story"
      onCreatePerson={onCreatePerson}
      onSubmit={onSubmit}
      {...extra}
    />,
  );
  return { onSubmit, onCreatePerson };
}

async function type(text: string) {
  const input = screen.getByTestId('story-body');
  await fireEvent.changeText(input, text);
  await fireEvent(input, 'selectionChange', { nativeEvent: { selection: { start: text.length, end: text.length } } });
}

describe('StoryComposer', () => {
  it('US-PROMPT-02 shows a starter question above the story without putting it in the story', async () => {
    await setup({ prompt: 'What did Dad teach you?' });
    expect(screen.getByTestId('composer-prompt')).toHaveTextContent('What did Dad teach you?');
    expect(screen.getByTestId('story-body').props.value).toBe('');
  });

  it('shows no prompt line without one', async () => {
    await setup();
    expect(screen.queryByTestId('composer-prompt')).toBeNull();
  });

  it('blocks saving until another person is mentioned', async () => {
    const { onSubmit } = await setup();
    await type('We went fishing with ');
    expect(screen.getByTestId('submit-story')).toBeDisabled();
    expect(screen.getByText('Mention at least one other person with @ to post.')).toBeOnTheScreen();

    await type('We went fishing with @Da');
    await fireEvent.press(screen.getByText('Dad · Walter Rivera'));
    expect(screen.getByTestId('submit-story')).toBeEnabled();

    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      tellerProfileId: ME.id,
      body: `We went fishing with @[Dad](p:${DAD.id}) `,
    });
  });

  it('closes the picker once a mention is picked, and knows labels', async () => {
    await setup();
    await type('With @Dad');
    expect(screen.queryByText(/Add “Dad”/)).toBeNull();
    await fireEvent.press(screen.getByText('Dad · Walter Rivera'));
    expect(screen.queryByText('Dad · Walter Rivera')).toBeNull();
  });

  it('offers to create a ghost profile for a new name', async () => {
    const { onCreatePerson } = await setup();
    await type('A day with @Aunt Lou');
    await fireEvent.press(screen.getByText('+ Add “Aunt Lou” as a new person'));
    await waitFor(() => expect(screen.getByTestId('submit-story')).toBeEnabled());
    expect(onCreatePerson).toHaveBeenCalledWith('Aunt Lou');
  });

  it('shows server errors', async () => {
    const { onSubmit } = await setup();
    onSubmit.mockRejectedValueOnce(new Error("You've mentioned someone you don't have access to."));
    await type('With @Da');
    await fireEvent.press(screen.getByText('Dad · Walter Rivera'));
    await fireEvent.press(screen.getByTestId('submit-story'));
    expect(await screen.findByText("You've mentioned someone you don't have access to.")).toBeOnTheScreen();
  });

  it('US-COMPOSE-05 Save is on the keyboard bar while typing the story', async () => {
    const { onSubmit } = await setup();
    const body = screen.getByTestId('story-body');
    const barId = body.props.inputAccessoryViewID;
    expect(typeof barId).toBe('string');
    expect(barId.length).toBeGreaterThan(0);
    const bar = screen.getByTestId('composer-keyboard-bar');
    // The bar lives inside the accessory view the story input points at.
    let host = bar.parent;
    while (host && host.props.nativeID !== barId) host = host.parent;
    expect(host).toBeTruthy();
    const keyboardSave = within(bar).getByTestId('submit-story-keyboard');
    expect(keyboardSave).toBeDisabled();

    await type('Fishing with @Da');
    await fireEvent.press(screen.getByText('Dad · Walter Rivera'));
    expect(screen.getByTestId('submit-story-keyboard')).toBeEnabled();
    await fireEvent.press(screen.getByTestId('submit-story-keyboard'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });

  it('US-COMPOSE-05 Save comes right after the story, before any date controls', async () => {
    await setup();
    expect(screen.queryByText('Exact day')).toBeNull();
    expect(screen.queryByTestId('occurred-year')).toBeNull();
    expect(screen.getByTestId('submit-story')).toBeOnTheScreen();
  });

  it('US-COMPOSE-06 focuses the story when it opens about someone', async () => {
    await setup({
      initial: {
        tellerProfileId: ME.id,
        title: '',
        plain: '@Dad ',
        mentions: [{ profileId: DAD.id, display: 'Dad' }],
        occurred: { from: { year: 2001 } },
      },
      focusBody: true,
    });
    expect(screen.getByTestId('story-body').props.autoFocus).toBe(true);
  });

  it('US-COMPOSE-06 does not grab focus on a plain Create', async () => {
    await setup();
    expect(screen.getByTestId('story-body').props.autoFocus).toBeFalsy();
  });

  it('US-DATE-01 the date starts as one line and Change opens the choices', async () => {
    await setup();
    expect(screen.getByText('When: 2001')).toBeOnTheScreen();
    expect(screen.queryByText('Decade')).toBeNull();
    await fireEvent.press(screen.getByTestId('occurred-change'));
    expect(screen.getByText('Decade')).toBeOnTheScreen();
    expect(screen.getByTestId('occurred-year')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Decade'));
    expect(screen.getByText(/2000s/)).toBeOnTheScreen();
  });

  it('US-AUD-07 says who can see it, just above Save', async () => {
    await setup();
    const sentence = screen.getByTestId('composer-audience');
    expect(sentence).toHaveTextContent(audienceSentence([]));
    const json = JSON.stringify(screen.toJSON());
    expect(json.indexOf('composer-audience')).toBeGreaterThan(-1);
    expect(json.indexOf('composer-audience')).toBeLessThan(json.indexOf('"submit-story"'));
    expect(json.indexOf('occurred-change')).toBeLessThan(json.indexOf('composer-audience'));
  });

  it('US-AUD-07 uses the audience the screen knows when editing', async () => {
    await setup({ audience: 'Shown to the people in it.' });
    expect(screen.getByTestId('composer-audience')).toHaveTextContent('Shown to the people in it.');
  });

  // TAP-02: no date until one is set, so a memory is never saved with a false one.
  const undated = { tellerProfileId: ME.id, title: '', plain: '', mentions: [], occurred: null };

  it('TAP-02 starts with no date, and saves without one', async () => {
    const { onSubmit } = await setup({ initial: undated });
    expect(screen.queryByText(/^When:/)).toBeNull();
    expect(screen.getByTestId('occurred-change')).toHaveTextContent('Add when it happened (optional)');
    expect(screen.queryByTestId('occurred-year')).toBeNull();
    await type('We went fishing with @Da');
    await fireEvent.press(screen.getByText('Dad · Walter Rivera'));
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].occurred).toBeNull();
  });

  it('TAP-02 Add when it happened opens the choices, and Remove date clears it again', async () => {
    const { onSubmit } = await setup({ initial: undated });
    await fireEvent.press(screen.getByTestId('occurred-change'));
    expect(screen.getByTestId('occurred-year')).toBeOnTheScreen();
    expect(screen.getByText('Decade')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId('occurred-year'), '1985');

    await type('We went fishing with @Da');
    await fireEvent.press(screen.getByText('Dad · Walter Rivera'));
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].occurred).toEqual({ from: { year: 1985 } });

    await fireEvent.press(screen.getByTestId('occurred-remove'));
    expect(screen.queryByTestId('occurred-year')).toBeNull();
    expect(screen.getByTestId('occurred-change')).toHaveTextContent('Add when it happened (optional)');
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    expect(onSubmit.mock.calls[1][0].occurred).toBeNull();
  });
});

describe('StoryComposer: people you are connected with (ACT-10)', () => {
  const PRIYA = { profileId: '00000000-0000-4000-8000-000000000003', displayName: 'Priya' };

  it('lists connections under their own label, after the people you look after', async () => {
    await setup({ connections: [PRIYA] });
    await type('Swimming with @');
    // A heading, so VoiceOver can tell the two groups apart (G2).
    expect(screen.getByRole('header', { name: 'People you’re connected with' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Priya' })).toBeOnTheScreen();
    expect(screen.getByText('Dad · Walter Rivera')).toBeOnTheScreen();
  });

  it('mentions a connection by their own profile', async () => {
    const { onSubmit } = await setup({ connections: [PRIYA] });
    await type('Swimming with @Pri');
    await fireEvent.press(screen.getByText('Priya'));
    expect(screen.getByText('About:')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('submit-story'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].body).toBe(`Swimming with @[Priya](p:${PRIYA.profileId}) `);
  });

  it('does not offer a new person when the typed name is a connection', async () => {
    await setup({ connections: [PRIYA] });
    await type('With @Priya');
    expect(screen.queryByText(/Add “Priya”/)).toBeNull();
  });

  it('never offers a connection as the teller', async () => {
    await setup({ connections: [PRIYA] });
    expect(screen.getByRole('button', { name: 'Me' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Dad' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Priya' })).toBeNull();
  });

  it('shows no connections label when none match', async () => {
    await setup({ connections: [PRIYA] });
    await type('With @Da');
    expect(screen.queryByText('People you’re connected with')).toBeNull();
  });

  it('does not list a connection twice when you also look after their page', async () => {
    await setup({ connections: [{ profileId: DAD.id, displayName: 'Walter' }] });
    await type('With @');
    expect(screen.queryByText('People you’re connected with')).toBeNull();
  });
});
