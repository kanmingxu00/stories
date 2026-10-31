import { fireEvent, render, screen } from '@testing-library/react-native';

import { buildDemoState, DEMO_ACCOUNTS } from '@/domain/seed';
import { StoreProvider } from '@/store/StoreProvider';
import { StoryComposer } from '@/ui/StoryComposer';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

async function setup() {
  const state = buildDemoState();
  const self = state.accounts.find((a) => a.id === DEMO_ACCOUNTS.alex)!.selfProfileId;
  const onSubmit = jest.fn(() => ({ ok: true as const, state, value: undefined }));
  await render(
    <StoreProvider initial={{ state, accountId: DEMO_ACCOUNTS.alex }}>
      <StoryComposer
        initial={{ tellerProfileId: self, title: '', plain: '', mentions: [], occurred: { from: { year: 2001 } } }}
        submitLabel="Save story"
        onSubmit={onSubmit}
      />
    </StoreProvider>,
  );
  return { onSubmit, state };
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
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const draft = (onSubmit.mock.calls[0] as unknown[])[0] as { body: string };
    expect(draft.body).toMatch(/^We went fishing with @\[Dad\]\(p:prf_demo\d+\) ?$/);
  });

  it('closes the picker once a mention is picked, and knows labels', async () => {
    await setup();
    await type('With @Dad');
    expect(screen.queryByText(/Add “Dad”/)).toBeNull();
    await fireEvent.press(screen.getByText('Dad · Walter Rivera'));
    expect(screen.queryByText('Dad · Walter Rivera')).toBeNull();
  });

  it('offers to create a ghost profile for a new name', async () => {
    await setup();
    await type('A day with @Aunt Lou');
    await fireEvent.press(screen.getByText('+ Add “Aunt Lou” as a new person'));
    expect(screen.getByTestId('submit-story')).toBeEnabled();
    expect(screen.getByText('About:')).toBeOnTheScreen();
    expect(screen.getAllByText('Aunt Lou').length).toBeGreaterThan(0);
  });
});
