import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { modalOptions } from '@/ui/modal';

const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockCanGoBack = true;
jest.mock('expo-router', () => ({
  router: {
    back: () => mockBack(),
    replace: (href: string) => mockReplace(href),
    canGoBack: () => mockCanGoBack,
  },
}));

beforeEach(() => {
  mockBack.mockClear();
  mockReplace.mockClear();
  mockCanGoBack = true;
});

async function renderHeaderLeft(title: string, closeWord?: string) {
  const options = modalOptions(title, closeWord);
  expect(options.presentation).toBe('modal');
  expect(options.title).toBe(title);
  const headerLeft = options.headerLeft as (props: object) => ReactElement;
  await render(headerLeft({}));
}

describe('modal sheets', () => {
  it('US-A11Y-02 every modal sheet has a worded one-tap Cancel', async () => {
    await renderHeaderLeft('Edit story');
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('US-A11Y-03 Cancel closes the sheet without saving', async () => {
    await renderHeaderLeft('Add a person');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('US-A11Y-03 Cancel on a sheet opened by link goes Home', async () => {
    mockCanGoBack = false;
    await renderHeaderLeft('');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('US-A11Y-02 a sheet with nothing to save says Done', async () => {
    await renderHeaderLeft('', 'Done');
    expect(screen.queryByText('Cancel')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByTestId('modal-cancel')).toBeTruthy();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('US-A11Y-02 Cancel is at least 44 pt tall', async () => {
    await renderHeaderLeft('Edit story');
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    const style = [cancel.props.style]
      .flat(Infinity)
      .reduce((a: Record<string, unknown>, s) => ({ ...a, ...(s ?? {}) }), {} as Record<string, unknown>);
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
  });
});
