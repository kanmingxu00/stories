import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import type { ProfileSummary } from '@/api/contract';
import type { OccurredDate } from '@/domain/types';
import { space } from '@/ui/theme';

import { DAY_NEEDS_MONTH, INCOMPLETE_YEAR, OccurredPicker } from '../OccurredPicker';
import { StoryComposer } from '../StoryComposer';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/api/hooks', () => ({ usePeopleInMyStories: () => ({ data: [] }) }));
jest.mock('@/auth/SessionProvider', () => ({}));

function Harness({
  onChange,
  initial = null,
  ...rest
}: {
  onChange: (next: OccurredDate | null) => void;
  initial?: OccurredDate | null;
  onIncomplete?: (incomplete: boolean, message?: string) => void;
  inputAccessoryViewID?: string;
}) {
  const [value, setValue] = useState<OccurredDate | null>(initial);
  return (
    <OccurredPicker
      {...rest}
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

describe('US-DATE-05: a story has no date until someone adds one', () => {
  it('Add when it happened opens an empty, focused year and sets no date', async () => {
    const onChange = jest.fn();
    await render(<Harness onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('occurred-change'));
    const year = screen.getByTestId('occurred-year');
    expect(year.props.value).toBe('');
    expect(year.props.autoFocus).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('writes the date only once four digits are typed', async () => {
    const onChange = jest.fn();
    await render(<Harness onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('occurred-change'));
    await fireEvent.changeText(screen.getByTestId('occurred-year'), '198');
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('occurred-year'), '1985');
    expect(onChange).toHaveBeenLastCalledWith({ from: { year: 1985 } });
    expect(screen.getByTestId('occurred-year')).toBeOnTheScreen();
  });

  it('keeps a precision chosen before the year is typed', async () => {
    const onChange = jest.fn();
    await render(<Harness onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('occurred-change'));
    await fireEvent.press(screen.getByText('Decade'));
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('occurred-year'), '1964');
    expect(onChange).toHaveBeenLastCalledWith({ from: { year: 1960 }, decade: true });
  });

  it.each(['Month', 'Exact day'])('%s chosen before the year does not invent January', async (choice) => {
    const onChange = jest.fn();
    await render(<Harness onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('occurred-change'));
    await fireEvent.press(screen.getByText(choice));
    await fireEvent.changeText(screen.getByTestId('occurred-year'), '1985');
    // Only the year so far: the month stays unset until one is picked.
    expect(onChange).toHaveBeenLastCalledWith({ from: { year: 1985 } });
    expect(onChange.mock.lastCall[0].from.month).toBeUndefined();
    expect(screen.getByText('Jun')).toBeTruthy();
    await fireEvent.press(screen.getByText('Jun'));
    expect(onChange).toHaveBeenLastCalledWith({ from: { year: 1985, month: 6 } });
  });

  it('Month chosen after the year waits for a month too', async () => {
    const onChange = jest.fn();
    await render(<Harness onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('occurred-change'));
    await fireEvent.changeText(screen.getByTestId('occurred-year'), '1985');
    onChange.mockClear();
    await fireEvent.press(screen.getByText('Month'));
    for (const call of onChange.mock.calls) expect(call[0].from.month).toBeUndefined();
    await fireEvent.press(screen.getByText('Mar'));
    expect(onChange).toHaveBeenLastCalledWith({ from: { year: 1985, month: 3 } });
  });

  it('Remove date closes the choices with no date', async () => {
    const onChange = jest.fn();
    await render(<Harness onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('occurred-change'));
    await fireEvent.press(screen.getByTestId('occurred-remove'));
    expect(screen.queryByTestId('occurred-year')).toBeNull();
    expect(screen.getByTestId('occurred-change')).toHaveTextContent('Add when it happened (optional)');
  });
});

describe('US-DATE-01: the date is said in words', () => {
  it.each([
    [{ from: { year: 1962 }, circa: true }, 'When: around 1962'],
    [{ from: { year: 1960 }, decade: true }, 'When: the 1960s'],
    [{ from: { year: 2003, month: 7, day: 12 } }, 'When: July 12, 2003'],
  ] as [OccurredDate, string][])('on its one line and while choosing (%#)', async (initial, line) => {
    await render(<Harness initial={initial} onChange={jest.fn()} />);
    expect(screen.getByText(line)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('occurred-change'));
    expect(screen.getByText(line.replace('When: ', ''))).toBeOnTheScreen();
  });

  it('"Add when it happened (optional)" starts at the page edge', async () => {
    await render(<Harness onChange={jest.fn()} />);
    const s = StyleSheet.flatten(screen.getByTestId('occurred-change').props.style);
    expect(s.marginLeft).toBe(-space.lg);
  });
});

describe('US-DATE-01: what the date fields show is what is saved (REL-10)', () => {
  const JULY_12: OccurredDate = { from: { year: 2003, month: 7, day: 12 } };
  const open = async (initial: OccurredDate | null) => {
    const onChange = jest.fn();
    const onIncomplete = jest.fn();
    await render(<Harness initial={initial} onChange={onChange} onIncomplete={onIncomplete} />);
    await fireEvent.press(screen.getByTestId('occurred-change'));
    return { onChange, onIncomplete, year: () => screen.getByTestId('occurred-year') };
  };

  it('emptying Day drops the day, keeps the month and stays on Exact day', async () => {
    const { onChange, onIncomplete } = await open(JULY_12);
    await fireEvent.changeText(screen.getByLabelText('Day'), '');
    expect(onChange).toHaveBeenLastCalledWith({ from: { year: 2003, month: 7 } });
    expect(screen.getByLabelText('Day').props.value).toBe('');
    expect(screen.getByRole('tab', { name: 'Exact day' })).toBeSelected();
    expect(onIncomplete).toHaveBeenLastCalledWith(false);
    await fireEvent.changeText(screen.getByLabelText('Day'), '9');
    expect(onChange).toHaveBeenLastCalledWith({ from: { year: 2003, month: 7, day: 9 } });
  });

  it.each(['', '1', '19', '198'])('a year cut down to "%s" is unfinished: reported at once, said on leaving the field', async (text) => {
    const { onChange, onIncomplete, year } = await open(JULY_12);
    await fireEvent.changeText(year(), text);
    expect(onChange).not.toHaveBeenCalled();
    expect(onIncomplete).toHaveBeenLastCalledWith(true, INCOMPLETE_YEAR);
    // Not while still typing, and the old date is no longer shown as if it stood.
    expect(screen.queryByText(INCOMPLETE_YEAR)).toBeNull();
    expect(screen.queryByText('July 12, 2003')).toBeNull();
    await fireEvent(year(), 'blur');
    expect(screen.getByText('Type all four digits of the year, or remove the date.')).toBeOnTheScreen();
    await fireEvent.changeText(year(), '1985');
    expect(screen.queryByText(INCOMPLETE_YEAR)).toBeNull();
    expect(onIncomplete).toHaveBeenLastCalledWith(false);
    expect(onChange).toHaveBeenLastCalledWith({ from: { year: 1985, month: 7, day: 12 } });
  });

  it('a new date with part of a year is unfinished too; an untouched or cleared one is not', async () => {
    const { onIncomplete, year } = await open(null);
    await fireEvent(year(), 'blur');
    expect(onIncomplete).not.toHaveBeenCalledWith(true, expect.anything());
    expect(screen.queryByText(INCOMPLETE_YEAR)).toBeNull();
    await fireEvent.changeText(year(), '198');
    expect(onIncomplete).toHaveBeenLastCalledWith(true, INCOMPLETE_YEAR);
    await fireEvent.changeText(year(), '');
    expect(onIncomplete).toHaveBeenLastCalledWith(false);
  });

  it('Remove date finishes it, and opening again starts empty', async () => {
    const { onChange, onIncomplete, year } = await open(JULY_12);
    await fireEvent.changeText(year(), '19');
    await fireEvent(year(), 'blur');
    await fireEvent.press(screen.getByTestId('occurred-remove'));
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(onIncomplete).toHaveBeenLastCalledWith(false);
    await fireEvent.press(screen.getByTestId('occurred-change'));
    expect(year().props.value).toBe('');
    expect(screen.queryByText(INCOMPLETE_YEAR)).toBeNull();
  });

  it('choosing another precision does not bring the old year back over a half-typed one', async () => {
    const { onIncomplete, year } = await open(JULY_12);
    await fireEvent.changeText(year(), '19');
    await fireEvent.press(screen.getByRole('tab', { name: 'Year' }));
    expect(year().props.value).toBe('19');
    expect(onIncomplete).toHaveBeenLastCalledWith(true, INCOMPLETE_YEAR);
  });

  it('a day typed before a month is unfinished: reported at once, said on leaving Day, and saved once a month is picked', async () => {
    const { onChange, onIncomplete } = await open({ from: { year: 2003 } });
    await fireEvent.press(screen.getByRole('tab', { name: 'Exact day' }));
    expect(onIncomplete).not.toHaveBeenCalledWith(true, expect.anything());
    const day = () => screen.getByLabelText('Day');
    await fireEvent.changeText(day(), '12');
    expect(onIncomplete).toHaveBeenLastCalledWith(true, DAY_NEEDS_MONTH);
    expect(screen.queryByText(DAY_NEEDS_MONTH)).toBeNull();
    // The year alone is not what the fields show.
    expect(screen.queryByText('2003')).toBeNull();
    await fireEvent(day(), 'blur');
    expect(screen.getByText('Choose the month too, or clear the day.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Jul'));
    expect(onChange).toHaveBeenLastCalledWith({ from: { year: 2003, month: 7, day: 12 } });
    expect(onIncomplete).toHaveBeenLastCalledWith(false);
    expect(screen.queryByText(DAY_NEEDS_MONTH)).toBeNull();
  });

  it.each(['clearing the day', 'choosing Year'])('%s finishes a day that has no month', async (way) => {
    const { onChange, onIncomplete } = await open({ from: { year: 2003 } });
    await fireEvent.press(screen.getByRole('tab', { name: 'Exact day' }));
    await fireEvent.changeText(screen.getByLabelText('Day'), '12');
    expect(onIncomplete).toHaveBeenLastCalledWith(true, DAY_NEEDS_MONTH);
    if (way === 'choosing Year') await fireEvent.press(screen.getByRole('tab', { name: 'Year' }));
    else await fireEvent.changeText(screen.getByLabelText('Day'), '');
    expect(onIncomplete).toHaveBeenLastCalledWith(false);
    expect(onChange).toHaveBeenLastCalledWith({ from: { year: 2003 } });
  });

  it('a day of 0 typed before the month is said to be wrong, not dropped', async () => {
    const { onChange } = await open({ from: { year: 2003 } });
    await fireEvent.press(screen.getByRole('tab', { name: 'Exact day' }));
    await fireEvent.changeText(screen.getByLabelText('Day'), '0');
    await fireEvent.press(screen.getByText('Jul'));
    expect(onChange).toHaveBeenLastCalledWith({ from: { year: 2003, month: 7, day: 0 } });
    expect(screen.getByText('The date has an invalid day.')).toBeOnTheScreen();
  });

  it('a day typed with no year at all is unfinished too', async () => {
    const { onIncomplete } = await open(null);
    await fireEvent.press(screen.getByRole('tab', { name: 'Exact day' }));
    await fireEvent.changeText(screen.getByLabelText('Day'), '12');
    expect(onIncomplete).toHaveBeenLastCalledWith(true, INCOMPLETE_YEAR);
  });

  it('coming back to Year to retype it is not called wrong until it is left again', async () => {
    const { year } = await open(JULY_12);
    await fireEvent(year(), 'blur');
    await fireEvent(year(), 'focus');
    await fireEvent.changeText(year(), '200');
    expect(screen.queryByText(INCOMPLETE_YEAR)).toBeNull();
    await fireEvent(year(), 'blur');
    expect(screen.getByText(INCOMPLETE_YEAR)).toBeOnTheScreen();
  });

  it('an impossible date can have its day cleared and retyped without the fields closing', async () => {
    const onChange = jest.fn();
    await render(<Harness initial={{ from: { year: 2003, month: 2, day: 30 } }} onChange={onChange} />);
    await fireEvent.changeText(screen.getByLabelText('Day'), '');
    expect(screen.getByLabelText('Day').props.value).toBe('');
    await fireEvent.changeText(screen.getByLabelText('Day'), '20');
    expect(onChange).toHaveBeenLastCalledWith({ from: { year: 2003, month: 2, day: 20 } });
    expect(screen.getByLabelText('Day')).toBeOnTheScreen();
  });

  it('a month picked for an impossible date does not close the fields', async () => {
    await render(<Harness initial={{ from: { year: 2003, month: 2, day: 30 } }} onChange={jest.fn()} />);
    await fireEvent.press(screen.getByText('Mar'));
    expect(screen.getByLabelText('Day').props.value).toBe('30');
  });

  it('a date set from outside (a restored draft) fills the fields', async () => {
    const onIncomplete = jest.fn();
    const props = { onChange: jest.fn(), onIncomplete };
    await render(<OccurredPicker {...props} value={null} />);
    await screen.rerender(<OccurredPicker {...props} value={{ from: { year: 1980 } }} />);
    expect(screen.getByText('When: 1980')).toBeOnTheScreen();
    expect(onIncomplete).not.toHaveBeenCalledWith(true, expect.anything());
    await screen.rerender(<OccurredPicker {...props} value={JULY_12} />);
    await fireEvent.press(screen.getByTestId('occurred-change'));
    expect(screen.getByTestId('occurred-year').props.value).toBe('2003');
    expect(screen.getByLabelText('Day').props.value).toBe('12');
    expect(props.onChange).not.toHaveBeenCalled();
  });

  it('stays open while the year is unfinished, even when an impossible date opened it', async () => {
    const onChange = jest.fn();
    await render(<Harness initial={{ from: { year: 2003, month: 2, day: 30 } }} onChange={onChange} />);
    await fireEvent.changeText(screen.getByTestId('occurred-year'), '20');
    await fireEvent.press(screen.getByText('Mar'));
    expect(onChange).toHaveBeenCalled();
    expect(screen.getByTestId('occurred-year').props.value).toBe('20');
  });
});

describe('US-COMPOSE-05: the number pad gets the keyboard bar', () => {
  it('Year and Day carry the bar they are given', async () => {
    await render(<Harness initial={{ from: { year: 2003, month: 7, day: 12 } }} onChange={jest.fn()} inputAccessoryViewID="bar" />);
    await fireEvent.press(screen.getByTestId('occurred-change'));
    expect(screen.getByTestId('occurred-year').props.inputAccessoryViewID).toBe('bar');
    expect(screen.getByLabelText('Day').props.inputAccessoryViewID).toBe('bar');
  });
});

// Replaces the two TAP-02 tests in StoryComposer.test.tsx that pin the old button wording.
describe('US-DATE-05: in the composer', () => {
  it('saves without a date, then with one, and Remove date clears it again', async () => {
    const onSubmit = jest.fn(async (_draft: { occurred: OccurredDate | null }) => {});
    const person = { id: 'dad', name: 'Walter Rivera', label: 'Dad', isSelf: false } as ProfileSummary;
    const me = { id: 'me', name: 'Alex Rivera', label: null, isSelf: true } as ProfileSummary;
    await render(
      <StoryComposer
        initial={{ tellerProfileId: 'me', title: '', plain: 'Fishing with @Dad', mentions: [{ profileId: 'dad', display: 'Dad' }], occurred: null }}
        profiles={[me, person]}
        submitLabel="Save story"
        onCreatePerson={async () => 'x'}
        onSubmit={onSubmit}
      />,
    );
    const saved = async (n: number) => {
      await fireEvent.press(screen.getByTestId('submit-story'));
      await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(n));
      return onSubmit.mock.calls[n - 1][0].occurred;
    };
    expect(screen.queryByText(/^When:/)).toBeNull();
    expect(screen.getByTestId('occurred-change')).toHaveTextContent('Add when it happened (optional)');
    expect(await saved(1)).toBeNull();
    await fireEvent.press(screen.getByTestId('occurred-change'));
    await fireEvent.changeText(screen.getByTestId('occurred-year'), '1985');
    expect(await saved(2)).toEqual({ from: { year: 1985 } });
    await fireEvent.press(screen.getByTestId('occurred-remove'));
    expect(await saved(3)).toBeNull();
  });
});
