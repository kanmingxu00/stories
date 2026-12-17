import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import type { OccurredDate } from '@/domain/types';

import { OccurredPicker } from '../OccurredPicker';

function Harness({ onChange }: { onChange: (next: OccurredDate | null) => void }) {
  const [value, setValue] = useState<OccurredDate | null>(null);
  return (
    <OccurredPicker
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
    expect(screen.getByTestId('occurred-change')).toHaveTextContent('Add when it happened');
  });
});
