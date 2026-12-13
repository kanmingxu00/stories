import { initials } from '../Avatar';

describe('initials', () => {
  it('uses the first and last words', () => {
    expect(initials('Walter Rivera')).toBe('WR');
    expect(initials('June Maria Rivera')).toBe('JR');
  });
  it('handles one word and blanks', () => {
    expect(initials('Dad')).toBe('D');
    expect(initials('  ')).toBe('?');
  });
});
