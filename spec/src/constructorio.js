/* eslint-disable no-unused-expressions, import/no-unresolved, no-new, import/extensions */
const dotenv = require('dotenv');
const chai = require('chai');
const chaiAsPromised = require('chai-as-promised');
const sinon = require('sinon');
const sinonChai = require('sinon-chai');
const qs = require('qs');
const helpers = require('../mocha.helpers');
const store = require('../../test/utils/store');
const jsdom = require('./utils/jsdom-global');
const { default: packageVersion } = require('../../test/version');
let ConstructorIO = require('../../test/constructorio');

chai.use(chaiAsPromised);
chai.use(sinonChai);
dotenv.config();

const validApiKey = 'testing';
const clientVersion = 'cio-mocha';
const bundled = process.env.BUNDLED === 'true';
const humanityStorageKey = '_constructorio_is_human';
const requestQueueStorageKey = '_constructorio_requests';
const purchaseStorageKey = '_constructorio_purchase_order_ids';
const bundledDescriptionSuffix = bundled ? ' - Bundled' : '';

// Assert an option on the client and every sub-module that shares its `options` reference.
// Uses `deep.equal` to enforce strict structural equality for objects and arrays.
const expectSharedOption = (instance, key, expectedValue) => {
  expect(instance.options).to.have.property(key).to.deep.equal(expectedValue);
  expect(instance.search.options).to.have.property(key).to.deep.equal(expectedValue);
  expect(instance.autocomplete.options).to.have.property(key).to.deep.equal(expectedValue);
  expect(instance.browse.options).to.have.property(key).to.deep.equal(expectedValue);
  expect(instance.recommendations.options).to.have.property(key).to.deep.equal(expectedValue);
  expect(instance.tracker.options).to.have.property(key).to.deep.equal(expectedValue);
  expect(instance.tracker.requests.options).to.have.property(key).to.deep.equal(expectedValue);
};

// One read request per module. `testCells` is false for the modules that send no test cells.
const readModuleRequests = [
  { name: 'search', testCells: true, send: (instance) => instance.search.getSearchResults('shoes') },
  { name: 'browse', testCells: true, send: (instance) => instance.browse.getBrowseResults('group_id', 'shoes') },
  { name: 'autocomplete', testCells: true, send: (instance) => instance.autocomplete.getAutocompleteResults('shoes') },
  { name: 'recommendations', testCells: true, send: (instance) => instance.recommendations.getRecommendations('pod-id') },
  { name: 'quizzes', testCells: false, send: (instance) => instance.quizzes.getQuizNextQuestion('quiz-id') },
  { name: 'pia', testCells: false, send: (instance) => instance.agent.pia.getSuggestedQuestions('item-id') },
  { name: 'agent', testCells: true, send: (instance) => instance.agent.getAgentResultsStream('shoes', { domain: 'shoes' }) },
  { name: 'assistant', testCells: true, send: (instance) => instance.assistant.getAssistantResultsStream('shoes', { domain: 'shoes' }) },
];

// Send one read request and return the query parameters of the URL it requested
const sendReadRequest = (instance, readModuleRequest, requestUrls) => {
  const result = readModuleRequest.send(instance);

  // The stubbed responses are not valid results, so the promise rejects; only the URL matters here
  if (result && typeof result.catch === 'function') {
    result.catch(() => {});
  }

  return qs.parse(requestUrls[requestUrls.length - 1].split('?')[1]);
};

const wait = (ms) => new Promise((resolve) => {
  setTimeout(resolve, ms);
});

// A `fetch` stub and an `EventSource` stand-in that record every requested URL
const stubRequests = () => {
  const requestUrls = [];
  const fetchStub = sinon.spy((url) => {
    requestUrls.push(url);

    return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
  });

  class FakeEventSource {
    constructor(url) {
      requestUrls.push(url);
    }

    // eslint-disable-next-line class-methods-use-this
    addEventListener() {}

    // eslint-disable-next-line class-methods-use-this
    close() {}
  }

  global.EventSource = FakeEventSource;

  if (typeof window !== 'undefined') {
    window.EventSource = FakeEventSource;
  }

  return { requestUrls, fetchStub };
};

const removeRequestStubs = () => {
  delete global.EventSource;

  if (typeof window !== 'undefined') {
    delete window.EventSource;
  }
};

describe(`ConstructorIO${bundledDescriptionSuffix}`, () => {
  const jsdomOptions = { url: 'http://localhost' };
  let cleanup;

  beforeEach(() => {
    cleanup = jsdom(jsdomOptions);
    global.CLIENT_VERSION = clientVersion;
    window.CLIENT_VERSION = clientVersion;

    if (bundled) {
      ConstructorIO = window.ConstructorioClient;
    }
  });

  afterEach(() => {
    delete global.CLIENT_VERSION;
    delete window.CLIENT_VERSION;
    cleanup();
  });

  it('Should return an instance when valid API key is provided', () => {
    const instance = new ConstructorIO({ apiKey: validApiKey });

    expect(instance).to.be.an('object');
    expect(instance).to.have.property('options').to.be.an('object');
    expect(instance.options).to.have.property('apiKey').to.equal(validApiKey);
    expect(instance.options).to.have.property('version').to.equal(clientVersion);
    expect(instance.options).to.have.property('serviceUrl');
    expect(instance.options).to.have.property('clientId');
    expect(instance.options).to.have.property('sessionId');
    expect(instance).to.have.property('search');
    expect(instance).to.have.property('browse');
    expect(instance).to.have.property('autocomplete');
    expect(instance).to.have.property('recommendations');
    expect(instance).to.have.property('tracker');
  });

  it('Should return an instance with custom options when valid API key is provided', () => {
    const clientId = 'client-id';
    const sessionId = 'session-id';
    const serviceUrl = 'https://constructor.io';
    const quizzesServiceUrl = 'http://quizzes.constructor.io';
    const version = 'custom-version';
    const networkParameters = { timeout: 5000 };
    const instance = new ConstructorIO({
      apiKey: validApiKey,
      clientId,
      sessionId,
      serviceUrl,
      quizzesServiceUrl,
      version,
      networkParameters,
    });

    expect(instance).to.be.an('object');
    expect(instance.options).to.have.property('clientId').to.equal(clientId);
    expect(instance.options).to.have.property('sessionId').to.equal(sessionId);
    expect(instance.options).to.have.property('serviceUrl').to.equal(serviceUrl);
    expect(instance.options).to.have.property('quizzesServiceUrl').to.equal(quizzesServiceUrl);
    expect(instance.options).to.have.property('version').to.equal(version);
    expect(instance.options).to.have.property('networkParameters').to.equal(networkParameters);
  });

  it('Should return an instance with correct serviceUrl when a http serviceUrl is passed', () => {
    const clientId = 'client-id';
    const sessionId = 'session-id';
    const serviceUrl = 'http://constructor.io';
    const instance = new ConstructorIO({
      apiKey: validApiKey,
      clientId,
      sessionId,
      serviceUrl,
    });

    expect(instance).to.be.an('object');
    expect(instance.options).to.have.property('serviceUrl').to.equal('https://constructor.io');
  });

  it('Should return an instance with correct serviceUrl when a http serviceUrl is passed and allowHttpServiceUrl is true', () => {
    const clientId = 'client-id';
    const sessionId = 'session-id';
    const serviceUrl = 'http://constructor.io';
    const instance = new ConstructorIO({
      apiKey: validApiKey,
      clientId,
      sessionId,
      serviceUrl,
      allowHttpServiceUrl: true,
    });

    expect(instance).to.be.an('object');
    expect(instance.options).to.have.property('serviceUrl').to.equal('http://constructor.io');
  });

  it('Should remove any trailing slashes from the serviceUrl', () => {
    const serviceUrl = 'https://constructor.io/';
    const instance = new ConstructorIO({
      apiKey: validApiKey,
      serviceUrl,
    });

    expect(instance).to.be.an('object');
    expect(instance.options).to.have.property('serviceUrl').to.equal('https://constructor.io');
  });

  it('Should remove any trailing slashes from the quizzesServiceUrl', () => {
    const quizzesServiceUrl = 'https://quizzes.cnstrc.com/';
    const instance = new ConstructorIO({
      apiKey: validApiKey,
      quizzesServiceUrl,
    });

    expect(instance).to.be.an('object');
    expect(instance.options).to.have.property('quizzesServiceUrl').to.equal('https://quizzes.cnstrc.com');
  });

  it('Should emit an event with options data', (done) => {
    const options = {
      apiKey: validApiKey,
      eventDispatcher: {
        waitForBeacon: false,
      },
    };
    const customEventSpy = sinon.spy(window, 'CustomEvent');
    const eventName = 'cio.client.instantiated';

    // Note: `CustomEvent` in Node context not containing `detail`, so checking arguments instead
    window.addEventListener(eventName, () => {
      const customEventSpyArgs = customEventSpy.getCall(0).args;
      const { detail: customEventDetails } = customEventSpyArgs[1];

      expect(customEventSpy).to.have.been.called;
      expect(customEventSpyArgs[0]).to.equal(eventName);
      expect(customEventDetails).to.be.an('object');
      expect(customEventDetails).to.have.property('apiKey').to.equal(options.apiKey);
      expect(customEventDetails).to.have.property('eventDispatcher').to.deep.equal(options.eventDispatcher);
      done();
    }, false);

    new ConstructorIO(options);
  });

  it('Should throw an error when invalid API key is provided', () => {
    expect(() => new ConstructorIO({ apiKey: 123456789 })).to.throw('API key is a required parameter of type string');
  });

  it('Should throw an error when no API key is provided', () => {
    expect(() => new ConstructorIO({ apiKey: null })).to.throw('API key is a required parameter of type string');
  });

  it('Should throw an error when no options are provided', () => {
    expect(() => new ConstructorIO()).to.throw('API key is a required parameter of type string');
  });

  // Tests for additionalTrackingKeys
  [
    { description: 'default to null when not provided', additionalTrackingKeys: undefined, expected: null },
    { description: 'filter out invalid entries', additionalTrackingKeys: ['valid-key', '', null, 123, 'another-valid-key'], expected: ['valid-key', 'another-valid-key'] },
    { description: 'deduplicate entries and remove the primary apiKey', additionalTrackingKeys: ['extra-key', validApiKey, 'extra-key'], expected: ['extra-key'] },
  ].forEach(({ description, additionalTrackingKeys, expected }) => {
    it(`Should sanitize additionalTrackingKeys: ${description}`, () => {
      const instance = new ConstructorIO({ apiKey: validApiKey, additionalTrackingKeys });

      expectSharedOption(instance, 'additionalTrackingKeys', expected);
    });
  });

  if (bundled) {
    it('Should have client version set appropriately without global set', () => {
      window.CLIENT_VERSION = null;

      const instance = new ConstructorIO({ apiKey: validApiKey });

      expect(instance).to.be.an('object');
      expect(instance.options.version).to.equal(`ciojs-client-bundled-${packageVersion}`);
    });
  } else {
    it('Should have client version set appropriately without global set', () => {
      global.CLIENT_VERSION = null;

      const instance = new ConstructorIO({ apiKey: validApiKey });

      expect(instance).to.be.an('object');
      expect(instance.options.version).to.equal(`ciojs-client-${packageVersion}`);
    });
  }

  describe('setClientOptions', () => {
    it('Should update the client options with new API key', () => {
      const newAPIKey = 'newAPIKey';
      const instance = new ConstructorIO({ apiKey: validApiKey });

      expect(instance.options).to.have.property('apiKey').to.equal(validApiKey);

      instance.setClientOptions({
        apiKey: newAPIKey,
      });

      expect(instance.options).to.have.property('apiKey').to.equal(newAPIKey);
    });

    it('Should update the options for modules with new API key', () => {
      const newAPIKey = 'newAPIKey';
      const instance = new ConstructorIO({ apiKey: validApiKey });

      expectSharedOption(instance, 'apiKey', validApiKey);

      instance.setClientOptions({
        apiKey: newAPIKey,
      });

      expectSharedOption(instance, 'apiKey', newAPIKey);
    });

    it('Should update the client options with new segments', () => {
      const oldSegments = ['old_segment_1', 'old_segment_2'];
      const newSegments = ['new_segment_1'];
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        segments: oldSegments,
      });

      expect(instance.options).to.have.property('segments').to.deep.equal(oldSegments);

      instance.setClientOptions({
        segments: newSegments,
      });

      expect(instance.options).to.have.property('segments').to.deep.equal(newSegments);
    });

    it('Should update the options for modules with new segments', () => {
      const oldSegments = ['old_segment_1', 'old_segment_2'];
      const newSegments = ['new_segment_1'];
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        segments: oldSegments,
      });

      expectSharedOption(instance, 'segments', oldSegments);

      instance.setClientOptions({
        segments: newSegments,
      });

      expectSharedOption(instance, 'segments', newSegments);
    });

    it('Should update the client options with new test cells', () => {
      const oldTestCells = {
        'old-cell-name-1': 'old-cell-value-1',
        'old-cell-name-2': 'old-cell-value-2',
      };
      const newTestCells = {
        'new-cell-name-1': 'new-cell-value-1',
      };
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        testCells: oldTestCells,
      });

      expect(instance.options).to.have.property('testCells').to.deep.equal(oldTestCells);

      instance.setClientOptions({
        testCells: newTestCells,
      });

      expect(instance.options).to.have.property('testCells').to.deep.equal(newTestCells);
    });

    it('Should filter out non-string testCell values in constructor', () => {
      const testCells = {
        valid: 'bar',
        nullVal: null,
        numVal: 123,
        objVal: { nested: 'value' },
        emptyStr: '',
        boolean: true,
      };
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        testCells,
      });

      expect(instance.options.testCells).to.deep.equal({ valid: 'bar' });
    });

    it('Should filter out non-string testCell values in setClientOptions', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        testCells: { initial: 'value' },
      });

      instance.setClientOptions({
        testCells: {
          valid: 'baz',
          nullVal: null,
          numVal: 42,
        },
      });

      expect(instance.options.testCells).to.deep.equal({ valid: 'baz' });
    });

    it('Should handle null testCells in constructor without error', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        testCells: null,
      });

      expect(instance.options.testCells).to.deep.equal({});
    });

    it('Should update the client options with new sendTrackingEvents value', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        sendTrackingEvents: true,
      });

      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);

      instance.setClientOptions({
        sendTrackingEvents: false,
      });

      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(false);
    });

    it('Should not update the client options with undefined sendTrackingEvents value', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        sendTrackingEvents: true,
      });

      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);

      instance.setClientOptions({});

      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);
    });

    it('Should not update the client options with null sendTrackingEvents value', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        sendTrackingEvents: true,
      });

      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);

      instance.setClientOptions({
        sendTrackingEvents: null,
      });

      // Should remain true because null is not a valid boolean
      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);
    });

    it('Should not update the client options with numeric sendTrackingEvents value', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        sendTrackingEvents: true,
      });

      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);

      instance.setClientOptions({
        sendTrackingEvents: 0,
      });

      // Should remain true because 0 is not a valid boolean
      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);

      instance.setClientOptions({
        sendTrackingEvents: 1,
      });

      // Should remain true because 1 is not a valid boolean
      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);
    });

    it('Should not update the client options with string sendTrackingEvents value', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        sendTrackingEvents: true,
      });

      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);

      instance.setClientOptions({
        sendTrackingEvents: 'false',
      });

      // Should remain true because string is not a valid boolean
      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);

      instance.setClientOptions({
        sendTrackingEvents: '',
      });

      // Should remain true because empty string is not a valid boolean
      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);
    });

    it('Should not update the client options with object sendTrackingEvents value', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        sendTrackingEvents: true,
      });

      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);

      instance.setClientOptions({
        sendTrackingEvents: {},
      });

      // Should remain true because object is not a valid boolean
      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);

      instance.setClientOptions({
        sendTrackingEvents: [],
      });

      // Should remain true because array is not a valid boolean
      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);
    });

    it('Should actually suppress tracking events when sendTrackingEvents is set to false', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('tracking/success'));
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        sendTrackingEvents: true,
        trackingSendDelay: 10,
        fetch: fetchSpy,
      });

      instance.tracker.trackSessionStart();

      // Wait for the first event to be queued
      setTimeout(() => {
        instance.setClientOptions({
          sendTrackingEvents: false,
        });

        expect(instance.options).to.have.property('sendTrackingEvents').to.equal(false);

        fetchSpy.resetHistory();
        instance.tracker.trackSessionStart();

        // Wait to verify no tracking event was sent
        setTimeout(() => {
          expect(fetchSpy).not.to.have.been.called;
          expect(instance.tracker.requests.sendTrackingEvents).to.equal(false);
          done();
        }, 100);
      }, 50);
    });

    it('Should propagate sendTrackingEvents update to tracker module', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        sendTrackingEvents: true,
      });

      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);
      expect(instance.tracker.options).to.have.property('sendTrackingEvents').to.equal(true);
      expect(instance.tracker.requests.sendTrackingEvents).to.equal(true);

      instance.setClientOptions({
        sendTrackingEvents: false,
      });

      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(false);
      expect(instance.tracker.options).to.have.property('sendTrackingEvents').to.equal(false);
      expect(instance.tracker.requests.sendTrackingEvents).to.equal(false);

      instance.setClientOptions({
        sendTrackingEvents: true,
      });

      expect(instance.options).to.have.property('sendTrackingEvents').to.equal(true);
      expect(instance.tracker.options).to.have.property('sendTrackingEvents').to.equal(true);
      expect(instance.tracker.requests.sendTrackingEvents).to.equal(true);
    });

    it('Should send event, disable and block event, re-enable and allow event', (done) => {
      helpers.clearStorage();
      store.session.set('_constructorio_is_human', true);

      const fetchSpy = sinon.spy(helpers.fetchForMock('tracking/success'));
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        sendTrackingEvents: true,
        trackingSendDelay: 10,
        fetch: fetchSpy,
      });

      instance.tracker.trackSessionStart();

      setTimeout(() => {
        expect(fetchSpy.callCount).to.be.at.least(1);

        instance.setClientOptions({
          sendTrackingEvents: false,
        });

        expect(instance.options.sendTrackingEvents).to.equal(false);
        expect(instance.tracker.requests.sendTrackingEvents).to.equal(false);

        fetchSpy.resetHistory();
        instance.tracker.trackSessionStart();

        setTimeout(() => {
          expect(fetchSpy).not.to.have.been.called;

          instance.setClientOptions({
            sendTrackingEvents: true,
          });

          expect(instance.options.sendTrackingEvents).to.equal(true);
          expect(instance.tracker.requests.sendTrackingEvents).to.equal(true);

          done();
        }, 100);
      }, 100);
    });

    it('Should update the options for modules with new test cells', () => {
      const oldTestCells = {
        'old-cell-name-1': 'old-cell-value-1',
        'old-cell-name-2': 'old-cell-value-2',
      };
      const newTestCells = {
        'new-cell-name-1': 'new-cell-value-1',
      };
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        testCells: oldTestCells,
      });

      expectSharedOption(instance, 'testCells', oldTestCells);

      instance.setClientOptions({
        testCells: newTestCells,
      });

      expectSharedOption(instance, 'testCells', newTestCells);
    });

    it('Should update the client options with a new user id', () => {
      const oldUserId = 'old_user_id';
      const newUserId = 'new_user_id';
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        userId: oldUserId,
      });

      expect(instance.options).to.have.property('userId').to.deep.equal(oldUserId);

      instance.setClientOptions({
        userId: newUserId,
      });

      expect(instance.options).to.have.property('userId').to.deep.equal(newUserId);
    });

    it('Should update the options for modules with a new user id', () => {
      const oldUserId = 'old_user_id';
      const newUserId = 'new_user_id';
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        userId: oldUserId,
      });

      expectSharedOption(instance, 'userId', oldUserId);

      instance.setClientOptions({
        userId: newUserId,
      });

      expectSharedOption(instance, 'userId', newUserId);
    });

    it('Should clear the user id in client options', () => {
      const oldUserId = 'old_user_id';
      const newUserId = null;
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        userId: oldUserId,
      });

      expect(instance.options).to.have.property('userId').to.deep.equal(oldUserId);

      instance.setClientOptions({
        userId: newUserId,
      });

      expect(instance.options).to.have.property('userId').to.deep.equal(newUserId);
    });

    it('Should clear the user id from the options of modules', () => {
      const oldUserId = 'old_user_id';
      const newUserId = null;
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        userId: oldUserId,
      });

      expectSharedOption(instance, 'userId', oldUserId);

      instance.setClientOptions({
        userId: newUserId,
      });

      expectSharedOption(instance, 'userId', newUserId);
    });

    it('Should not update the client options with new session id in a DOM context', () => {
      const oldSessionId = 1;
      const newSessionId = 2;
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        sessionId: oldSessionId,
      });

      expect(instance.options).to.have.property('sessionId').to.deep.equal(oldSessionId);

      instance.setClientOptions({
        sessionId: newSessionId,
      });

      expect(instance.options).to.have.property('sessionId').to.deep.equal(oldSessionId);
    });

    it('Should not update the options for modules with new session id in a DOM context', () => {
      const oldSessionId = 1;
      const newSessionId = 2;
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        sessionId: oldSessionId,
      });

      expectSharedOption(instance, 'sessionId', oldSessionId);

      instance.setClientOptions({
        sessionId: newSessionId,
      });

      expectSharedOption(instance, 'sessionId', oldSessionId);
    });

    it('Should update the client options with a new service url', () => {
      const newServiceUrl = 'https://new-service-url.cnstrc.com';
      const instance = new ConstructorIO({ apiKey: validApiKey });

      expect(instance.options).to.have.property('serviceUrl').to.equal('https://ac.cnstrc.com');

      instance.setClientOptions({
        serviceUrl: newServiceUrl,
      });

      expect(instance.options).to.have.property('serviceUrl').to.equal(newServiceUrl);
    });

    it('Should update the options for modules with a new service url', () => {
      const newServiceUrl = 'https://new-service-url.cnstrc.com';
      const instance = new ConstructorIO({ apiKey: validApiKey });

      expectSharedOption(instance, 'serviceUrl', 'https://ac.cnstrc.com');

      instance.setClientOptions({
        serviceUrl: newServiceUrl,
      });

      expectSharedOption(instance, 'serviceUrl', newServiceUrl);
    });

    it('Should not update the client options service url with a falsy value', () => {
      const originalServiceUrl = 'https://custom-service-url.cnstrc.com';
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        serviceUrl: originalServiceUrl,
      });

      expect(instance.options).to.have.property('serviceUrl').to.equal(originalServiceUrl);

      instance.setClientOptions({
        serviceUrl: '',
      });

      expect(instance.options).to.have.property('serviceUrl').to.equal(originalServiceUrl);

      instance.setClientOptions({
        serviceUrl: null,
      });

      expect(instance.options).to.have.property('serviceUrl').to.equal(originalServiceUrl);
    });

    it('Should prepend https to a service url without a protocol', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey });

      instance.setClientOptions({
        serviceUrl: 'new-service-url.cnstrc.com',
      });

      expect(instance.options).to.have.property('serviceUrl').to.equal('https://new-service-url.cnstrc.com');
    });

    it('Should strip a trailing slash from the service url', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey });

      instance.setClientOptions({
        serviceUrl: 'https://new-service-url.cnstrc.com/',
      });

      expect(instance.options).to.have.property('serviceUrl').to.equal('https://new-service-url.cnstrc.com');
    });

    it('Should upgrade an http service url to https by default', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey });

      instance.setClientOptions({
        serviceUrl: 'http://new-service-url.cnstrc.com',
      });

      expect(instance.options).to.have.property('serviceUrl').to.equal('https://new-service-url.cnstrc.com');
    });

    it('Should preserve an http service url when allowHttpServiceUrl is set', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        allowHttpServiceUrl: true,
      });

      instance.setClientOptions({
        serviceUrl: 'http://new-service-url.cnstrc.com',
      });

      expect(instance.options).to.have.property('serviceUrl').to.equal('http://new-service-url.cnstrc.com');
    });

    it('Should use additionalTrackingKeys updated via setClientOptions', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey });

      expectSharedOption(instance, 'additionalTrackingKeys', null);

      instance.setClientOptions({
        additionalTrackingKeys: ['extra-key-1', 'extra-key-2'],
      });

      expectSharedOption(instance, 'additionalTrackingKeys', ['extra-key-1', 'extra-key-2']);
    });

    it('Should clear additionalTrackingKeys when passing an empty array', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        additionalTrackingKeys: ['extra-key-1', 'extra-key-2'],
      });

      expectSharedOption(instance, 'additionalTrackingKeys', ['extra-key-1', 'extra-key-2']);

      instance.setClientOptions({ additionalTrackingKeys: [] });

      expectSharedOption(instance, 'additionalTrackingKeys', null);
    });

    it('Should clear additionalTrackingKeys when passing null', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        additionalTrackingKeys: ['extra-key-1', 'extra-key-2'],
      });

      expectSharedOption(instance, 'additionalTrackingKeys', ['extra-key-1', 'extra-key-2']);

      instance.setClientOptions({ additionalTrackingKeys: null });

      expectSharedOption(instance, 'additionalTrackingKeys', null);
    });

    it('Should re-validate additionalTrackingKeys if new apiKey is set via setClientOptions', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        additionalTrackingKeys: ['new-primary-key', 'extra-key'],
      });

      expectSharedOption(instance, 'additionalTrackingKeys', ['new-primary-key', 'extra-key']);

      instance.setClientOptions({
        apiKey: 'new-primary-key',
      });

      expectSharedOption(instance, 'apiKey', 'new-primary-key');
      expectSharedOption(instance, 'additionalTrackingKeys', ['extra-key']);
    });
  });

  describe('consent', () => {
    const queuedRequest = { url: 'https://ac.cnstrc.com/behavior?action=session_start', method: 'GET' };
    const callerOptions = {
      clientId: 'caller-client-id',
      sessionId: 7,
      userId: 'user-id',
      segments: ['segment-a'],
      testCells: { cell: 'cell-value' },
    };
    let requestUrls;
    let fetchStub;

    beforeEach(() => {
      ({ requestUrls, fetchStub } = stubRequests());
    });

    afterEach(() => {
      removeRequestStubs();
      sinon.restore();
      helpers.clearStorage();
    });

    it('Should default consent to true', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey });

      expectSharedOption(instance, 'consent', true);
    });

    [
      { description: 'false', consent: false, expected: false },
      { description: 'true', consent: true, expected: true },
      { description: 'the string "false"', consent: 'false', expected: true },
      { description: 'null', consent: null, expected: true },
      { description: '0', consent: 0, expected: true },
    ].forEach(({ description, consent, expected }) => {
      it(`Should set consent to ${expected} when ${description} is passed`, () => {
        const instance = new ConstructorIO({ apiKey: validApiKey, consent });

        expectSharedOption(instance, 'consent', expected);
      });
    });

    it('Should write the client ID cookie and set client and session IDs when consent is true', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey });

      expect(instance.options.clientId).to.be.a('string');
      expect(instance.options.sessionId).to.be.a('number');
      expect(document.cookie).to.include(`ConstructorioID_client_id=${instance.options.clientId}`);
    });

    it('Should not write the client ID cookie or session data to storage when consent is false', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey, consent: false });

      expect(document.cookie).to.equal('');
      expect(localStorage.length).to.equal(0);
      expect(sessionStorage.length).to.equal(0);
      expectSharedOption(instance, 'clientId', undefined);
      expectSharedOption(instance, 'sessionId', 1);
    });

    it('Should not read or write browser storage when consent is false', async () => {
      const storageCalls = ['getItem', 'setItem', 'removeItem'].map((method) => sinon.spy(window.Storage.prototype, method));
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        consent: false,
        sendTrackingEvents: true,
        trackingSendDelay: 1,
      });

      helpers.triggerResize();
      instance.tracker.trackSessionStart();
      instance.tracker.trackPurchase({ orderId: 'A-1001', items: [{ itemId: 'item-1' }], revenue: 10 });
      sendReadRequest(instance, readModuleRequests[0], requestUrls);
      await wait(50);

      storageCalls.forEach((storageCall) => expect(storageCall).to.not.have.been.called);
      expect(document.cookie).to.equal('');
    });

    readModuleRequests.forEach((readModuleRequest) => {
      const { name, testCells } = readModuleRequest;

      it(`Should send a session ID of 1 and no client or user ID but keep segments and test cells in ${name} requests when consent is false`, () => {
        const instance = new ConstructorIO({ apiKey: validApiKey, fetch: fetchStub, consent: false, ...callerOptions });
        const requestParams = sendReadRequest(instance, readModuleRequest, requestUrls);

        expect(requestParams).to.not.have.property('i');
        expect(requestParams).to.have.property('s').to.equal('1');
        expect(requestParams).to.not.have.property('ui');
        expect(requestParams).to.have.property('us').to.equal(callerOptions.segments[0]);

        if (testCells) {
          expect(requestParams).to.have.property('ef-cell').to.equal(callerOptions.testCells.cell);
        }
      });

      it(`Should send client, session and user IDs in ${name} requests after consent is set to true`, () => {
        const instance = new ConstructorIO({ apiKey: validApiKey, fetch: fetchStub, consent: false, userId: 'user-id' });

        instance.setClientOptions({ consent: true });

        const requestParams = sendReadRequest(instance, readModuleRequest, requestUrls);

        expect(instance.options.clientId).to.be.a('string');
        expect(requestParams).to.have.property('i').to.equal(instance.options.clientId);
        expect(requestParams).to.have.property('s').to.equal(instance.options.sessionId.toString());
        expect(requestParams).to.have.property('ui').to.equal('user-id');
      });

      it(`Should send a user ID set while consent is false in ${name} requests only after consent is set to true`, () => {
        const instance = new ConstructorIO({ apiKey: validApiKey, fetch: fetchStub, consent: false, userId: 'user-id' });

        instance.setClientOptions({ userId: 'new-user-id' });

        expect(sendReadRequest(instance, readModuleRequest, requestUrls)).to.not.have.property('ui');

        instance.setClientOptions({ consent: true });

        expect(sendReadRequest(instance, readModuleRequest, requestUrls)).to.have.property('ui').to.equal('new-user-id');
      });

      it(`Should send a session ID of 1 and no client or user ID in ${name} requests after consent is set to false`, () => {
        const instance = new ConstructorIO({ apiKey: validApiKey, fetch: fetchStub, userId: 'user-id' });

        expect(sendReadRequest(instance, readModuleRequest, requestUrls)).to.have.property('ui').to.equal('user-id');

        instance.setClientOptions({ consent: false });

        const requestParams = sendReadRequest(instance, readModuleRequest, requestUrls);

        expect(requestParams).to.not.have.property('i');
        expect(requestParams).to.have.property('s').to.equal('1');
        expect(requestParams).to.not.have.property('ui');
      });
    });

    it('Should not queue or send tracking events when consent is false, even with sendTrackingEvents true', async () => {
      store.session.set(humanityStorageKey, true);

      const { tracker } = new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        consent: false,
        sendTrackingEvents: true,
        trackingSendDelay: 1,
      });

      expect(tracker.trackSessionStart()).to.equal(true);
      await wait(50);

      expect(fetchStub).to.not.have.been.called;
      expect(store.local.get(requestQueueStorageKey)).to.equal(null);
    });

    it('Should keep but not send tracking events left in storage by an earlier page when consent is false', async () => {
      store.session.set(humanityStorageKey, true);
      store.local.set(requestQueueStorageKey, [queuedRequest]);

      new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        consent: false,
        sendTrackingEvents: true,
        trackingSendDelay: 1,
      });

      await wait(50);

      expect(fetchStub).to.not.have.been.called;
      expect(store.local.get(requestQueueStorageKey)).to.deep.equal([queuedRequest]);
    });

    it('Should not send tracking events left in storage when the page becomes visible again while consent is false', async () => {
      new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        consent: false,
        sendTrackingEvents: true,
        trackingSendDelay: 1,
      });

      // Written after construction, as another page of the site could do
      store.session.set(humanityStorageKey, true);
      store.local.set(requestQueueStorageKey, [queuedRequest]);

      const visibilityState = sinon.stub(document, 'visibilityState').value('hidden');

      window.dispatchEvent(new window.Event('visibilitychange'));
      visibilityState.value('visible');
      window.dispatchEvent(new window.Event('visibilitychange'));
      await wait(50);

      expect(fetchStub).to.not.have.been.called;
      expect(store.local.get(requestQueueStorageKey)).to.deep.equal([queuedRequest]);
    });

    it('Should not write the humanity check flag to storage when consent is false', () => {
      new ConstructorIO({ apiKey: validApiKey, consent: false, sendTrackingEvents: true });

      helpers.triggerResize();

      expect(store.session.get(humanityStorageKey)).to.equal(null);
      expect(sessionStorage.length).to.equal(0);
    });

    it('Should start the humanity check after consent is set to true', () => {
      // A short send delay, so the send this schedules does not run during a later test
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        consent: false,
        sendTrackingEvents: true,
        trackingSendDelay: 1,
      });

      instance.setClientOptions({ consent: true });
      helpers.triggerResize();

      expect(store.session.get(humanityStorageKey)).to.equal(true);
    });

    it('Should count a human event from before consent once consent is set to true', async () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        consent: false,
        sendTrackingEvents: true,
        trackingSendDelay: 1,
      });

      helpers.triggerResize();
      expect(store.session.get(humanityStorageKey)).to.equal(null);

      instance.setClientOptions({ consent: true });
      expect(store.session.get(humanityStorageKey)).to.equal(true);

      instance.tracker.trackSessionStart();
      await wait(50);

      expect(fetchStub).to.have.been.calledOnce;
    });

    it('Should not write the humanity check flag to storage after consent is set to false', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey });

      instance.setClientOptions({ consent: false });
      helpers.triggerResize();

      expect(store.session.get(humanityStorageKey)).to.equal(null);
    });

    it('Should read an existing client ID cookie with the idOptions passed after consent is set to true', () => {
      document.cookie = 'custom_client_id=existing-client-id; path=/';

      const instance = new ConstructorIO({
        apiKey: validApiKey,
        consent: false,
        idOptions: { cookie_name_client_id: 'custom_client_id' },
      });

      expectSharedOption(instance, 'clientId', undefined);

      instance.setClientOptions({ consent: true });

      expectSharedOption(instance, 'clientId', 'existing-client-id');
      expect(instance.options.sessionId).to.be.a('number');
    });

    it('Should create the client ID cookie after consent is set to true', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey, consent: false });

      instance.setClientOptions({ consent: true });

      expect(instance.options.clientId).to.be.a('string');
      expect(document.cookie).to.include(`ConstructorioID_client_id=${instance.options.clientId}`);
    });

    it('Should keep the client and session IDs passed by the caller after consent is set to true', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        consent: false,
        clientId: callerOptions.clientId,
        sessionId: callerOptions.sessionId,
      });

      expectSharedOption(instance, 'clientId', undefined);
      expectSharedOption(instance, 'sessionId', 1);

      instance.setClientOptions({ consent: true });

      expectSharedOption(instance, 'clientId', callerOptions.clientId);
      expectSharedOption(instance, 'sessionId', callerOptions.sessionId);
    });

    it('Should send tracking events after consent is set to true when sendTrackingEvents is true', async () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        consent: false,
        sendTrackingEvents: true,
        trackingSendDelay: 1,
      });

      // A human event on this page, so the client is not taken for a bot
      helpers.triggerResize();
      instance.setClientOptions({ consent: true });
      instance.tracker.trackSessionStart();
      await wait(50);

      expect(fetchStub).to.have.been.calledOnce;

      const requestParams = helpers.extractUrlParamsFromFetch(fetchStub);

      expect(requestParams).to.have.property('i').to.equal(instance.options.clientId);
      expect(requestParams).to.have.property('s').to.equal(instance.options.sessionId.toString());
    });

    it('Should not send tracking events after consent is set to true when sendTrackingEvents is not set', async () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        consent: false,
        trackingSendDelay: 1,
      });

      // A human event on this page, so the client is not taken for a bot
      helpers.triggerResize();
      instance.setClientOptions({ consent: true });
      instance.tracker.trackSessionStart();
      await wait(50);

      expect(fetchStub).to.not.have.been.called;
    });

    it('Should keep sendTrackingEvents set while consent is false and send only after consent is set to true', async () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        consent: false,
        trackingSendDelay: 1,
      });

      // A human event on this page, so the client is not taken for a bot
      helpers.triggerResize();
      instance.setClientOptions({ sendTrackingEvents: true });
      expectSharedOption(instance, 'sendTrackingEvents', true);

      instance.tracker.trackSessionStart();
      await wait(50);

      expect(fetchStub).to.not.have.been.called;

      instance.setClientOptions({ consent: true });
      instance.tracker.trackSessionStart();
      await wait(50);

      expect(fetchStub).to.have.been.calledOnce;
    });

    it('Should send tracking events left in storage by an earlier page after consent is set to true', async () => {
      store.session.set(humanityStorageKey, true);
      store.local.set(requestQueueStorageKey, [queuedRequest]);

      const instance = new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        consent: false,
        sendTrackingEvents: true,
        trackingSendDelay: 1,
      });

      instance.setClientOptions({ consent: true });
      await wait(50);

      expect(fetchStub).to.have.been.calledOnce;
      expect(fetchStub.firstCall.args[0]).to.include('action=session_start');
    });

    it('Should stop queueing and sending tracking events after consent is set to false', async () => {
      store.session.set(humanityStorageKey, true);

      const instance = new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        sendTrackingEvents: true,
        trackingSendDelay: 1,
      });

      instance.setClientOptions({ consent: false });
      instance.tracker.trackSessionStart();
      await wait(50);

      expect(fetchStub).to.not.have.been.called;
      expect(store.local.get(requestQueueStorageKey)).to.equal(null);
    });

    it('Should not send a tracking event that was waiting to be sent when consent is set to false', async () => {
      store.session.set(humanityStorageKey, true);

      const instance = new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        sendTrackingEvents: true,
        trackingSendDelay: 20,
      });

      instance.tracker.trackSessionStart();
      expect(store.local.get(requestQueueStorageKey)).to.be.an('array').length(1);

      instance.setClientOptions({ consent: false });
      await wait(60);

      expect(fetchStub).to.not.have.been.called;
      expect(store.local.get(requestQueueStorageKey)).to.equal(null);
    });

    it('Should delete cookies and stored data after consent is set to false', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey, fetch: fetchStub, sendTrackingEvents: true });

      helpers.triggerResize();
      instance.tracker.trackPurchase({ orderId: 'A-1001', items: [{ itemId: 'item-1' }], revenue: 10 });
      document.cookie = 'ConstructorioID_session=stale; path=/';
      document.cookie = 'other_cookie=kept; path=/';
      localStorage.setItem('ConstructorioID_custom', 'stale');
      localStorage.setItem('other_key', 'kept');
      sessionStorage.setItem('_constructorio_custom', 'stale');

      expect(document.cookie).to.include('ConstructorioID_client_id=');
      expect(store.session.get(humanityStorageKey)).to.equal(true);
      expect(store.local.get(requestQueueStorageKey)).to.be.an('array').length(1);
      expect(Object.keys(localStorage)).to.include('_constructorio_search_session');

      instance.setClientOptions({ consent: false });

      expect(document.cookie).to.equal('other_cookie=kept');
      expect(Object.keys(localStorage)).to.deep.equal(['other_key']);
      expect(Object.keys(sessionStorage)).to.deep.equal([]);
    });

    // The bundle has its own copy of `store`, so this test can't reach its memory
    if (!bundled) {
      it('Should drop tracking events kept in memory when storage is full after consent is set to false', () => {
        const instance = new ConstructorIO({ apiKey: validApiKey });

        store.local.overflow[requestQueueStorageKey] = [queuedRequest];
        instance.setClientOptions({ consent: false });

        expect(store.local.get(requestQueueStorageKey)).to.equal(null);
      });
    }

    it('Should delete the ID cookies set on the cookie domain after consent is set to false', () => {
      cleanup();
      cleanup = jsdom({ url: 'http://shop.example.com' });

      if (bundled) {
        ConstructorIO = window.ConstructorioClient;
      }

      const instance = new ConstructorIO({ apiKey: validApiKey, idOptions: { cookie_domain: 'example.com' } });

      document.cookie = 'ConstructorioID_session=stale; path=/; domain=shop.example.com';

      expect(document.cookie).to.include(`ConstructorioID_client_id=${instance.options.clientId}`);

      instance.setClientOptions({ consent: false });

      expect(document.cookie).to.equal('');
    });

    it('Should delete the ID cookies set on the host and on each parent domain after consent is set to false', () => {
      cleanup();
      cleanup = jsdom({ url: 'http://www.shop.example.com/shoes/item-1' });

      if (bundled) {
        ConstructorIO = window.ConstructorioClient;
      }

      const instance = new ConstructorIO({ apiKey: validApiKey, consent: false });

      document.cookie = 'ConstructorioID_client_id=host; path=/';
      document.cookie = 'ConstructorioID_client_id=parent; path=/; domain=shop.example.com';
      document.cookie = 'ConstructorioID_client_id=top; path=/; domain=example.com';

      expect(document.cookie.split('; ')).to.have.members([
        'ConstructorioID_client_id=host',
        'ConstructorioID_client_id=parent',
        'ConstructorioID_client_id=top',
      ]);

      instance.setClientOptions({ consent: false });

      expect(document.cookie).to.equal('');
    });

    ['__Secure-visitor', '__Host-visitor'].forEach((cookieName) => {
      it(`Should delete the ID cookie named ${cookieName} after consent is set to false`, () => {
        cleanup();
        cleanup = jsdom({ url: 'https://localhost' });

        if (bundled) {
          ConstructorIO = window.ConstructorioClient;
        }

        const instance = new ConstructorIO({
          apiKey: validApiKey,
          idOptions: { cookie_name_client_id: cookieName, cookie_secure: true },
        });

        expect(document.cookie).to.equal(`${cookieName}=${instance.options.clientId}`);

        instance.setClientOptions({ consent: false });

        expect(document.cookie).to.equal('');
      });
    });

    it('Should update consent when the client is wrapped in a Proxy', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey });
      const proxy = new Proxy(instance, {});

      proxy.setClientOptions({ consent: false });

      expectSharedOption(instance, 'consent', false);
      expect(document.cookie).to.equal('');

      proxy.setClientOptions({ consent: true });

      expectSharedOption(instance, 'consent', true);
      expect(instance.options.clientId).to.be.a('string');
      expect(document.cookie).to.equal(`ConstructorioID_client_id=${instance.options.clientId}`);
    });

    it('Should send queued tracking events when consent and sendTrackingEvents are set to true in one call', async () => {
      localStorage.setItem(requestQueueStorageKey, JSON.stringify([queuedRequest]));
      sessionStorage.setItem(humanityStorageKey, 'true');

      const instance = new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        consent: false,
        sendTrackingEvents: false,
        trackingSendDelay: 1,
      });

      instance.setClientOptions({ consent: true, sendTrackingEvents: true });
      await wait(50);

      expect(requestUrls).to.deep.equal([queuedRequest.url]);
    });

    it('Should create a new client ID when consent is set to false and then to true', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey });
      const { clientId } = instance.options;

      instance.setClientOptions({ consent: false });
      expectSharedOption(instance, 'clientId', undefined);

      instance.setClientOptions({ consent: true });
      expect(instance.options.clientId).to.be.a('string').and.not.equal(clientId);
      expect(document.cookie).to.include(`ConstructorioID_client_id=${instance.options.clientId}`);
      expect(instance.options.sessionId).to.be.a('number');
    });

    it('Should keep cookies and stored data left by an earlier page when consent is false', () => {
      document.cookie = 'ConstructorioID_client_id=old-client-id; path=/';
      localStorage.setItem('_constructorio_search_session', '{"sessionId":3}');
      localStorage.setItem(requestQueueStorageKey, JSON.stringify([queuedRequest]));
      localStorage.setItem(purchaseStorageKey, JSON.stringify(['order-hash']));
      sessionStorage.setItem(humanityStorageKey, 'true');

      const instance = new ConstructorIO({ apiKey: validApiKey, consent: false });

      expectSharedOption(instance, 'clientId', undefined);
      expect(document.cookie).to.equal('ConstructorioID_client_id=old-client-id');
      expect(Object.keys(localStorage)).to.have.members(['_constructorio_search_session', requestQueueStorageKey, purchaseStorageKey]);
      expect(Object.keys(sessionStorage)).to.deep.equal([humanityStorageKey]);
    });

    it('Should keep the client ID left by an earlier page after consent is set to true', () => {
      document.cookie = 'ConstructorioID_client_id=old-client-id; path=/';

      const instance = new ConstructorIO({ apiKey: validApiKey, consent: false });

      instance.setClientOptions({ consent: true });

      expectSharedOption(instance, 'clientId', 'old-client-id');
    });

    it('Should delete cookies and stored data left by an earlier page when consent is set to false while it is already false', () => {
      document.cookie = 'ConstructorioID_client_id=old-client-id; path=/';
      document.cookie = 'other_cookie=kept; path=/';
      localStorage.setItem('_constructorio_search_session', '{"sessionId":3}');
      localStorage.setItem(requestQueueStorageKey, JSON.stringify([queuedRequest]));
      localStorage.setItem('other_key', 'kept');
      sessionStorage.setItem(humanityStorageKey, 'true');

      const instance = new ConstructorIO({ apiKey: validApiKey, consent: false });
      const start = sinon.spy(instance.tracker.requests, 'start');

      instance.setClientOptions({ consent: false });

      expect(document.cookie).to.equal('other_cookie=kept');
      expect(Object.keys(localStorage)).to.deep.equal(['other_key']);
      expect(Object.keys(sessionStorage)).to.deep.equal([]);
      expect(start).to.not.have.been.called;
      expectSharedOption(instance, 'consent', false);
      expectSharedOption(instance, 'clientId', undefined);
    });

    it('Should delete the ID cookies set on the cookie domain by an earlier page when consent is set to false while it is already false', () => {
      cleanup();
      cleanup = jsdom({ url: 'http://shop.example.com' });

      if (bundled) {
        ConstructorIO = window.ConstructorioClient;
      }

      document.cookie = 'ConstructorioID_client_id=old-client-id; path=/; domain=example.com';

      const instance = new ConstructorIO({ apiKey: validApiKey, consent: false, idOptions: { cookie_domain: 'example.com' } });

      instance.setClientOptions({ consent: false });

      expect(document.cookie).to.equal('');
    });

    it('Should delete the cookies and storage keys named in idOptions after consent is set to false', () => {
      const idOptions = {
        cookie_name_client_id: 'custom_client_id',
        cookie_name_session_id: 'custom_cookie_session_id',
        cookie_name_session_data: 'custom_cookie_session',
        local_name_client_id: 'custom_local_client_id',
        local_name_session_id: 'custom_local_session_id',
        local_name_session_data: 'custom_local_session',
      };
      const instance = new ConstructorIO({ apiKey: validApiKey, idOptions });
      const { clientId } = instance.options;

      document.cookie = 'custom_cookie_session_id=3; path=/';
      document.cookie = 'custom_cookie_session=stale; path=/';
      document.cookie = 'other_cookie=kept; path=/';
      localStorage.setItem('custom_local_client_id', 'stale');
      localStorage.setItem('other_key', 'kept');

      expect(document.cookie).to.include(`custom_client_id=${clientId}`);
      expect(Object.keys(localStorage)).to.include.members(['custom_local_session_id', 'custom_local_session']);

      instance.setClientOptions({ consent: false });

      expect(document.cookie).to.equal('other_cookie=kept');
      expect(Object.keys(localStorage)).to.deep.equal(['other_key']);

      instance.setClientOptions({ consent: true });

      expect(instance.options.clientId).to.be.a('string').and.not.equal(clientId);
    });

    it('Should not delete cookies or stored data when consent is true', () => {
      document.cookie = 'ConstructorioID_client_id=old-client-id; path=/';
      localStorage.setItem(requestQueueStorageKey, JSON.stringify([queuedRequest]));

      const instance = new ConstructorIO({ apiKey: validApiKey });

      expect(instance.options.clientId).to.equal('old-client-id');
      expect(store.local.get(requestQueueStorageKey)).to.deep.equal([queuedRequest]);
    });

    it('Should send no user ID from window parameters when consent is false', () => {
      window.cnstrc = { userId: 'window-user-id' };

      const instance = new ConstructorIO({
        apiKey: validApiKey,
        fetch: fetchStub,
        consent: false,
        useWindowParameters: true,
      });

      expect(sendReadRequest(instance, readModuleRequests[0], requestUrls)).to.not.have.property('ui');

      instance.setClientOptions({ consent: true });

      expect(sendReadRequest(instance, readModuleRequests[0], requestUrls)).to.have.property('ui').to.equal('window-user-id');
    });

    it('Should update consent for every module via setClientOptions', () => {
      const instance = new ConstructorIO({ apiKey: validApiKey });

      instance.setClientOptions({ consent: false });
      expectSharedOption(instance, 'consent', false);

      instance.setClientOptions({ consent: true });
      expectSharedOption(instance, 'consent', true);
    });

    ['false', 'true', 0, 1, null, {}].forEach((consent) => {
      it(`Should ignore a consent value of ${JSON.stringify(consent)} in setClientOptions`, () => {
        const instance = new ConstructorIO({ apiKey: validApiKey, consent: false });

        instance.setClientOptions({ consent });

        expectSharedOption(instance, 'consent', false);
        expectSharedOption(instance, 'clientId', undefined);
        expect(document.cookie).to.equal('');
      });
    });
  });

  if (bundled) {
    it('Should not add unexpected properties to global window object', () => {
      const properties = helpers.getUserDefinedWindowProperties();

      expect(properties).to.deep.equal(['0', 'ConstructorioClient', 'fetch', 'ReadableStream', 'CLIENT_VERSION']);
    });
  }
});

if (!bundled) {
  describe('ConstructorIO - without DOM context', () => {
    const clientId = '6c73138f-a87b-49f0-872d-63b00ed0e395';
    const sessionId = 2;

    beforeEach(() => {
      global.CLIENT_VERSION = 'cio-mocha';
    });

    afterEach(() => {
      delete global.CLIENT_VERSION;
    });

    it('Should return an instance if client and session identifiers are provided', () => {
      const instance = new ConstructorIO({
        apiKey: validApiKey,
        clientId,
        sessionId,
      });

      expect(instance).to.be.an('object');
      expect(instance).to.have.property('options').to.be.an('object');
      expect(instance.options).to.have.property('apiKey').to.equal(validApiKey);
      expect(instance.options).to.have.property('version').to.equal(global.CLIENT_VERSION);
      expect(instance.options).to.have.property('serviceUrl');
      expect(instance).to.have.property('search');
      expect(instance).to.have.property('autocomplete');
      expect(instance).to.have.property('recommendations');
      expect(instance).to.have.property('tracker');
    });

    it('Should throw an error if client identifier is not provided', () => {
      expect(() => new ConstructorIO({
        apiKey: validApiKey,
        sessionId,
      })).to.throw('clientId is a required user parameter of type string');
    });

    it('Should throw an error if client identifier is invalid', () => {
      expect(() => new ConstructorIO({
        apiKey: validApiKey,
        sessionId,
        clientId: 123,
      })).to.throw('clientId is a required user parameter of type string');
    });

    it('Should throw an error if session identifier is not provided', () => {
      expect(() => new ConstructorIO({
        apiKey: validApiKey,
        clientId,
      })).to.throw('sessionId is a required user parameter of type number');
    });

    it('Should throw an error if session identifier is invalid', () => {
      expect(() => new ConstructorIO({
        apiKey: validApiKey,
        clientId,
        sessionId: 'aaa',
      })).to.throw('sessionId is a required user parameter of type number');
    });

    it('Should have client version set appropriately without global set indicating no DOM context', () => {
      global.CLIENT_VERSION = null;

      const instance = new ConstructorIO({
        apiKey: validApiKey,
        clientId,
        sessionId,
      });

      expect(instance).to.be.an('object');
      expect(instance.options.version).to.equal(`ciojs-client-domless-${packageVersion}`);
    });

    describe('setClientOptions', () => {
      it('Should update the client options with new session id in a DOM-less context', () => {
        const oldSessionId = 1;
        const newSessionId = 2;
        const instance = new ConstructorIO({
          apiKey: validApiKey,
          clientId,
          sessionId: oldSessionId,
        });

        expect(instance.options).to.have.property('sessionId').to.deep.equal(oldSessionId);

        instance.setClientOptions({
          sessionId: newSessionId,
        });

        expect(instance.options).to.have.property('sessionId').to.deep.equal(newSessionId);
      });

      it('Should use additionalTrackingKeys updated via setClientOptions in a DOM-less context', () => {
        const instance = new ConstructorIO({
          apiKey: validApiKey,
          clientId,
          sessionId: 1,
        });

        expectSharedOption(instance, 'additionalTrackingKeys', null);

        instance.setClientOptions({
          additionalTrackingKeys: ['extra-key-1', 'extra-key-2'],
        });

        expectSharedOption(instance, 'additionalTrackingKeys', ['extra-key-1', 'extra-key-2']);
      });

      it('Should clear additionalTrackingKeys when passing an empty array in a DOM-less context', () => {
        const instance = new ConstructorIO({
          apiKey: validApiKey,
          clientId,
          sessionId: 1,
          additionalTrackingKeys: ['extra-key-1', 'extra-key-2'],
        });

        expectSharedOption(instance, 'additionalTrackingKeys', ['extra-key-1', 'extra-key-2']);

        instance.setClientOptions({ additionalTrackingKeys: [] });

        expectSharedOption(instance, 'additionalTrackingKeys', null);
      });

      it('Should clear additionalTrackingKeys when passing null in a DOM-less context', () => {
        const instance = new ConstructorIO({
          apiKey: validApiKey,
          clientId,
          sessionId: 1,
          additionalTrackingKeys: ['extra-key-1', 'extra-key-2'],
        });

        expectSharedOption(instance, 'additionalTrackingKeys', ['extra-key-1', 'extra-key-2']);

        instance.setClientOptions({ additionalTrackingKeys: null });

        expectSharedOption(instance, 'additionalTrackingKeys', null);
      });

      it('Should re-validate additionalTrackingKeys if new apiKey is set via setClientOptions in a DOM-less context', () => {
        const instance = new ConstructorIO({
          apiKey: validApiKey,
          clientId,
          sessionId: 1,
          additionalTrackingKeys: ['new-primary-key', 'extra-key'],
        });

        expectSharedOption(instance, 'additionalTrackingKeys', ['new-primary-key', 'extra-key']);

        instance.setClientOptions({
          apiKey: 'new-primary-key',
        });

        expectSharedOption(instance, 'apiKey', 'new-primary-key');
        expectSharedOption(instance, 'additionalTrackingKeys', ['extra-key']);
      });

      it('Should update the options for modules with new session id in a DOM-less context', () => {
        const oldSessionId = 1;
        const newSessionId = 2;
        const instance = new ConstructorIO({
          apiKey: validApiKey,
          clientId,
          sessionId: oldSessionId,
        });

        expectSharedOption(instance, 'sessionId', oldSessionId);

        instance.setClientOptions({
          sessionId: newSessionId,
        });

        expectSharedOption(instance, 'sessionId', newSessionId);
      });
    });

    describe('consent', () => {
      const searchRequest = readModuleRequests.find(({ name }) => name === 'search');
      let requestUrls;
      let fetchStub;

      beforeEach(() => {
        ({ requestUrls, fetchStub } = stubRequests());
      });

      afterEach(() => {
        removeRequestStubs();
        helpers.clearStorage();
      });

      it('Should still require client and session IDs when consent is false', () => {
        expect(() => new ConstructorIO({
          apiKey: validApiKey,
          consent: false,
        })).to.throw('sessionId is a required user parameter of type number');
      });

      readModuleRequests.forEach((readModuleRequest) => {
        it(`Should send a session ID of 1 and no client or user ID in ${readModuleRequest.name} requests when consent is false`, () => {
          const instance = new ConstructorIO({
            apiKey: validApiKey,
            clientId,
            sessionId,
            userId: 'user-id',
            fetch: fetchStub,
            consent: false,
          });
          const requestParams = sendReadRequest(instance, readModuleRequest, requestUrls);

          expectSharedOption(instance, 'consent', false);
          expect(requestParams).to.not.have.property('i');
          expect(requestParams).to.have.property('s').to.equal('1');
          expect(requestParams).to.not.have.property('ui');
        });
      });

      it('Should send the user ID passed by the caller after consent is set to true', () => {
        const instance = new ConstructorIO({
          apiKey: validApiKey,
          clientId,
          sessionId,
          userId: 'user-id',
          fetch: fetchStub,
          consent: false,
        });

        instance.setClientOptions({ consent: true });

        expect(sendReadRequest(instance, searchRequest, requestUrls)).to.have.property('ui').to.equal('user-id');
      });

      it('Should send the client and session IDs passed by the caller after consent is set to true', () => {
        const instance = new ConstructorIO({
          apiKey: validApiKey,
          clientId,
          sessionId,
          fetch: fetchStub,
          consent: false,
        });

        instance.setClientOptions({ consent: true });

        const requestParams = sendReadRequest(instance, searchRequest, requestUrls);

        expect(requestParams).to.have.property('i').to.equal(clientId);
        expect(requestParams).to.have.property('s').to.equal(sessionId.toString());
      });

      it('Should send a session ID set while consent is false only after consent is set to true', () => {
        const newSessionId = 9;
        const instance = new ConstructorIO({
          apiKey: validApiKey,
          clientId,
          sessionId,
          fetch: fetchStub,
          consent: false,
        });

        instance.setClientOptions({ sessionId: newSessionId });

        expect(sendReadRequest(instance, searchRequest, requestUrls)).to.have.property('s').to.equal('1');

        instance.setClientOptions({ consent: true });

        expectSharedOption(instance, 'sessionId', newSessionId);
        expect(sendReadRequest(instance, searchRequest, requestUrls)).to.have.property('s').to.equal(newSessionId.toString());
      });

      it('Should update the session ID when the client is wrapped in a Proxy', () => {
        const newSessionId = 9;
        const instance = new ConstructorIO({ apiKey: validApiKey, clientId, sessionId });

        new Proxy(instance, {}).setClientOptions({ sessionId: newSessionId });

        expectSharedOption(instance, 'sessionId', newSessionId);
      });

      it('Should drop queued tracking events after consent is set to false', async () => {
        const instance = new ConstructorIO({
          apiKey: validApiKey,
          clientId,
          sessionId,
          fetch: fetchStub,
          sendTrackingEvents: true,
          trackingSendDelay: 20,
        });

        instance.tracker.trackSessionStart();
        expect(store.local.get(requestQueueStorageKey)).to.be.an('array').length(1);

        instance.setClientOptions({ consent: false });
        expect(store.local.get(requestQueueStorageKey)).to.equal(null);

        instance.setClientOptions({ consent: true });
        await wait(60);

        expect(fetchStub).to.not.have.been.called;
      });

      it('Should not queue or send tracking events when consent is false', async () => {
        const { tracker } = new ConstructorIO({
          apiKey: validApiKey,
          clientId,
          sessionId,
          fetch: fetchStub,
          consent: false,
          sendTrackingEvents: true,
          trackingSendDelay: 1,
        });

        expect(tracker.trackSessionStart()).to.equal(true);
        await wait(50);

        expect(fetchStub).to.not.have.been.called;
        expect(store.local.get(requestQueueStorageKey)).to.equal(null);
      });

      it('Should send tracking events after consent is set to true', async () => {
        const instance = new ConstructorIO({
          apiKey: validApiKey,
          clientId,
          sessionId,
          fetch: fetchStub,
          consent: false,
          sendTrackingEvents: true,
          trackingSendDelay: 1,
        });

        instance.setClientOptions({ consent: true });
        instance.tracker.trackSessionStart();
        await wait(50);

        expect(fetchStub).to.have.been.calledOnce;
        expect(helpers.extractUrlParamsFromFetch(fetchStub)).to.have.property('i').to.equal(clientId);
      });
    });
  });
}
