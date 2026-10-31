import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import type { ProfileSummary, StoryDraft } from '@/api/contract';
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

async function setup() {
  const onSubmit = jest.fn(async (_draft: StoryDraft) => {});
  const onCreatePerson = jest.fn(async (_name: string) => '00000000-0000-4000-8000-000000000099');
  await render(
    <StoryComposer
      initial={{ tellerProfileId: ME.id, title: '', plain: '', mentions: [], occurred: { from: { year: 2001 } } }}
      profiles={[ME, DAD]}
      submitLabel="Save story"
      onCreatePerson={onCreatePerson}
      onSubmit={onSubmit}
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
});
