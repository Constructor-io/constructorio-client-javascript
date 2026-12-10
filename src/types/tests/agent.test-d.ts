import { expectAssignable, expectNotAssignable, expectType } from 'tsd';
import Agent, {
  AgentInsightsResponse,
  AgentInsightsEvent,
  AgentInsightsListingPageContextResponse,
  AgentInsightsRequestContext,
  AgentInsightsRequestScopedOffer,
  IAgentInsightsChatParameters,
  IAgentInsightsSearchParameters,
  IAgentInsightsQnaParameters,
  IAgentInsightsQnaZeroStateParameters,
  IAgentInsightsRecommendationsParameters,
  IAgentInsightsQueryRefinementParameters,
} from '../agent';

declare const agent: Agent;

expectAssignable<AgentInsightsResponse>({
  result_id: '9a4f1c2e-1b7d-4c8e-9f3a-2d5e6b7c8a90',
  thread_id: 't-123',
  status: 'complete',
  message: 'Here are some waterproof jackets you might like.',
  route: 'product_search',
  item_results: [
    {
      result_id: 'r-1',
      title: 'Waterproof jackets',
      text: 'Lightweight options for rainy days',
      request: {
        type: 'search',
        params: { query: 'waterproof jacket' },
      },
      response: {
        result_id: 'r-1',
        results: [
          {
            value: 'Rain Shell',
            data: {
              id: 'i1',
              url: 'https://example.com/i1',
              image_url: 'https://example.com/i1.jpg',
            },
          },
        ],
        facets: [
          {
            display_name: 'Color',
            name: 'color',
            type: 'multiple',
            hidden: false,
            data: {},
            options: [],
          },
        ],
      },
      listing: {
        page_context: { page_type: 'plp', search_term: 'jackets' },
        added: [{ name: 'color', value: ['white'] }],
        removed: [{ name: 'price', range: [10, 50] }],
      },
    },
  ],
  article_references: [
    {
      source: 'https://example.com/blog/rain-gear',
      title: 'Choosing rain gear',
      image_url: 'https://example.com/blog.jpg',
      abstract: 'A guide to picking rain gear',
    },
  ],
  images: [{ item_id: 'i1', image_url: 'https://example.com/i1.jpg' }],
  recipes: [
    {
      recipe_title: 'Pancakes',
      prep_time_minutes: 10,
      cook_time_minutes: 15,
      number_of_servings: 4,
      ingredients: ['flour', 'milk', 'eggs'],
      steps: ['Mix', 'Cook'],
      text: 'Simple pancakes',
    },
  ],
  follow_up_refinement: {
    question: 'Which color do you prefer?',
    options: ['White', 'Black'],
    choices: [{ label: 'White', filter: { name: 'color', value: ['white'] } }],
  },
});

expectAssignable<AgentInsightsEvent[]>([
  {
    event: 'start',
    data: {
      result_id: 'r-1',
      thread_id: 't-123',
      request: {
        mode: 'chat',
        page_context: { page_type: 'home' },
      },
    },
  },
  {
    event: 'message',
    data: { result_id: 'r-1', text: 'Here are some jackets', route: 'product_search' },
  },
  {
    event: 'item_results',
    data: {
      result_id: 'r-1',
      title: 'Waterproof jackets',
      request: { type: 'search' },
      response: { results: [{ value: 'Rain Shell', data: { id: 'i1' } }] },
    },
  },
  {
    event: 'article_reference',
    data: {
      result_id: 'r-1',
      source: 'https://example.com/blog/rain-gear',
      title: 'Choosing rain gear',
    },
  },
  {
    event: 'follow_up_refinement',
    data: {
      result_id: 'r-1',
      question: 'Which color?',
      choices: [{ label: 'White', filter: { name: 'color', value: ['white'] } }],
    },
  },
  {
    event: 'image_meta',
    data: { result_id: 'r-1', item_id: 'i1', image_url: 'https://example.com/i1.jpg' },
  },
  {
    event: 'recipe_info',
    data: {
      result_id: 'r-1',
      recipe_title: 'Pancakes',
      prep_time_minutes: 10,
      cook_time_minutes: 15,
      ingredients: ['flour', 'milk', 'eggs'],
    },
  },
  {
    event: 'recipe_instructions',
    data: { result_id: 'r-1', steps: ['Mix', 'Cook'] },
  },
  { event: 'ping', data: {} },
  {
    event: 'server_error',
    data: { result_id: 'r-1', status_code: 500, message: 'Internal error' },
  },
  { event: 'end', data: { result_id: 'r-1' } },
]);

/* ---------- getChatInsights ---------- */

expectAssignable<IAgentInsightsChatParameters>({
  shopperInput: 'waterproof jacket',
  domain: 'shopping',
  pageContext: { pageType: 'home' },
});

// domain is required
expectNotAssignable<IAgentInsightsChatParameters>({
  shopperInput: 'waterproof jacket',
  pageContext: { pageType: 'home' },
});

expectType<Promise<ReadableStream<AgentInsightsEvent>>>(
  agent.getChatInsights({ shopperInput: 'x', domain: 'shopping', pageContext: { pageType: 'home' } }),
);

expectType<Promise<AgentInsightsResponse>>(
  agent.getChatInsights(
    { shopperInput: 'x', domain: 'shopping', pageContext: { pageType: 'home' }, stream: false },
  ),
);

/* ---------- getSearchInsights ---------- */

expectAssignable<IAgentInsightsSearchParameters>({
  shopperInput: 'waterproof jacket',
  pageContext: { pageType: 'home' },
});

// shopperInput is required
expectNotAssignable<IAgentInsightsSearchParameters>({
  pageContext: { pageType: 'home' },
});

expectType<Promise<ReadableStream<AgentInsightsEvent>>>(
  agent.getSearchInsights({ shopperInput: 'x', pageContext: { pageType: 'home' } }),
);

expectType<Promise<AgentInsightsResponse>>(
  agent.getSearchInsights(
    { shopperInput: 'x', pageContext: { pageType: 'home' }, stream: false },
  ),
);

/* ---------- getQnaInsights ---------- */

expectAssignable<IAgentInsightsQnaParameters>({
  shopperInput: 'Is this waterproof?',
  pageContext: { pageType: 'pdp', itemId: '12345' },
});

// itemId is required
expectNotAssignable<IAgentInsightsQnaParameters>({
  shopperInput: 'Is this waterproof?',
  pageContext: { pageType: 'pdp' },
});

expectType<Promise<ReadableStream<AgentInsightsEvent>>>(
  agent.getQnaInsights({ shopperInput: 'x', pageContext: { pageType: 'pdp', itemId: '12345' } }),
);

expectType<Promise<AgentInsightsResponse>>(
  agent.getQnaInsights(
    { shopperInput: 'x', pageContext: { pageType: 'pdp', itemId: '12345' }, stream: false },
  ),
);

/* ---------- getQnaZeroStateInsights ---------- */

expectAssignable<IAgentInsightsQnaZeroStateParameters>({
  pageContext: { pageType: 'pdp', itemId: '12345' },
  numQuestions: 4,
});

// itemId is required
expectNotAssignable<IAgentInsightsQnaZeroStateParameters>({
  pageContext: { pageType: 'pdp' },
});

expectType<Promise<ReadableStream<AgentInsightsEvent>>>(
  agent.getQnaZeroStateInsights({ pageContext: { pageType: 'pdp', itemId: '12345' } }),
);

expectType<Promise<AgentInsightsResponse>>(
  agent.getQnaZeroStateInsights(
    { pageContext: { pageType: 'pdp', itemId: '12345' }, stream: false },
  ),
);

/* ---------- getRecommendationsInsights ---------- */

expectAssignable<IAgentInsightsRecommendationsParameters>({
  strategy: 'similar-items',
  pageContext: { pageType: 'pdp', itemId: '12345' },
});

// strategy is required
expectNotAssignable<IAgentInsightsRecommendationsParameters>({
  pageContext: { pageType: 'pdp', itemId: '12345' },
});

// itemId is required
expectNotAssignable<IAgentInsightsRecommendationsParameters>({
  strategy: 'similar-items',
  pageContext: { pageType: 'pdp' },
});

expectType<Promise<ReadableStream<AgentInsightsEvent>>>(
  agent.getRecommendationsInsights({
    strategy: 'similar-items',
    pageContext: { pageType: 'pdp', itemId: '12345' },
  }),
);

expectType<Promise<AgentInsightsResponse>>(
  agent.getRecommendationsInsights(
    { strategy: 'similar-items', pageContext: { pageType: 'pdp', itemId: '12345' }, stream: false },
  ),
);

/* ---------- getQueryRefinementInsights ---------- */

expectAssignable<IAgentInsightsQueryRefinementParameters>({
  pageContext: {
    pageType: 'plp',
    browseFilter: { name: 'group_id', value: 'jackets' },
  },
});

// only listing pages are accepted
expectNotAssignable<IAgentInsightsQueryRefinementParameters>({
  pageContext: { pageType: 'home' },
});

// browseFilter name must be group_id
expectNotAssignable<IAgentInsightsQueryRefinementParameters>({
  pageContext: {
    pageType: 'plp',
    browseFilter: { name: 'collection_id', value: 'summer' },
  },
});

expectType<Promise<ReadableStream<AgentInsightsEvent>>>(
  agent.getQueryRefinementInsights({ pageContext: { pageType: 'plp', searchTerm: 'jackets' } }),
);

expectType<Promise<AgentInsightsResponse>>(
  agent.getQueryRefinementInsights(
    { pageContext: { pageType: 'plp', searchTerm: 'jackets' }, stream: false },
  ),
);

// The listing page_context in the response is snake_case
expectAssignable<AgentInsightsListingPageContextResponse>({
  page_type: 'plp',
  search_term: 'sneakers',
  browse_filter: { name: 'group_id', value: 'shoes' },
  filters: [{ name: 'color', value: ['white'] }],
});

// camelCase request keys are not accepted
expectNotAssignable<AgentInsightsListingPageContextResponse>({
  pageType: 'plp',
  searchTerm: 'sneakers',
});

// only listing pages are returned
expectNotAssignable<AgentInsightsListingPageContextResponse>({ page_type: 'home' } as const);

// Narrowing by event name gives the declared data type, not `any`
declare const insightsEvent: AgentInsightsEvent;

if (insightsEvent.event === 'message') {
  expectType<string>(insightsEvent.data.text);
}

if (insightsEvent.event === 'server_error') {
  expectType<number>(insightsEvent.data.status_code);
}

// Only known event names are part of the type
expectNotAssignable<AgentInsightsEvent>({ event: 'unknown_event', data: { result_id: 'r-1' } });

// A runtime boolean for stream gives either result
declare const streamAtRuntime: boolean;

expectType<Promise<ReadableStream<AgentInsightsEvent> | AgentInsightsResponse>>(
  agent.getChatInsights({
    shopperInput: 'x', domain: 'shopping', pageContext: { pageType: 'home' }, stream: streamAtRuntime,
  }),
);

// stream: true keeps the stream result
expectType<Promise<ReadableStream<AgentInsightsEvent>>>(
  agent.getChatInsights({
    shopperInput: 'x', domain: 'shopping', pageContext: { pageType: 'home' }, stream: true,
  }),
);

// Parameters typed at runtime, so either JSON / stream response is possible
const typedParameters: IAgentInsightsChatParameters = {
  shopperInput: 'x', domain: 'shopping', pageContext: { pageType: 'home' }, stream: false,
};

expectType<Promise<ReadableStream<AgentInsightsEvent> | AgentInsightsResponse>>(
  agent.getChatInsights(typedParameters),
);

/* ---------- requestContext ---------- */

expectAssignable<AgentInsightsRequestContext>({
  prices: [{
    itemId: 'i1', amount: '29.95', currency: 'AUD', expiresAt: '2026-12-01T00:00:00Z', source: 'integration',
  }],
  notes: 'Shopper is a VIP member.',
  offers: [
    {
      id: 'muk-30',
      itemId: 'i1',
      status: 'locked',
      unlock: 'membership',
      amount: '19.95',
      currency: 'AUD',
      expiresAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 'app-gift',
      itemId: 'i1',
      status: 'app_only',
      description: 'a free Toiletry Bag',
      expiresAt: '2026-12-01T00:00:00Z',
    },
  ],
  shopper: { loggedIn: true, membership: 'member' },
  store: { chosen: 'Downtown', nearest: ['Uptown'] },
});

// prices is optional
expectAssignable<AgentInsightsRequestContext>({ notes: 'Shopper is a VIP member.' });

// a locked offer needs unlock
const offerBase = { id: 'o1', itemId: 'i1', expiresAt: '2026-12-01T00:00:00Z' };
expectNotAssignable<AgentInsightsRequestScopedOffer>({ ...offerBase, status: 'locked', description: 'gift' } as const);

// an app_only offer does not take unlock
expectNotAssignable<AgentInsightsRequestScopedOffer>({
  ...offerBase, status: 'app_only', unlock: 'login', description: 'gift',
} as const);

// amount is sent together with currency
expectNotAssignable<AgentInsightsRequestScopedOffer>({ ...offerBase, status: 'app_only', amount: '10' } as const);

// description is required when there is no amount
expectNotAssignable<AgentInsightsRequestScopedOffer>({ ...offerBase, status: 'app_only' } as const);

// search and recommendations accept requestContext too
expectAssignable<IAgentInsightsSearchParameters>({
  shopperInput: 'jacket', pageContext: { pageType: 'home' }, requestContext: { store: { chosen: 'Uptown' } },
});

expectAssignable<IAgentInsightsRecommendationsParameters>({
  strategy: 'similar-items',
  pageContext: { pageType: 'pdp', itemId: 'i1' },
  requestContext: { shopper: { loggedIn: false } },
});
