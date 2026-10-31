import { validateDraft } from '../draft';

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
