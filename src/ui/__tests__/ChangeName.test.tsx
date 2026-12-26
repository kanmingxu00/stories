import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { ChangeName } from '@/ui/ChangeName';

const mockMe = { current: { id: 'acc-alex', displayName: 'Alex Rivera' } };
const mockPage: { current: string | null } = { current: 'Alex Rivera' };
const mockState: { current: { isPending: boolean; error: Error | null } } = { current: { isPending: false, error: null } };
const mockMutate = jest.fn();
const mockReset = jest.fn();
jest.mock('@/auth/SessionProvider', () => ({ useMeOrThrow: () => mockMe.current }));
jest.mock('@/api/hooks', () => ({
  useProfiles: () => ({
    data: mockPage.current === null ? undefined : [{ id: 'dad', name: 'Walter Rivera', isSelf: false }, { id: 'me', name: mockPage.current, isSelf: true }],
  }),
  useSetMyName: () => ({ mutate: mockMutate, reset: mockReset, ...mockState.current }),
}));

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
beforeEach(() => {
  mockPage.current = 'Alex Rivera';
  mockState.current = { isPending: false, error: null };
  mockMutate.mockReset();
  mockReset.mockReset();
  announce.mockClear();
});

async function open() {
  const view = await render(<ChangeName />);
  await fireEvent.press(screen.getByRole('button', { name: 'Change your name' }));
  return view;
}
const field = () => screen.getByTestId('my-name');

describe('US-SELF-03: change your name', () => {
  it('US-SELF-03: opens with the name there is; Save waits for a different one', async () => {
    await open();
    expect(screen.queryByTestId('change-name')).toBeNull();
    expect(field().props).toMatchObject({ value: 'Alex Rivera', maxLength: 80, autoFocus: true, accessibilityLabel: 'Your name' });
    for (const same of ['Alex Rivera', '  Alex Rivera ', '', '   ']) {
      await fireEvent.changeText(field(), same);
      expect(screen.getByTestId('save-name')).toBeDisabled();
      await fireEvent(field(), 'submitEditing');
    }
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('US-SELF-03: says what else the name changes', async () => {
    const view = await open();
    expect(screen.getByText('Others see this name. Your page will use it too.')).toBeOnTheScreen();
    mockPage.current = 'Alexander Rivera';
    await view.rerender(<ChangeName />);
    expect(
      screen.getByText(
        'Others see this when you share a story or help with a page. Your page is called Alexander Rivera. You can change that on your page.',
      ),
    ).toBeOnTheScreen();
    // Not known: claims neither.
    mockPage.current = null;
    await view.rerender(<ChangeName />);
    expect(screen.queryByText(/Others see this/)).toBeNull();
  });

  it('US-SELF-03: says it above the field, where the keyboard never covers it', async () => {
    await open();
    const json = JSON.stringify(screen.toJSON());
    expect(json.indexOf('Others see this name')).toBeGreaterThan(-1);
    expect(json.indexOf('Others see this name')).toBeLessThan(json.indexOf('"my-name"'));
  });

  it.each(['the button', 'Done on the keyboard'])('US-SELF-03: saves with %s, closes and says so', async (how) => {
    await open();
    await fireEvent.changeText(field(), ' Alexandra Rivera ');
    if (how === 'the button') await fireEvent.press(screen.getByRole('button', { name: 'Save your name' }));
    else await fireEvent(field(), 'submitEditing');
    expect(mockMutate).toHaveBeenCalledWith('Alexandra Rivera', expect.anything());
    expect(announce).not.toHaveBeenCalled();
    await act(async () => mockMutate.mock.calls[0][1].onSuccess());
    expect(announce).toHaveBeenCalledWith('Your name is changed');
    expect(screen.getByTestId('change-name')).toBeOnTheScreen();
  });

  it('US-SELF-03: a refusal is shown, and what was typed stays', async () => {
    const view = await open();
    await fireEvent.changeText(field(), 'Alexandra');
    mockState.current = { isPending: true, error: null };
    await view.rerender(<ChangeName />);
    expect(screen.getByText('Saving…')).toBeOnTheScreen();
    expect(screen.getByTestId('save-name')).toBeDisabled();
    mockState.current = { isPending: false, error: new Error('That name is too long.') };
    await view.rerender(<ChangeName />);
    expect(screen.getByText('That name is too long.')).toBeOnTheScreen();
    expect(field().props.value).toBe('Alexandra');
    await fireEvent.changeText(field(), 'Alexa');
    expect(mockReset).toHaveBeenCalled();
  });

  it('US-SELF-03: Cancel changes nothing', async () => {
    await open();
    await fireEvent.changeText(field(), 'Alexandra');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockMutate).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('change-name'));
    expect(field().props.value).toBe('Alex Rivera');
  });
});
