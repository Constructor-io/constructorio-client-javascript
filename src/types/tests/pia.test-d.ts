import { expectAssignable, expectNotAssignable } from 'tsd';
import { PiaAnswerResultsParameters, PiaSuggestedQuestionsParameters } from '../pia';

expectAssignable<PiaAnswerResultsParameters>({
  variationId: 'v1',
  requestContext: {
    prices: [{
      itemId: 'i1', amount: '29.95', currency: 'USD', expiresAt: '2027-01-01T00:00:00Z', source: 'integration',
    }],
    notes: 'Shopper rated every vanilla fragrance 1/5.',
    offers: [{
      id: 'app-gift', itemId: 'i1', status: 'app_only', description: 'A free gift', expiresAt: '2027-01-01T00:00:00Z',
    }],
    shopper: { loggedIn: false },
    store: { chosen: 'Downtown' },
  },
});

// The suggested-questions endpoint does not read request_context
expectNotAssignable<PiaSuggestedQuestionsParameters>({
  requestContext: { notes: 'Shopper rated every vanilla fragrance 1/5.' },
});
