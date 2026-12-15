import { expectAssignable, expectNotAssignable, expectType } from 'tsd';
import Agent, {
  AgentInsightsResponse,
  AgentInsightsEvent,
  IAgentInsightsChatParameters,
  IAgentInsightsSearchParameters,
  IAgentInsightsQnaParameters,
  IAgentInsightsQnaZeroStateParameters,
  IAgentInsightsRecommendationsParameters,
  IAgentInsightsQueryRefinementParameters,
  IAgentParameters,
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
  clarification_quiz: {
    quiz_id: '0b8f6a2c-3d4e-4f5a-8b6c-7d8e9f0a1b2c',
    questions: [
      {
        id: 'question_1',
        question: 'What do you want to make?',
        answer_type: 'multi_select',
        options: [{ id: 'option_1', label: 'Clothes' }, { id: 'option_2', label: 'Mending' }],
        allow_free_text: true,
      },
      {
        id: 'question_2',
        question: 'What would you like to spend?',
        answer_type: 'free_text',
        allow_free_text: false,
      },
    ],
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
    event: 'clarification_quiz',
    data: {
      result_id: 'r-1',
      thread_id: 't-123',
      quiz_id: '0b8f6a2c-3d4e-4f5a-8b6c-7d8e9f0a1b2c',
      questions: [
        {
          id: 'question_1',
          question: 'What do you want to make?',
          answer_type: 'multi_select',
          options: [{ id: 'option_1', label: 'Clothes' }, { id: 'option_2', label: 'Mending' }],
          allow_free_text: true,
        },
        {
          id: 'question_2',
          question: 'What would you like to spend?',
          answer_type: 'free_text',
          allow_free_text: false,
        },
      ],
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

/* ---------- Response: ReadableStream<AgentInsightsEvent> | AgentInsightsResponse ---------- */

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

/* ---------- Legacy getAgentResultsStream: requestContext ---------- */

expectAssignable<IAgentParameters>({
  domain: 'shopping',
  requestContext: {
    notes: 'Shopper rated every vanilla fragrance 1/5.',
    shopper: { loggedIn: true, membership: 'member' },
    store: { chosen: 'Downtown', nearest: ['Downtown', 'Uptown'] },
  },
});

// /v1/intent has no page item, so prices and offers are not accepted
expectNotAssignable<IAgentParameters>({
  domain: 'shopping',
  requestContext: {
    prices: [{
      itemId: 'i1', amount: '29.95', currency: 'USD', expiresAt: '2027-01-01T00:00:00Z', source: 'integration',
    }],
  },
});
