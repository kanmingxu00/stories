import { noteArrival, takeArrival } from '@/ui/arrival';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const JUNE = '00000000-0000-4000-8000-000000000004';

/** JOY-R4-06: saying yes to a hand-over or a helper ask is acknowledged once, by name. */
describe('US-MANAGE-08 arrival after saying yes to look after a page', () => {
  it('a hand-over says the page is theirs to look after, and who stays on', () => {
    noteArrival({ profileId: JUNE, firstName: 'June', fromName: 'Sam', keepSender: true, role: 'owner' });
    expect(takeArrival(JUNE)).toEqual({ title: "You look after June's page now", body: 'Sam stays on to help.' });
    expect(takeArrival(JUNE)).toBeNull();
  });

  it('a hand-over where the sender steps away says nothing more', () => {
    noteArrival({ profileId: JUNE, firstName: 'June', fromName: 'Sam', keepSender: false, role: 'owner' });
    expect(takeArrival(JUNE)).toEqual({ title: "You look after June's page now", body: undefined });
  });

  it('a helper ask says they help look after it, never that it is theirs', () => {
    noteArrival({ profileId: JUNE, firstName: 'June', fromName: 'Sam', keepSender: true, role: 'manager' });
    const a = takeArrival(JUNE);
    expect(a?.title).toBe("You help look after June's page now");
    expect(a?.title).not.toMatch(/your page/);
  });

  it('a claim still says the page is yours', () => {
    noteArrival({ profileId: JUNE, firstName: 'June', fromName: 'Sam', keepSender: true });
    expect(takeArrival(JUNE)?.title).toBe('This is your page now, June');
  });
});
