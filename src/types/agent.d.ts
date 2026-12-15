import {
  ConstructorClientOptions,
  FmtOptions,
  FilterExpression,
  Facet,
  Item,
  NetworkParameters,
} from '.';

export default Agent;

export interface IAgentParameters {
  domain: string;
  /** @deprecated Use numResultsPerEvent instead */
  numResultsPerPage?: number;
  filters?: Record<string, any>;
  threadId?: string;
  guard?: boolean;
  numResultsPerEvent?: number;
  numResultEvents?: number;
  qsParam?: Record<string, any>;
  preFilterExpression?: FilterExpression;
  fmtOptions?: Pick<FmtOptions, 'fields' | 'hidden_fields'>;
  /** Only accepted when enabled for the domain. `prices` and `offers` are not accepted by this endpoint */
  requestContext?: Omit<AgentInsightsRequestContext, 'prices' | 'offers'>;
}

export interface AgentEventTypes {
  START: 'start';
  GROUP: 'group';
  SEARCH_RESULT: 'search_result';
  ARTICLE_REFERENCE: 'article_reference';
  RECIPE_INFO: 'recipe_info';
  RECIPE_INSTRUCTIONS: 'recipe_instructions';
  SERVER_ERROR: 'server_error';
  IMAGE_META: 'image_meta';
  MESSAGE: 'message';
  FOLLOW_UP_QUESTIONS: 'follow_up_questions';
  FOLLOW_UP_REFINEMENT: 'follow_up_refinement';
  CLARIFICATION_QUIZ: 'clarification_quiz';
  END: 'end';
}

export interface FollowUpRefinementEventData {
  intent_result_id?: string;
  thread_id?: string;
  question: string;
  options: string[];
}

/* ---------- Agent Insights: Request Parameters ---------- */

/** Common fields shared by all Agent Insights methods */
export interface IAgentInsightsBaseParameters<TPageContext> {
  pageContext: TPageContext;
  threadId?: string;
  guard?: boolean;
  numResultEvents?: number;
  numResultsPerEvent?: number;
  qsParam?: Record<string, any>;
  fmtOptions?: FmtOptions;
  /** Stream the reply as events (default). Set to false for a single JSON response */
  stream?: boolean;
}

/** Parameters for agent.getChatInsights */
export interface IAgentInsightsChatParameters
  extends IAgentInsightsBaseParameters<AgentInsightsPageContext> {
  shopperInput: string;
  domain: string;
  /** Only accepted for domains where it is enabled */
  requestContext?: AgentInsightsRequestContext;
}

/** Parameters for agent.getSearchInsights */
export interface IAgentInsightsSearchParameters
  extends IAgentInsightsBaseParameters<AgentInsightsPageContext> {
  shopperInput: string;
  /** Only accepted for domains where it is enabled */
  requestContext?: AgentInsightsRequestContext;
}

/** Parameters for agent.getQnaInsights */
export interface IAgentInsightsQnaParameters
  extends IAgentInsightsBaseParameters<AgentInsightsItemPageContext> {
  shopperInput: string;
  /** Only accepted for domains where it is enabled */
  requestContext?: AgentInsightsRequestContext;
}

/**
 * Parameters for agent.getQnaZeroStateInsights.
 */
// The zero-state endpoint accepts none of the shared query params, and shopperInput/requestContext don't apply.
export interface IAgentInsightsQnaZeroStateParameters {
  pageContext: AgentInsightsItemPageContext;
  numQuestions?: number;
  /** Stream the questions as events (default). Set to false for a single JSON response */
  stream?: boolean;
}

/** Parameters for agent.getRecommendationsInsights */
export interface IAgentInsightsRecommendationsParameters
  extends IAgentInsightsBaseParameters<AgentInsightsItemPageContext> {
  shopperInput?: string;
  /** ID of a routing rule configured on the index key, not a recommendations pod ID */
  strategy: string;
  /** Shown when the set is the non-personalized default */
  defaultTitle?: string;
  /** Only accepted for domains where it is enabled */
  requestContext?: AgentInsightsRequestContext;
}

/** Parameters for agent.getQueryRefinementInsights */
export interface IAgentInsightsQueryRefinementParameters
  extends IAgentInsightsBaseParameters<AgentInsightsListingPageContext> {
  /** Leave out on page load, and after a choice or filter change is applied */
  shopperInput?: string;
}

/* ---------- Agent Insights: Request Parameters - Page Context Types ---------- */

export type AgentInsightsPageType =
  | 'home'
  | 'plp'
  | 'pdp'
  | 'collection'
  | 'email_campaign'
  | 'cart';

export interface AgentInsightsFilterExpressionValue {
  name: string;
  value: string | number | boolean | Array<string | number | boolean>;
  range?: never;
  /** Only valid when used with `value` */
  match_type?: 'any' | 'all' | 'none';
}

export interface AgentInsightsFilterExpressionRange {
  name: string;
  range: Array<string | number | boolean>;
  value?: never;
  /** Not valid when used with `range` */
  match_type?: never;
}

/** `value` and `range` are mutually exclusive */
export type AgentInsightsFilterExpression =
  | AgentInsightsFilterExpressionValue
  | AgentInsightsFilterExpressionRange;

export interface AgentInsightsBasePageContext {
  pageType: AgentInsightsPageType;
  itemId?: string;
  /** Only valid when `itemId` is set */
  variationId?: string;
  /** Relevant for PLP pages with search context */
  searchTerm?: string;
  /** Used for PLP pages navigated via category tree or collection links */
  browseFilter?: {
    /** Typically `group_id` for category pages or `collection_id` for collections */
    name: string;
    value: string;
  };
  filters?: AgentInsightsFilterExpression[];
}

/** Used by chat and search */
export interface AgentInsightsPageContext extends AgentInsightsBasePageContext {
  /** Required when `pageType` is 'pdp' */
  itemId?: string;
}

/** Used by qna and recommendations, where an item ID is always required */
export interface AgentInsightsItemPageContext extends AgentInsightsBasePageContext {
  itemId: string;
}

/** Used by query_refinement, which only works on listing pages */
export interface AgentInsightsListingPageContext extends AgentInsightsBasePageContext {
  pageType: 'plp';
  browseFilter?: {
    /** Always `group_id`, collection and facet browse pages cannot be refined */
    name: 'group_id';
    value: string;
  };
}

/* ---------- Agent Insights: Request Parameters - Request Context Types ---------- */

export interface AgentInsightsRequestContext {
  /**
   * At most one item-level and one variation-level price. Requires the request's item
   * (`pageContext.itemId`, or `itemId` on `pia.getAnswerResults`)
   */
  prices?: [AgentInsightsRequestScopedPrice] | [AgentInsightsRequestScopedPrice, AgentInsightsRequestScopedPrice];
  /** Free-text facts about the shopper, page or session. At most 40 lines. */
  notes?: string;
  /**
   * Up to 6 offers on the request's item. Requires the request's item
   * (`pageContext.itemId`, or `itemId` on `pia.getAnswerResults`)
   */
  offers?: AgentInsightsRequestScopedOffer[];
  shopper?: AgentInsightsRequestShopperState;
  store?: AgentInsightsRequestStoreContext;
}

export interface AgentInsightsRequestScopedPrice {
  /** Must equal the request's item ID (`pageContext.itemId`, or `itemId` on `pia.getAnswerResults`) */
  itemId: string;
  /**
   * Must equal the request's variation ID
   * (`pageContext.variationId`, or `parameters.variationId` on `pia.getAnswerResults`); omit for an item-level price
   */
  variationId?: string;
  /** Decimal string greater than zero */
  amount: string;
  /** 3-letter currency code */
  currency: string;
  /** ISO 8601 date-time */
  expiresAt: string;
  /** Who resolved the price */
  source: 'integration' | 'browser';
  reason?: string;
}

export interface AgentInsightsRequestOfferBase {
  id: string;
  /** Must equal the request's item ID (`pageContext.itemId`, or `itemId` on `pia.getAnswerResults`) */
  itemId: string;
  /**
   * Must equal the request's variation ID
   * (`pageContext.variationId`, or `parameters.variationId` on `pia.getAnswerResults`); omit for an item-level offer
   */
  variationId?: string;
  /** ISO 8601 date-time. An expired offer is treated as absent */
  expiresAt: string;
}

/** `unlock` is required for 'status: locked', not allowed for 'status:app_only' */
type AgentInsightsRequestOfferStatus =
  | { status: 'locked'; unlock: 'login' | 'membership' }
  | { status: 'app_only'; unlock?: never };

/** `amount` and `currency` are sent together. `description` is required when there is no `amount` */
type AgentInsightsRequestOfferValue =
  | {amount: string; currency: string; description?: string }
  | { amount?: never; currency?: never; description: string };

/** An offer on the page's product that the shopper does not have yet */
export type AgentInsightsRequestScopedOffer =
  AgentInsightsRequestOfferBase & AgentInsightsRequestOfferStatus & AgentInsightsRequestOfferValue;

export interface AgentInsightsRequestShopperState {
  loggedIn?: boolean;
  /** Defaults to 'unknown' */
  membership?: 'member' | 'non_member' | 'unknown';
}

export interface AgentInsightsRequestStoreContext {
  chosen?: string;
  /** Up to 5 of the shopper's nearest stores, nearest first */
  nearest?: string[];
}

export interface AgentInsightsEventTypes {
  START: 'start';
  MESSAGE: 'message';
  ITEM_RESULTS: 'item_results';
  ARTICLE_REFERENCE: 'article_reference';
  FOLLOW_UP_REFINEMENT: 'follow_up_refinement';
  CLARIFICATION_QUIZ: 'clarification_quiz';
  IMAGE_META: 'image_meta';
  RECIPE_INFO: 'recipe_info';
  RECIPE_INSTRUCTIONS: 'recipe_instructions';
  PING: 'ping';
  SERVER_ERROR: 'server_error';
  END: 'end';
}

declare class Agent {
  constructor(options: ConstructorClientOptions);

  /**
   * @deprecated Event names of the legacy getAgentResultsStream.
   *  Use Agent.InsightsEventTypes with getChatInsights instead.
   */
  static EventTypes: AgentEventTypes;

  static InsightsEventTypes: AgentInsightsEventTypes;

  options: ConstructorClientOptions;

  /** @deprecated Use getChatInsights instead */
  getAgentResultsStream(
    intent: string,
    parameters?: IAgentParameters,
  ): ReadableStream;

  getChatInsights<TParameters extends IAgentInsightsChatParameters>(
    parameters: TParameters,
    networkParameters?: NetworkParameters,
  ): Promise<AgentInsightsResult<TParameters>>;

  getSearchInsights<TParameters extends IAgentInsightsSearchParameters>(
    parameters: TParameters,
    networkParameters?: NetworkParameters,
  ): Promise<AgentInsightsResult<TParameters>>;

  getQnaInsights<TParameters extends IAgentInsightsQnaParameters>(
    parameters: TParameters,
    networkParameters?: NetworkParameters,
  ): Promise<AgentInsightsResult<TParameters>>;

  getQnaZeroStateInsights<TParameters extends IAgentInsightsQnaZeroStateParameters>(
    parameters: TParameters,
    networkParameters?: NetworkParameters,
  ): Promise<AgentInsightsResult<TParameters>>;

  getRecommendationsInsights<TParameters extends IAgentInsightsRecommendationsParameters>(
    parameters: TParameters,
    networkParameters?: NetworkParameters,
  ): Promise<AgentInsightsResult<TParameters>>;

  getQueryRefinementInsights<TParameters extends IAgentInsightsQueryRefinementParameters>(
    parameters: TParameters,
    networkParameters?: NetworkParameters,
  ): Promise<AgentInsightsResult<TParameters>>;
}

/**
 * Result of a get*Insights method, response type based on the `stream` value in its parameters:
 * - true: a stream of events (default)
 * - false: one JSON response
 * - a boolean only known at runtime
 */
export type AgentInsightsResult<TParameters> =
  TParameters extends { stream: false } ? AgentInsightsResponse
    : TParameters extends { stream: true } ? ReadableStream<AgentInsightsEvent>
      : TParameters extends { stream?: boolean } ? ReadableStream<AgentInsightsEvent> | AgentInsightsResponse
        : ReadableStream<AgentInsightsEvent>;

/* ---------- Agent Insights: JSON Response ---------- */

export interface AgentInsightsResponse extends Record<string, any> {
  result_id: string;
  /** Only populated for conversational modes */
  thread_id?: string;
  status: 'complete' | 'partial';
  message?: string;
  route?: string;
  item_results?: AgentInsightsItemResults[];
  article_references?: AgentInsightsArticleReference[];
  images?: AgentInsightsImageMeta[];
  recipes?: AgentInsightsRecipe[];
  follow_up_refinement?: AgentInsightsFollowUpRefinement;
  /** Only for chat, when the agent asked a quiz before searching. A quiz turn has no `item_results` */
  clarification_quiz?: AgentInsightsClarificationQuiz;
}

export interface AgentInsightsRefinementChoice {
  label: string;
  /** `value` holds exactly one string */
  filter: { name: string; value: string[] };
}

export interface AgentInsightsFollowUpRefinement {
  question?: string;
  options?: string[];
  choices?: AgentInsightsRefinementChoice[];
}

export interface AgentInsightsItemResultsContent {
  title?: string;
  text?: string;
  request?: {
    type: 'search' | 'browse' | 'recommendations';
    ids?: string[];
    params?: Record<string, any>;
  };
  response: {
    result_id?: string;
    results?: Partial<Item>[];
    facets?: Facet[];
  };
  /** Only for query_refinement */
  listing?: {
    page_context: AgentInsightsListingPageContextResponse;
    /** Filters in `page_context` that the request did not carry */
    added: AgentInsightsFilterExpression[];
    /** Filters the request carried that `page_context` no longer has */
    removed: AgentInsightsFilterExpression[];
  };
}

/**
 * Same fields as AgentInsightsListingPageContext, but in snake_case as the API returns them.
 */
export interface AgentInsightsListingPageContextResponse {
  page_type: 'plp';
  item_id?: string;
  variation_id?: string;
  search_term?: string;
  browse_filter?: {
    name: 'group_id';
    value: string;
  };
  filters?: AgentInsightsFilterExpression[];
}

export interface AgentInsightsItemResults extends AgentInsightsItemResultsContent {
  result_id?: string;
}

export interface AgentInsightsArticleReference {
  source: string;
  title: string;
  image_url?: string;
  abstract?: string;
}

export interface AgentInsightsImageMeta {
  item_id: string;
  image_url: string;
}

export interface AgentInsightsRecipe {
  recipe_title: string;
  prep_time_minutes: number;
  cook_time_minutes: number;
  number_of_servings?: number;
  ingredients: string[];
  steps?: string[];
  text?: string;
}

export interface AgentInsightsClarificationQuiz {
  quiz_id: string;
  questions: AgentInsightsClarificationQuizQuestion[];
}

export interface AgentInsightsClarificationQuizQuestion {
  id: string;
  question: string;
  answer_type: 'single_select' | 'multi_select' | 'free_text';
  allow_free_text: boolean;
  options?: AgentInsightsClarificationQuizOption[];
}

export interface AgentInsightsClarificationQuizOption {
  id: string;
  label: string;
}

/* ---------- Agent Insights: Stream Event ---------- */

/**
 * Known stream events.
 */
export type AgentInsightsEvent =
  | { event: 'start'; data: AgentInsightsStartData }
  | { event: 'message'; data: AgentInsightsMessageData }
  | { event: 'item_results'; data: AgentInsightsItemResultsData }
  | { event: 'article_reference'; data: AgentInsightsArticleReferenceData }
  | { event: 'follow_up_refinement'; data: AgentInsightsFollowUpRefinementData }
  | { event: 'clarification_quiz'; data: AgentInsightsClarificationQuizData }
  | { event: 'image_meta'; data: AgentInsightsImageMetaData }
  | { event: 'recipe_info'; data: AgentInsightsRecipeInfoData }
  | { event: 'recipe_instructions'; data: AgentInsightsRecipeInstructionsData }
  | { event: 'ping'; data: AgentInsightsPingData }
  | { event: 'server_error'; data: AgentInsightsServerErrorData }
  | { event: 'end'; data: AgentInsightsEndData };

/** Fields shared by every event's data. The event name is on the event itself, not inside data */
export interface AgentInsightsEventBaseData extends Record<string, any> {
  result_id: string;
  /** Only for conversational modes */
  thread_id?: string;
}

export interface AgentInsightsStartData extends AgentInsightsEventBaseData {
  request: {
    mode: 'chat' | 'search' | 'qna' | 'recommendations' | 'query_refinement';
    page_context: Record<string, any>;
    zero_state?: true;
  };
}

export interface AgentInsightsMessageData extends AgentInsightsEventBaseData {
  text: string;
  route?: string;
}

export interface AgentInsightsItemResultsData
  extends AgentInsightsEventBaseData,
  AgentInsightsItemResultsContent {}

export interface AgentInsightsArticleReferenceData
  extends AgentInsightsEventBaseData,
  AgentInsightsArticleReference {}

export interface AgentInsightsFollowUpRefinementData
  extends AgentInsightsEventBaseData,
  AgentInsightsFollowUpRefinement {}

export interface AgentInsightsClarificationQuizData
  extends AgentInsightsEventBaseData,
  AgentInsightsClarificationQuiz {
  /** Always set on a quiz */
  thread_id: string;
}

export interface AgentInsightsImageMetaData
  extends AgentInsightsEventBaseData,
  AgentInsightsImageMeta {}

export interface AgentInsightsRecipeInfoData
  extends AgentInsightsEventBaseData,
  Omit<AgentInsightsRecipe, 'steps' | 'text'> {}

export interface AgentInsightsRecipeInstructionsData extends AgentInsightsEventBaseData {
  steps: string[];
  text?: string;
}

export interface AgentInsightsServerErrorData extends AgentInsightsEventBaseData {
  status_code: number;
  message: string;
}
/** Keep-alive event; its data carries no fields the caller needs */
export type AgentInsightsPingData = Record<string, any>;

export type AgentInsightsEndData = AgentInsightsEventBaseData;
