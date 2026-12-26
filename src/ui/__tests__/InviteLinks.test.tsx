import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import type { StoryInvites } from '@/api/contract';
import { InviteLinks, madeWhen, openLinkLine } from '@/ui/InviteLinks';

// US-INVITE-06: see and cancel the invite links made for a story.

const mockRevoke = jest.fn();
const mockInvites: { current: StoryInvites } = { current: { open: [], joined: [] } };
const mockFailed = { current: false };
const mockRefetch = jest.fn();

jest.mock('@/api/hooks', () => ({
  useCreateStoryInvite: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useStoryInvites: () => ({ data: mockInvites.current, isError: mockFailed.current, refetch: mockRefetch }),
  useRevokeStoryInvite: () => ({ mutateAsync: (id: string) => mockRevoke(id), isPending: false }),
}));

const NOW = new Date(2026, 11, 13, 15, 0);
const link = (id: string, createdAt: Date) => ({
  id,
  createdAt: createdAt.toISOString(),
  expiresAt: new Date(createdAt.getTime() + 30 * 86_400_000).toISOString(),
  createdByName: 'Alex',
});

beforeEach(() => {
  mockRevoke.mockReset().mockResolvedValue(null);
  mockInvites.current = { open: [], joined: [] };
  mockFailed.current = false;
});

describe('when a link was made', () => {
  it('says today, yesterday or the date, never a count of days', () => {
    expect(madeWhen(new Date(2026, 11, 13, 9).toISOString(), NOW)).toBe('today');
    expect(madeWhen(new Date(2026, 11, 12, 23).toISOString(), NOW)).toBe('yesterday');
    expect(madeWhen(new Date(2026, 11, 1, 10).toISOString(), NOW)).toBe('on Dec 1, 2026');
    expect(openLinkLine(link('i1', new Date(2026, 11, 13, 9)), NOW)).toBe('Link made today, works until Jan 12, 2027');
  });

  it('US-INVITE-06: links made the same day look different: the time, to the second if it must', () => {
    const [nine, ten, tenAgain] = [link('i1', new Date(2026, 11, 13, 9, 5, 1)), link('i2', new Date(2026, 11, 13, 10, 5, 1)), link('i3', new Date(2026, 11, 13, 10, 5, 30))];
    const other = link('i4', new Date(2026, 11, 12, 9, 5));
    const lines = (all: ReturnType<typeof link>[]) => all.map((l) => openLinkLine(l, NOW, all).replace(/\s/g, ' ').replace(/, works until .*/, ''));
    expect(lines([nine, ten, other])).toEqual(['Link made today at 9:05 AM', 'Link made today at 10:05 AM', 'Link made yesterday']);
    expect(lines([nine, ten, tenAgain])).toEqual(['Link made today at 9:05 AM', 'Link made today at 10:05:01 AM', 'Link made today at 10:05:30 AM']);
  });
});

describe('US-INVITE-06 the links under Send a link', () => {
  it('shows nothing extra when there are no links', async () => {
    await render(<InviteLinks storyId="s1" />);
    expect(screen.getByRole('button', { name: 'Send a link' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Cancel/ })).toBeNull();
    expect(screen.queryByText(/Link made/)).toBeNull();
  });

  it('lists each open link quietly with Cancel link, who joined, and no count heading', async () => {
    mockInvites.current = {
      open: [link('i1', new Date(new Date().setHours(0, 0, 0, 0))), link('i2', new Date())],
      joined: [{ acceptedByName: 'Priya', acceptedAt: new Date().toISOString() }],
    };
    await render(<InviteLinks storyId="s1" />);
    const lines = screen.getAllByText(/^Link made today at .*, works until /).map((l) => l.props.children);
    expect(new Set(lines).size).toBe(2);
    // CL-6: each Cancel link says which link it cancels, so VoiceOver can tell them apart.
    const names = screen.getAllByRole('button', { name: /^Cancel link made / }).map((b) => b.props.accessibilityLabel);
    expect(names).toHaveLength(2);
    expect(new Set(names).size).toBe(2);
    expect(screen.getAllByText('Cancel link')).toHaveLength(2);
    expect(screen.getByText('Joined with a link: Priya')).toBeTruthy();
    // G3: no "2 links" style headline anywhere.
    expect(screen.queryByText(/\b\d+\s+(open\s+)?(links?|invites?|invitations?)\b/i)).toBeNull();
    expect(screen.queryByRole('header')).toBeNull();
  });

  it("US-OFFLINE-01: says when the links couldn't load, and tries again", async () => {
    mockFailed.current = true;
    await render(<InviteLinks storyId="s1" />);
    expect(screen.getByText("Couldn't load links. Check your connection.")).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('asks before cancelling, and only cancels on the second Cancel link', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockInvites.current = { open: [link('i1', new Date())], joined: [] };
    await render(<InviteLinks storyId="s1" />);
    await fireEvent.press(screen.getByRole('button', { name: /^Cancel link made / }));
    expect(alert).toHaveBeenCalledTimes(1);
    const [title, message, buttons] = alert.mock.calls[0] as [string, string, AlertButton[]];
    expect(title).toBe('Cancel this link?');
    expect(message).toBe("Anyone who has it won't be able to use it.");
    expect(mockRevoke).not.toHaveBeenCalled();
    expect(buttons.map((b) => b.text)).toEqual(['Keep it', 'Cancel link']);
    buttons[1].onPress?.();
    await waitFor(() => expect(mockRevoke).toHaveBeenCalledWith('i1'));
    alert.mockRestore();
  });

  it('says so plainly when there was nothing to cancel', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockRevoke.mockResolvedValue('Someone already used this link, so there was nothing to cancel.');
    mockInvites.current = { open: [link('i1', new Date())], joined: [] };
    await render(<InviteLinks storyId="s1" />);
    await fireEvent.press(screen.getByRole('button', { name: /^Cancel link made / }));
    (alert.mock.calls[0][2] as AlertButton[])[1].onPress?.();
    await waitFor(() => expect(alert).toHaveBeenLastCalledWith('Someone already used this link, so there was nothing to cancel.'));
    alert.mockRestore();
  });

  it('CL-6: links made in the same minute still get different names', async () => {
    const at = new Date(2026, 11, 13, 9, 5, 10);
    mockInvites.current = { open: [link('i1', at), link('i2', new Date(at.getTime() + 20_000))], joined: [] };
    await render(<InviteLinks storyId="s1" />);
    const names = screen.getAllByRole('button', { name: /^Cancel link made / }).map((b) => b.props.accessibilityLabel);
    expect(new Set(names).size).toBe(2);
  });
});
