/* eslint-disable object-curly-newline, no-underscore-dangle */
const EventDispatcher = require('../utils/event-dispatcher');
const helpers = require('../utils/helpers');

// Create URL from supplied itemId and parameters
function createPiaUrl(itemId, parameters, options, questionPath) {
  const {
    apiKey,
    clientId,
    sessionId,
    segments,
    userId,
    version,
    agentServiceUrl,
    assistantServiceUrl,
  } = options;
  const serviceUrl = agentServiceUrl || assistantServiceUrl;
  let queryParams = { c: version };

  queryParams.key = apiKey;
  queryParams.i = clientId;
  queryParams.s = sessionId;

  // Validate item id is provided
  if (!itemId || typeof itemId !== 'string') {
    throw new Error('itemId is a required parameter of type string');
  }

  queryParams.item_id = itemId;

  // Pull user segments from options
  if (segments && segments.length) {
    queryParams.us = segments;
  }

  // Pull user id from options and ensure string
  if (userId) {
    queryParams.ui = String(userId);
  }

  if (parameters) {
    const {
      threadId,
      variationId,
      numResults,
      preFilterExpression,
      guard,
      fmtOptions,
      requestContext,
    } = parameters;

    if (threadId) {
      queryParams.thread_id = threadId;
    }

    if (variationId) {
      queryParams.variation_id = variationId;
    }

    if (!helpers.isNil(numResults)) {
      queryParams.num_results = numResults;
    }

    if (preFilterExpression) {
      queryParams.pre_filter_expression = JSON.stringify(preFilterExpression);
    }

    if (!helpers.isNil(guard)) {
      queryParams.guard = guard;
    }

    if (fmtOptions) {
      queryParams.fmt_options = fmtOptions;
    }

    if (requestContext) {
      queryParams.request_context = JSON.stringify(helpers.toRequestContextPayload(requestContext));
    }
  }

  queryParams._dt = Date.now();
  queryParams = helpers.cleanParams(queryParams);

  const queryString = helpers.stringify(queryParams);

  return `${serviceUrl}/v1/item_questions${questionPath}?${queryString}`;
}

/**
 * Interface to Product Insights Agent (PIA) related API calls
 *
 * @module pia
 * @inner
 * @returns {object}
 */
class Pia {
  constructor(options) {
    this.options = options || {};
    this.eventDispatcher = new EventDispatcher(options.eventDispatcher);
  }

  /**
   * Retrieve suggested questions for an item
   *
   * @deprecated Use agent.getQnaZeroStateInsights instead.
   * @function getSuggestedQuestions
   * @description Retrieve suggested questions for a product from Constructor.io API
   * @param {string} itemId - The identifier of the item
   * @param {object} [parameters] - Additional parameters to refine result set
   * @param {string} [parameters.threadId] - Thread ID for conversation context (UUID)
   * @param {string} [parameters.variationId] - Variation ID of the item
   * @param {number} [parameters.numResults] - Number of suggested questions to return
   * @param {object} [parameters.preFilterExpression] - Faceting expression to scope results
   * @param {object} [networkParameters] - Parameters relevant to the network request
   * @param {number} [networkParameters.timeout] - Request timeout (in milliseconds)
   * @returns {Promise}
   * @example
   * constructorio.agent.pia.getSuggestedQuestions('item-123', {
   *    variationId: 'variation-456',
   *    numResults: 3,
   * });
   */
  getSuggestedQuestions(itemId, parameters, networkParameters = {}) {
    let requestUrl;
    const { fetch } = this.options;
    let signal;

    if (typeof AbortController === 'function') {
      const controller = new AbortController();

      signal = controller && controller.signal;

      helpers.applyNetworkTimeout(this.options, networkParameters, controller);
    }

    try {
      requestUrl = createPiaUrl(itemId, parameters, this.options, '');
    } catch (e) {
      return Promise.reject(e);
    }

    return fetch(requestUrl, { signal })
      .then(helpers.convertResponseToJson)
      .then((json) => {
        if (json.questions) {
          this.eventDispatcher.queue('pia.getSuggestedQuestions.completed', json);

          return json;
        }

        throw new Error('getSuggestedQuestions response data is malformed');
      });
  }

  /**
   * Retrieve an answer for a question about an item
   *
   * @deprecated Use agent.getQnaInsights instead.
   * @function getAnswerResults
   * @description Retrieve an answer to a product question from Constructor.io API
   * @param {string} itemId - The identifier of the item
   * @param {string} question - The question to ask about the item
   * @param {object} [parameters] - Additional parameters to refine result set
   * @param {string} [parameters.threadId] - Thread ID for conversation context (UUID)
   * @param {string} [parameters.variationId] - Variation ID of the item
   * @param {object} [parameters.preFilterExpression] - Faceting expression to scope results
   * @param {boolean} [parameters.guard] - Enable or disable moderation check
   * @param {object} [parameters.fmtOptions] - Response format options
   * @param {object} [parameters.requestContext] - Facts that apply to this request only, sent as JSON.
   *  Only accepted when enabled for the integration
   * @param {object[]} [parameters.requestContext.prices] - Up to one item-level and one variation-level price
   * @param {string} parameters.requestContext.prices[].itemId - Must equal itemId
   * @param {string} [parameters.requestContext.prices[].variationId] - Must equal parameters.variationId.
   *  Omit for an item-level price
   * @param {string} parameters.requestContext.prices[].amount - Decimal string greater than zero
   * @param {string} parameters.requestContext.prices[].currency - 3-letter currency code
   * @param {string} parameters.requestContext.prices[].expiresAt - ISO 8601 date-time
   * @param {string} parameters.requestContext.prices[].source - Who resolved the price: 'integration' or 'browser'
   * @param {string} [parameters.requestContext.prices[].reason] - Why the price applies
   * @param {string} [parameters.requestContext.notes] - Free-text facts about the shopper, page or session.
   *  At most 40 lines, and no personal data
   * @param {object[]} [parameters.requestContext.offers] - Up to 6 offers on the product that the shopper does
   *  not have yet
   * @param {string} parameters.requestContext.offers[].id - The storefront's ID for the offer
   * @param {string} parameters.requestContext.offers[].itemId - Must equal itemId
   * @param {string} [parameters.requestContext.offers[].variationId] - Must equal parameters.variationId.
   *  Omit for an item-level offer
   * @param {string} parameters.requestContext.offers[].status - Why the shopper does not have the offer yet:
   *  'locked' or 'app_only'
   * @param {string} [parameters.requestContext.offers[].unlock] - What unlocks a 'locked' offer: 'login' or
   *  'membership'. Required for 'locked', not allowed for 'app_only'
   * @param {string} [parameters.requestContext.offers[].amount] - The product's price under the offer.
   *  Sent together with currency
   * @param {string} [parameters.requestContext.offers[].currency] - 3-letter currency code
   * @param {string} [parameters.requestContext.offers[].description] - What the offer gives.
   *  Required when amount is not set
   * @param {string} parameters.requestContext.offers[].expiresAt - ISO 8601 date-time
   * @param {object} [parameters.requestContext.shopper] - The shopper's login and membership state
   * @param {boolean} [parameters.requestContext.shopper.loggedIn] - Whether the shopper is logged in
   * @param {string} [parameters.requestContext.shopper.membership] - 'member', 'non_member' or 'unknown'
   * @param {object} [parameters.requestContext.store] - The shopper's chosen and nearest stores
   * @param {string} [parameters.requestContext.store.chosen] - The store the shopper chose on the site
   * @param {string[]} [parameters.requestContext.store.nearest] - Up to 5 nearest stores, nearest first
   * @param {object} [networkParameters] - Parameters relevant to the network request
   * @param {number} [networkParameters.timeout] - Request timeout (in milliseconds)
   * @returns {Promise}
   * @example
   * constructorio.agent.pia.getAnswerResults('item-123', 'What material is this made of?', {
   *    threadId: '550e8400-e29b-41d4-a716-446655440000',
   * });
   */
  getAnswerResults(itemId, question, parameters, networkParameters = {}) {
    let requestUrl;
    const { fetch } = this.options;
    let signal;

    if (!question || typeof question !== 'string') {
      return Promise.reject(new Error('question is a required parameter of type string'));
    }

    if (typeof AbortController === 'function') {
      const controller = new AbortController();

      signal = controller && controller.signal;

      helpers.applyNetworkTimeout(this.options, networkParameters, controller);
    }

    try {
      const encodedQuestion = helpers.encodeURIComponentRFC3986(helpers.trimNonBreakingSpaces(question));
      requestUrl = createPiaUrl(itemId, parameters, this.options, `/${encodedQuestion}/answer`);
    } catch (e) {
      return Promise.reject(e);
    }

    return fetch(requestUrl, { signal })
      .then(helpers.convertResponseToJson)
      .then((json) => {
        if (json.qna_result_id) {
          this.eventDispatcher.queue('pia.getAnswerResults.completed', json);

          return json;
        }

        throw new Error('getAnswerResults response data is malformed');
      });
  }
}

module.exports = Pia;
