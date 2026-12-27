import { sameOccurred, validateDraft } from '../draft';

const occurred = { from: { year: 2003 } };

describe('validateDraft', () => {
  it('requires a mention of someone other than the teller', () => {
    expect(validateDraft({ tellerProfileId: 'me', title: '', body: 'Hi @[me](p:me)', occurred }).mentions).toBeDefined();
    expect(validateDraft({ tellerProfileId: 'me', title: '', body: 'No one', occurred }).mentions).toBeDefined();
    expect(validateDraft({ tellerProfileId: 'me', title: '', body: '@[Dad](p:dad) fished', occurred })).toEqual({});
  });

  it('requires a teller, a body and a valid date', () => {
    const errors = validateDraft({ tellerProfileId: null, title: '', body: '  ', occurred: { from: { year: 3000 } } });
    expect(Object.keys(errors).sort()).toEqual(['body', 'mentions', 'occurred', 'teller']);
  });
});

describe('sameOccurred', () => {
  it('US-OFFLINE-05: compares dates field by field, whatever the order or missing parts', () => {
    expect(sameOccurred(null, null)).toBe(true);
    expect(sameOccurred(null, { from: { year: 2003 } })).toBe(false);
    expect(sameOccurred({ from: { year: 2003, month: 7 }, circa: false }, { from: { month: 7, year: 2003 } })).toBe(true);
    expect(sameOccurred({ from: { year: 2000 }, decade: true }, { from: { year: 2000 } })).toBe(false);
    expect(sameOccurred({ from: { year: 2000 }, to: { year: 2001 } }, { from: { year: 2000 } })).toBe(false);
  });
});
