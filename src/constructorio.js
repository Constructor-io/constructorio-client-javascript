/* eslint-disable camelcase, no-unneeded-ternary, max-len, complexity */
const ConstructorioID = require('@constructor-io/constructorio-id');

// Modules
const Search = require('./modules/search');
const Browse = require('./modules/browse');
const Autocomplete = require('./modules/autocomplete');
const Recommendations = require('./modules/recommendations');
const Tracker = require('./modules/tracker');
const EventDispatcher = require('./utils/event-dispatcher');
const helpers = require('./utils/helpers');
const { default: packageVersion } = require('./version');
const Quizzes = require('./modules/quizzes');
const Agent = require('./modules/agent');
const Pia = require('./modules/pia');
const Assistant = require('./modules/assistant');

// Compute package version string
const computePackageVersion = () => {
  const versionPrefix = 'ciojs-client-';
  const versionModifiers = [];

  if (!helpers.canUseDOM()) {
    versionModifiers.push('domless');
  }

  if (typeof process !== 'undefined' && typeof process.env !== 'undefined' && process.env.BUNDLED) {
    versionModifiers.push('bundled');
  }

  return `${versionPrefix}${versionModifiers.join('-')}${versionModifiers.length ? '-' : ''}${packageVersion}`;
};

// Run the ID setup in a DOM context; client and session IDs passed by the caller take precedence
const resolveIds = ({ clientId, sessionId, idOptions }) => {
  let session_id;
  let client_id;

  if (helpers.canUseDOM()) {
    ({ session_id, client_id } = new ConstructorioID(idOptions || {}));
  }

  return { clientId: clientId || client_id, sessionId: sessionId || session_id };
};

/**
 * Class to instantiate the ConstructorIO client.
 */
class ConstructorIO {
  /**
   * @param {object} parameters - Parameters for client instantiation
   * @param {string} parameters.apiKey - Constructor.io API key
   * @param {string} [parameters.serviceUrl='https://ac.cnstrc.com'] - API URL endpoint
   * @param {boolean} [parameters.allowHttpServiceUrl=false] - Allow HTTP protocol in API URL endpoint
   * @param {string} [parameters.quizzesServiceUrl='https://quizzes.cnstrc.com'] - Quizzes API URL endpoint
   * @param {string} [parameters.agentServiceUrl='https://agent.cnstrc.com'] - AI Shopping Agent API URL endpoint
   * @param {string} [parameters.mediaServiceUrl='https://media-cnstrc.com'] - Media API URL endpoint
   * @param {string} [parameters.assistantServiceUrl='https://assistant.cnstrc.com'] - AI Shopping Assistant API URL endpoint @deprecated This parameter is deprecated and will be removed in a future version. Use parameters.agentServiceUrl instead.
   * @param {array} [parameters.segments] - User segments
   * @param {object} [parameters.testCells] - User test cells
   * @param {string} [parameters.clientId] - Client ID, defaults to value supplied by 'constructorio-id' module
   * @param {number} [parameters.sessionId] - Session ID, defaults to value supplied by 'constructorio-id' module
   * @param {string} [parameters.userId] - User ID
   * @param {function} [parameters.fetch] - If supplied, will be utilized for requests rather than default Fetch API
   * @param {number} [parameters.trackingSendDelay=250] - Amount of time to wait before sending tracking events (in ms)
   * @param {boolean} [parameters.sendReferrerWithTrackingEvents=true] - Indicates if the referrer is sent with tracking events
   * @param {boolean} [parameters.sendTrackingEvents=false] - Indicates if tracking events should be dispatched
   * @param {object} [parameters.idOptions] - Options object to be supplied to 'constructorio-id' module
   * @param {object} [parameters.eventDispatcher] - Options related to 'EventDispatcher' class
   * @param {boolean} [parameters.eventDispatcher.enabled=true] - Determine if events should be dispatched
   * @param {boolean} [parameters.eventDispatcher.waitForBeacon=true] - Wait for beacon before dispatching events
   * @param {object} [parameters.networkParameters] - Parameters relevant to network requests
   * @param {number} [parameters.networkParameters.timeout] - Request timeout (in milliseconds) - may be overridden within individual method calls
   * @param {string} [parameters.humanityCheckLocation='session'] - Storage location for the humanity check flag ('session' for sessionStorage, 'local' for localStorage)
   * @param {boolean} [parameters.useWindowParameters=false] - Indicates if window globals (cnstrc/cnstrcUserId/cnstrcTestCells/cnstrcUserSegments) should be used as fallback for userId, testCells, and segments
   * @param {string[]|null} [parameters.additionalTrackingKeys] - Additional API keys that each receive a duplicate of every tracking event. Events are always sent to the primary `apiKey` and, in addition, to every key in this array. Pass an empty array or `null` to stop sending events to additional keys.
   * @param {boolean} [parameters.consent=true] - Indicates if the user has given consent to behavioral tracking. When `false`, the client creates no client or session ID, writes no cookies or storage, and sends no tracking events. Requests send `s=1` and no `i` or `ui`; a `userId` or `sessionId` passed in is kept and sent once consent is given. Cookies and storage left by an earlier page view are kept, so a user who gives consent keeps their client ID and queued tracking events. To delete them, call `setClientOptions({ consent: false })`
   * @property {object} search - Interface to {@link module:search}
   * @property {object} browse - Interface to {@link module:browse}
   * @property {object} autocomplete - Interface to {@link module:autocomplete}
   * @property {object} recommendations - Interface to {@link module:recommendations}
   * @property {object} tracker - Interface to {@link module:tracker}
   * @property {object} quizzes - Interface to {@link module:quizzes}
   * @property {object} agent - Interface to {@link module:agent}
   * @property {object} agent.pia - Interface to {@link module:pia}
   * @property {object} assistant - Interface to {@link module:assistant} @deprecated This property is deprecated and will be removed in a future version. Use the agent property instead.
   * @returns {class}
   */
  constructor(options = {}) {
    const {
      apiKey,
      version: versionFromOptions,
      serviceUrl,
      allowHttpServiceUrl = false,
      quizzesServiceUrl,
      agentServiceUrl,
      assistantServiceUrl,
      mediaServiceUrl,
      segments,
      testCells,
      clientId,
      sessionId,
      userId,
      fetch: fetchFromOptions,
      trackingSendDelay,
      sendReferrerWithTrackingEvents,
      sendTrackingEvents,
      eventDispatcher,
      idOptions,
      beaconMode,
      networkParameters,
      humanityCheckLocation,
      useWindowParameters,
      additionalTrackingKeys,
    } = options;

    if (!apiKey || typeof apiKey !== 'string') {
      throw new Error('API key is a required parameter of type string');
    }

    const versionFromGlobal = typeof global !== 'undefined' && global.CLIENT_VERSION;

    if (!helpers.canUseDOM()) {
      // Validate session ID is provided
      if (!sessionId || typeof sessionId !== 'number') {
        throw new Error('sessionId is a required user parameter of type number');
      }

      // Validate client ID is provided
      if (!clientId || typeof clientId !== 'string') {
        throw new Error('clientId is a required user parameter of type string');
      }
    }

    // Without consent no IDs are created, stored or sent, and no tracking events are sent
    // - Data left by an earlier page view is kept, as sites often pass `consent: false` until their consent banner loads
    const hasConsent = helpers.hasConsent(options);
    const ids = hasConsent ? resolveIds({ clientId, sessionId, idOptions }) : {};
    const normalizedServiceUrl = serviceUrl && serviceUrl.replace(/\/$/, '');

    this.options = {
      apiKey,
      version: versionFromOptions || versionFromGlobal || computePackageVersion(),
      serviceUrl: helpers.addHTTPSToString(normalizedServiceUrl, allowHttpServiceUrl) || 'https://ac.cnstrc.com',
      allowHttpServiceUrl,
      quizzesServiceUrl: (quizzesServiceUrl && quizzesServiceUrl.replace(/\/$/, '')) || 'https://quizzes.cnstrc.com',
      agentServiceUrl: (agentServiceUrl && agentServiceUrl.replace(/\/$/, '')) || 'https://agent.cnstrc.com',
      assistantServiceUrl: (assistantServiceUrl && assistantServiceUrl.replace(/\/$/, '')) || 'https://assistant.cnstrc.com',
      mediaServiceUrl: (mediaServiceUrl && mediaServiceUrl.replace(/\/$/, '')) || 'https://media-cnstrc.com',
      sessionId: ids.sessionId,
      clientId: ids.clientId,
      userId,
      segments,
      testCells: helpers.toValidTestCells(testCells),
      fetch: fetchFromOptions || fetch,
      trackingSendDelay,
      sendTrackingEvents,
      sendReferrerWithTrackingEvents,
      eventDispatcher,
      beaconMode: (beaconMode === false) ? false : true, // Defaults to 'true',
      networkParameters: networkParameters || {},
      humanityCheckLocation: humanityCheckLocation || 'session',
      useWindowParameters: useWindowParameters === true,
      additionalTrackingKeys: helpers.toValidAdditionalTrackingKeys(additionalTrackingKeys, apiKey),
      consent: hasConsent,
    };

    // Values passed by the caller, saved for when `setClientOptions` changes `consent`
    // - `this.options` can't be used: it hides the IDs without consent, and never has `idOptions`
    this.idSources = { clientId, sessionId, idOptions };

    if (useWindowParameters === true) {
      helpers.applyWindowParameterGetters(this.options);
    }

    // Applied after the window getters, so a user ID from the window is also hidden without consent
    helpers.applyConsentGetters(this.options);

    // Expose global modules
    this.search = new Search(this.options);
    this.browse = new Browse(this.options);
    this.autocomplete = new Autocomplete(this.options);
    this.recommendations = new Recommendations(this.options);
    this.tracker = new Tracker(this.options);
    this.quizzes = new Quizzes(this.options);
    this.agent = new Agent(this.options);
    this.agent.pia = new Pia(this.options);
    this.assistant = new Assistant(this.options);

    // Dispatch initialization event
    new EventDispatcher(options.eventDispatcher).queue('instantiated', this.options);
  }

  /**
   * Sets the client options
   *
   * @param {object} options - Client options to update
   * @param {string} [options.apiKey] - Constructor.io API key
   * @param {array} [options.segments] - User segments
   * @param {object} [options.testCells] - User test cells
   * @param {number} [options.sessionId] - Session ID - Will only be set in DOM-less environments
   * @param {string} [options.userId] - User ID
   * @param {boolean} [options.sendTrackingEvents] - Indicates if tracking events should be dispatched
   * @param {string} [options.serviceUrl] - API URL endpoint (normalized to include an HTTPS protocol and strip a trailing slash)
   * @param {string[]|null} [options.additionalTrackingKeys] - Additional API keys that each receive a duplicate of every tracking event. Events are always sent to the primary `apiKey` and, in addition, to every key in this array. Pass an empty array or `null` to stop sending events to additional keys.
   * @param {boolean} [options.consent] - Indicates if the user has given consent to behavioral tracking. Setting it to `false` stops tracking events, makes requests send `s=1` and no `i` or `ui`, and deletes the cookies whose names start with `ConstructorioID_` and the localStorage and sessionStorage keys whose names start with `ConstructorioID_` or contain `_constructorio_`, plus the cookie and storage names set in `idOptions`, which drops queued tracking events. The data is deleted each time `false` is passed, even when consent is already `false`. All clients on the page share this data, while `consent` applies to this client only, so set it on each of them. Setting it to `true` creates the IDs again (a new client ID, if the old one was deleted, unless one was passed in) and sends the `userId` and DOM-less `sessionId` that were kept
   */
  setClientOptions(options) {
    if (Object.keys(options).length) {
      const { apiKey, segments, testCells, sessionId, userId, sendTrackingEvents, serviceUrl, additionalTrackingKeys, consent } = options;

      if (apiKey) {
        this.options.apiKey = apiKey;

        // If apiKey is updated, to re-validate the additionalTrackingKeys to ensure they are still valid
        this.options.additionalTrackingKeys = helpers.toValidAdditionalTrackingKeys(
          this.options.additionalTrackingKeys,
          apiKey,
        );
      }

      if (segments) {
        this.options.segments = segments;
      }

      if (testCells) {
        this.options.testCells = helpers.toValidTestCells(testCells);
      }

      if (typeof sendTrackingEvents === 'boolean') {
        this.options.sendTrackingEvents = sendTrackingEvents;
        this.tracker.requests.sendTrackingEvents = sendTrackingEvents;
      }

      // Also kept in `idSources`, so it is used again when consent is given
      if (sessionId && !helpers.canUseDOM()) {
        this.idSources.sessionId = sessionId;
        this.options.sessionId = sessionId;
      }

      if ('userId' in options) {
        this.options.userId = userId;
      }

      if (typeof serviceUrl === 'string' && serviceUrl.length) {
        const normalizedServiceUrl = serviceUrl.replace(/\/$/, '');
        const formattedServiceUrl = helpers.addHTTPSToString(normalizedServiceUrl, this.options.allowHttpServiceUrl);
        this.options.serviceUrl = formattedServiceUrl || this.options.serviceUrl;
      }

      if (Array.isArray(additionalTrackingKeys) || additionalTrackingKeys === null) {
        this.options.additionalTrackingKeys = helpers.toValidAdditionalTrackingKeys(
          additionalTrackingKeys,
          this.options.apiKey,
        );
      }

      if (typeof consent === 'boolean' && consent !== this.options.consent) {
        const ids = consent ? resolveIds(this.idSources) : {};

        this.options.consent = consent;
        this.options.clientId = ids.clientId;
        this.options.sessionId = ids.sessionId;

        if (consent) {
          this.tracker.requests.start();
        }
      }

      // Deleted on every `false`, as that is how a site applies a denied consent on page load
      if (consent === false) {
        helpers.clearConstructorioData(this.idSources.idOptions);
      }
    }
  }
}

// Exposed for testing
ConstructorIO.Tracker = Tracker;

// Expose on window object if available
if (helpers.canUseDOM()) {
  window.ConstructorioClient = ConstructorIO;
}

module.exports = ConstructorIO;
