import { acceptOffer, addHelper, draft, emailFor, kind, refusal, signIn, signUp, tok, visibleTitles, type User } from './support/stack';

/**
 * Area OFFER / REQ: giving a profile to someone (an offer they accept) and
 * asking for a profile (a request the owner answers). Owner input 2026-11-26,
 * decisions 1-2 of 2026-11-25.
 * Alma owns everyone at the start. Bea is her sister. Cole is a cousin who
 * only sees what is shared with him. Walt (Dad) joins during the tests.
 */
describe('OFFER, REQ: handing profiles over and asking for them', () => {
  let alma: User;
  let bea: User;
  let cole: User;
  let dad: string;
  let fishing: string;

  const story = (who: User, teller: string, body: string, title: string) => who.api.createStory(draft(teller, body, { title }));

  beforeAll(async () => {
    alma = await signUp('Alma', 'handover');
    bea = await signUp('Bea', 'handover');
    cole = await signUp('Cole', 'handover');
    dad = await alma.api.createProfile({ name: 'Walter Hale', label: 'Dad' });
    fishing = await story(alma, alma.selfId, `${tok('Dad', dad)} taught me to cast.`, 'Fishing');
  });

  describe('offers', () => {
    it('US-INVITE-05: offering looks the same whether or not the email has an account yet (was OFFER-01)', async () => {
      const gran = await alma.api.createProfile({ name: 'June Hale' });
      const toNobody = await alma.api.offerProfile(gran, emailFor('nobody', 'handover'), 'owner', true);
      const toBea = await alma.api.offerProfile(gran, bea.email, 'owner', true);
      expect(Object.keys(toNobody).sort()).toEqual(Object.keys(toBea).sort());
      // A new offer replaces the old one.
      expect((await alma.api.getProfile(gran)).pendingOffer).toMatchObject({ id: toBea.id, email: bea.email, kind: 'owner' });
      await alma.api.cancelOffer(toBea.id);
      expect((await alma.api.getProfile(gran)).pendingOffer).toBeNull();
    });

    it('US-CLAIM-07: Dad signs up with the offered email, says "that’s me", and the profile becomes his own (was OFFER-02)', async () => {
      const email = emailFor('Walt', 'handover');
      await alma.api.offerProfile(dad, email, 'claim', true);

      const walt = await signIn(email);
      expect(await walt.api.me()).toBeNull();
      const { offers } = await walt.api.waiting();
      expect(offers).toEqual([
        expect.objectContaining({ kind: 'claim', profileId: dad, profileName: 'Walter Hale', fromName: 'Alma', keepSender: true, storyCount: 1, nameIsNickname: false }),
      ]);
      const me = await walt.api.completeOnboarding('Walt', undefined, offers[0].id);
      expect(me.selfProfileId).toBe(dad);
      expect(await walt.api.getProfile(dad)).toMatchObject({ role: 'owner', isSelf: true, isGhost: false, name: 'Walter Hale' });
      expect(await visibleTitles(walt.api)).toEqual(['Fishing']);
      // Alma stays on as a manager, as offered.
      expect((await alma.api.getProfile(dad)).role).toBe('manager');
      expect((await walt.api.waiting()).offers).toEqual([]);
      // Nobody can hand over a profile that is now someone's own.
      expect(await refusal(walt.api.offerProfile(dad, bea.email, 'owner', true))).toEqual({
        kind: 'invalid',
        message: "A profile someone has as their own can't be handed over.",
      });
    });

    it('US-CLAIM-07: a page named only by what the sender calls them takes their own name; a full name they give always wins (NEW-3)', async () => {
      const claimAs = async (page: string, area: string, display: string, fullName?: string) => {
        const email = emailFor(area, 'handover');
        await alma.api.offerProfile(page, email, 'claim', true);
        const them = await signIn(email);
        const [offer] = (await them.api.waiting()).offers;
        await them.api.completeOnboarding(display, fullName, offer.id);
        return { offer, name: (await them.api.getProfile(page)).name };
      };
      const mum = await alma.api.createProfile({ name: 'Mum', label: 'Mum' });
      const first = await claimAs(mum, 'Mum', 'Nora');
      expect(first.offer).toMatchObject({ profileName: 'Mum', nameIsNickname: true });
      expect(first.name).toBe('Nora');
      // Alma still calls her Mum; only she sees that.
      expect(await alma.api.getProfile(mum)).toMatchObject({ name: 'Nora', label: 'Mum' });

      const uncle = await alma.api.createProfile({ name: 'Theo Hale', label: 'Uncle Theo' });
      const second = await claimAs(uncle, 'Theo', 'Theo', 'Theodore Hale');
      expect(second.offer).toMatchObject({ nameIsNickname: false });
      expect(second.name).toBe('Theodore Hale');
    });

    it('US-CLAIM-06: nothing changes until the recipient accepts; they can decline, and the owner can cancel (was OFFER-03)', async () => {
      const ray = await alma.api.createProfile({ name: 'Ray Hale', label: 'Uncle Ray' });
      const first = await alma.api.offerProfile(ray, bea.email, 'owner', true);
      expect(await kind(bea.api.getProfile(ray))).toBe('not_found');
      const [offer] = (await bea.api.waiting()).offers;
      expect(offer).toMatchObject({ id: first.id, kind: 'owner', profileName: 'Ray Hale' });
      await bea.api.respondOffer(offer.id, false);
      expect((await alma.api.getProfile(ray)).role).toBe('owner');
      expect(await kind(bea.api.getProfile(ray))).toBe('not_found');
      expect(await refusal(bea.api.respondOffer(offer.id, true))).toEqual({ kind: 'invalid', message: 'This offer has ended.' });

      const second = await alma.api.offerProfile(ray, bea.email, 'owner', true);
      await alma.api.cancelOffer(second.id);
      expect((await bea.api.waiting()).offers).toEqual([]);
      expect(await refusal(bea.api.respondOffer(second.id, true))).toEqual({ kind: 'invalid', message: 'This offer has ended.' });
    });

    it('US-CLAIM-06: a handover ends the pending offer; the new owner never sees it and it cannot come back (was OFFER-03)', async () => {
      const ray = await alma.api.createProfile({ name: 'Ray Hale (offer ends)' });
      const sent = await alma.api.offerProfile(ray, cole.email, 'owner', true);
      await alma.api.transferOwnership(ray, { accountId: bea.accountId });
      await acceptOffer(bea, ray);

      // Bea owns Ray now; Alma's offer is not hers to show or cancel.
      expect((await bea.api.getProfile(ray)).pendingOffer).toBeNull();
      expect((await cole.api.waiting()).offers.map((o) => o.id)).not.toContain(sent.id);
      expect(await refusal(cole.api.respondOffer(sent.id, true))).toEqual({ kind: 'invalid', message: 'This offer has ended.' });

      // Ray goes back to Alma: the old offer stays ended.
      await bea.api.transferOwnership(ray, { accountId: alma.accountId });
      await acceptOffer(alma, ray);
      expect((await alma.api.getProfile(ray)).pendingOffer).toBeNull();
      expect((await cole.api.waiting()).offers.map((o) => o.id)).not.toContain(sent.id);
      expect(await refusal(cole.api.respondOffer(sent.id, true))).toEqual({ kind: 'invalid', message: 'This offer has ended.' });
      expect((await alma.api.getProfile(ray)).role).toBe('owner');
      expect(await kind(cole.api.getProfile(ray))).toBe('not_found');
    });

    it('US-CLAIM-06: accepting "look after them" makes the recipient the owner; the giver can choose to step away (was OFFER-04)', async () => {
      const aunt = await alma.api.createProfile({ name: 'Iris Hale', label: 'Aunt Iris' });
      await story(alma, alma.selfId, `${tok('Aunt Iris', aunt)} sewed my coat.`, 'Coat');
      await alma.api.offerProfile(aunt, bea.email, 'owner', false);
      const [offer] = (await bea.api.waiting()).offers;
      await bea.api.respondOffer(offer.id, true);
      expect((await bea.api.getProfile(aunt)).role).toBe('owner');
      expect(await kind(alma.api.getProfile(aunt))).toBe('not_found');
      // Alma still sees her own story about her aunt; her nickname ended with her access, so it's the real name.
      const coat = (await alma.api.listStories({ sort: 'created', direction: 'desc' })).items.find((s) => s.title === 'Coat')!;
      expect(coat.people.find((p) => p.id === aunt)).toMatchObject({ displayName: 'Iris Hale', canOpen: false });
      expect(coat.body).toContain('Aunt Iris');
    });

    it('US-CLAIM-06: "Not me" before setting up is remembered; the offer stays out of waiting and cannot come back (was OFFER-04)', async () => {
      const uncle = await alma.api.createProfile({ name: 'Ray Hale (not me)' });
      const email = emailFor('Notme', 'handover');
      const sent = await alma.api.offerProfile(uncle, email, 'claim', true);

      const newcomer = await signIn(email);
      expect(await newcomer.api.me()).toBeNull();
      expect((await newcomer.api.waiting()).offers.map((o) => o.id)).toEqual([sent.id]);
      // Declining needs no finished account; accepting still does.
      expect(await refusal(newcomer.api.respondOffer(sent.id, true))).toEqual({
        kind: 'forbidden',
        message: 'Finish setting up your account first.',
      });
      await newcomer.api.respondOffer(sent.id, false);
      expect((await newcomer.api.waiting()).offers).toEqual([]);

      await newcomer.api.completeOnboarding('Newcomer');
      expect((await newcomer.api.waiting()).offers).toEqual([]);
      expect(await refusal(newcomer.api.respondOffer(sent.id, true))).toEqual({ kind: 'invalid', message: 'This offer has ended.' });
      expect(await kind(newcomer.api.getProfile(uncle))).toBe('not_found');
      expect((await alma.api.getProfile(uncle))).toMatchObject({ role: 'owner', pendingOffer: null });
    });

    it('US-CLAIM-01: only the owner offers, never their own profile, never to their own email, and only to an email (was OFFER-05)', async () => {
      const pet = await alma.api.createProfile({ name: 'Biscuit' });
      expect(await kind(bea.api.offerProfile(pet, cole.email, 'owner', true))).toBe('forbidden');
      expect(await refusal(alma.api.offerProfile(alma.selfId, bea.email, 'owner', true))).toEqual({
        kind: 'invalid',
        message: "A profile someone has as their own can't be handed over.",
      });
      expect(await refusal(alma.api.offerProfile(pet, alma.email.toUpperCase(), 'claim', true))).toEqual({ kind: 'invalid', message: "That's your own email." });
      expect(await refusal(alma.api.offerProfile(pet, 'not an email', 'owner', true))).toEqual({ kind: 'invalid', message: 'Enter an email address.' });
    });

    it('US-CLAIM-06: an offer can only be answered by the person it was sent to (was OFFER-06)', async () => {
      const cat = await alma.api.createProfile({ name: 'Pepper' });
      const sent = await alma.api.offerProfile(cat, bea.email, 'owner', true);
      expect(await kind(cole.api.respondOffer(sent.id, true))).toBe('not_found');
      expect((await cole.api.waiting()).offers).toEqual([]);
      await alma.api.cancelOffer(sent.id);
    });

    it('US-CLAIM-06: a refused offer is told to the owner who sent it, and a new offer clears it (ACT-R2-01)', async () => {
      const ray = await alma.api.createProfile({ name: 'Ray Rivera', label: 'Uncle Ray' });
      const sent = await alma.api.offerProfile(ray, bea.email, 'owner', true);
      expect((await alma.api.getProfile(ray)).lastOfferAnswer).toBeNull();
      await bea.api.respondOffer(sent.id, false);

      const told = await alma.api.getProfile(ray);
      expect(told.pendingOffer).toBeNull();
      expect(told.lastOfferAnswer).toEqual({ kind: 'owner', who: bea.email, decidedAt: expect.any(String) });
      // Nothing else about Bea, and she still can't open Ray.
      expect(Object.keys(told.lastOfferAnswer!).sort()).toEqual(['decidedAt', 'kind', 'who']);
      expect(await kind(bea.api.getProfile(ray))).toBe('not_found');

      const again = await alma.api.offerProfile(ray, cole.email, 'owner', true);
      expect((await alma.api.getProfile(ray)).lastOfferAnswer).toBeNull();
      await alma.api.cancelOffer(again.id);
      expect((await alma.api.getProfile(ray)).lastOfferAnswer).toBeNull();
    });

    it('US-CLAIM-06: a refused hand-over and a refused helper ask are each told, neither hiding the other (consent/CR-1)', async () => {
      const aunt = await alma.api.createProfile({ name: 'Dev Rivera', label: 'Cousin Dev' });
      const handOver = await alma.api.offerProfile(aunt, bea.email, 'owner', true);
      await bea.api.respondOffer(handOver.id, false);
      await alma.api.grantManager(aunt, cole.email);
      const [ask] = (await cole.api.waiting()).offers.filter((o) => o.profileId === aunt);
      await cole.api.respondOffer(ask.id, false);

      const told = await alma.api.getProfile(aunt);
      expect(told.lastOfferAnswer).toEqual({ kind: 'owner', who: bea.email, decidedAt: expect.any(String) });
      expect(told.lastHelperAnswer).toEqual({ kind: 'manager', who: cole.email, decidedAt: expect.any(String) });
      // Only the owner who asked is told.
      await alma.api.grantManager(aunt, bea.email);
      await acceptOffer(bea, aunt);
      expect(await bea.api.getProfile(aunt)).toMatchObject({ lastOfferAnswer: null, lastHelperAnswer: null });
    });
  });

  describe('requests', () => {
    it('US-MANAGE-01: someone a story was shared with asks to help look after a person in it; the owner approves (was REQ-01)', async () => {
      const gramps = await alma.api.createProfile({ name: 'Otto Hale', label: 'Grandpa' });
      const id = await story(alma, alma.selfId, `${tok('Grandpa', gramps)} kept bees.`, 'Bees');
      await alma.api.shareStory(id, cole.email);

      const rid = await cole.api.requestProfile(gramps, 'manage', '  I’m his godson.  ');
      expect(await refusal(cole.api.requestProfile(gramps, 'manage'))).toEqual({
        kind: 'invalid',
        message: "You've already asked. They haven't answered yet.",
      });
      const { requests } = await alma.api.waiting();
      expect(requests).toEqual([
        expect.objectContaining({ id: rid, kind: 'manage', profileId: gramps, profileName: 'Grandpa', fromName: 'Cole', note: 'I’m his godson.' }),
      ]);
      expect((await cole.api.waiting()).myRequests[0]).toMatchObject({ id: rid, status: 'pending' });

      await alma.api.respondRequest(rid, true);
      expect((await cole.api.getProfile(gramps)).role).toBe('manager');
      expect((await cole.api.waiting()).myRequests[0]).toMatchObject({ id: rid, status: 'approved' });
      expect((await alma.api.waiting()).requests).toEqual([]);
    });

    it('US-MANAGE-01: once the asker helps (they accepted an offer to help), their ask is closed and can no longer be approved (FN-16)', async () => {
      const otto = await alma.api.createProfile({ name: 'Otto Hale (asked twice)', label: 'Great-uncle Otto' });
      const id = await story(alma, alma.selfId, `${tok('Great-uncle Otto', otto)} fixed clocks.`, 'Clocks');
      await alma.api.shareStory(id, cole.email);
      const rid = await cole.api.requestProfile(otto, 'manage');

      await addHelper(alma, otto, cole);
      expect((await cole.api.getProfile(otto)).role).toBe('manager');
      expect((await cole.api.waiting()).myRequests.find((r) => r.id === rid)).toMatchObject({ status: 'approved' });
      expect((await alma.api.waiting()).requests.map((r) => r.id)).not.toContain(rid);
      expect(await refusal(alma.api.respondRequest(rid, true))).toEqual({ kind: 'invalid', message: 'This request has been answered.' });
      await alma.api.revokeManager(otto, cole.accountId);
    });

    it('US-CLAIM-07: "this is me": the owner approves and the profile becomes the asker’s own (was REQ-02)', async () => {
      const younger = await alma.api.createProfile({ name: 'Cole Hale', label: 'little Cole' });
      const id = await story(alma, alma.selfId, `${tok('little Cole', younger)} fell in the creek.`, 'Creek');
      await alma.api.shareStory(id, cole.email);
      const oldSelf = cole.selfId;

      const rid = await cole.api.requestProfile(younger, 'claim', 'That’s me as a kid!');
      await alma.api.respondRequest(rid, true);
      const me = await cole.api.me();
      expect(me?.selfProfileId).toBe(younger);
      expect(await cole.api.getProfile(younger)).toMatchObject({ role: 'owner', isSelf: true });
      // His bare sign-up profile is gone, not left behind as a duplicate.
      expect(await kind(cole.api.getProfile(oldSelf))).toBe('not_found');
      expect((await alma.api.getProfile(younger)).role).toBe('manager');
      cole.selfId = younger;
    });

    it('US-PRIVACY-01: asking needs a story you can see; strangers learn nothing, and asks can be declined or withdrawn (was REQ-03)', async () => {
      const hidden = await alma.api.createProfile({ name: 'Secret Hale' });
      expect(await refusal(bea.api.requestProfile(hidden, 'manage'))).toEqual({ kind: 'not_found', message: "This person isn't available." });

      const mira = await alma.api.createProfile({ name: 'Mira Hale' });
      const id = await story(alma, alma.selfId, `${tok('Mira', mira)} hummed.`, 'Hum');
      await alma.api.shareStory(id, bea.email);
      const declined = await bea.api.requestProfile(mira, 'manage');
      expect(await kind(cole.api.respondRequest(declined, true))).toBe('not_found');
      await alma.api.respondRequest(declined, false);
      expect(await kind(bea.api.getProfile(mira))).toBe('not_found');

      const withdrawn = await bea.api.requestProfile(mira, 'manage');
      await bea.api.withdrawRequest(withdrawn);
      expect((await alma.api.waiting()).requests).toEqual([]);
      expect(await refusal(alma.api.respondRequest(withdrawn, true))).toEqual({ kind: 'invalid', message: 'This request has been answered.' });
    });

    it('US-NOTIF-02: a declined request names the person, by the name the asker saw (FN-R2-01)', async () => {
      const june = await alma.api.createProfile({ name: 'June Rivera', label: 'Gran' });
      const id = await story(alma, alma.selfId, `${tok('Gran', june)} grew tomatoes.`, 'Tomatoes');
      await alma.api.shareStory(id, bea.email);
      const rid = await bea.api.requestProfile(june, 'manage');
      expect((await bea.api.waiting()).myRequests.find((r) => r.id === rid)).toMatchObject({ status: 'pending', profileName: 'June Rivera' });

      await alma.api.respondRequest(rid, false);
      // Alma's own name for her ("Gran") stays Alma's; Bea can't open the page, but the answer still names June.
      expect(await kind(bea.api.getProfile(june))).toBe('not_found');
      expect((await bea.api.waiting()).myRequests.find((r) => r.id === rid)).toMatchObject({ status: 'declined', profileName: 'June Rivera' });
      // Only the asker's own requests carry names.
      expect((await cole.api.waiting()).myRequests.map((r) => r.id)).not.toContain(rid);
    });

    it('US-CLAIM-08: "this is me" is refused for someone whose own profile already has stories (merging is not built) (was REQ-04)', async () => {
      const lookalike = await alma.api.createProfile({ name: 'Bea Hale' });
      const id = await story(alma, alma.selfId, `${tok('Bea', lookalike)} won the race.`, 'Race');
      await alma.api.shareStory(id, bea.email);
      // Bea already has a story on her own profile.
      const told = await bea.api.createProfile({ name: 'Pip' });
      await story(bea, bea.selfId, `${tok('Pip', told)} barked.`, 'Bark');

      const rid = await bea.api.requestProfile(lookalike, 'claim');
      expect(await refusal(alma.api.respondRequest(rid, true))).toEqual({
        kind: 'invalid',
        // Said to Alma, so nothing about what is on Bea's own page.
        message: "They already have a page of their own that can't be joined with this one yet.",
      });
      expect((await alma.api.getProfile(lookalike)).role).toBe('owner');

      // ACT-12: an offer saying "this is you" tells Bea's app it can't be accepted yet, so it can say so instead of a button that fails.
      const sent = await alma.api.offerProfile(lookalike, bea.email, 'claim', true);
      expect((await bea.api.waiting()).offers.find((o) => o.id === sent.id)).toMatchObject({ kind: 'claim', selfHasStories: true });
      expect((await cole.api.waiting()).offers.every((o) => !o.selfHasStories)).toBe(true);
      expect(await refusal(bea.api.respondOffer(sent.id, true))).toEqual({
        kind: 'invalid',
        message: "Your own profile already has stories. Joining two profiles into one isn't possible yet.",
      });
      await alma.api.cancelOffer(sent.id);
    });
  });
});
