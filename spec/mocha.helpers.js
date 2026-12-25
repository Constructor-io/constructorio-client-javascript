/* eslint-disable import/no-unresolved, import/extensions */
const qs = require('qs');
const sinon = require('sinon');
const store = require('../test/utils/store');

// Trigger browser resize event
const triggerResize = () => {
  const resizeEvent = document.createEvent('Event');

  resizeEvent.initEvent('resize', true, true);

  global.window.resizeTo = (width, height) => {
    global.window.innerWidth = width || global.window.innerWidth;
    global.window.innerHeight = height || global.window.innerHeight;
    global.window.dispatchEvent(resizeEvent);
  };

  window.resizeTo(1024, 768);
};

// Trigger browser unload event
const triggerUnload = () => {
  const unloadEvent = document.createEvent('Event');

  unloadEvent.initEvent('visibilitychange', true, true);
  sinon.stub(document, 'visibilityState').value('hidden');

  global.window.unload = () => {
    global.window.dispatchEvent(unloadEvent);
  };

  window.unload();
};

// Clear local and session storage
const clearStorage = () => {
  store.local.clear();
  store.session.clear();
};

// Parse the query parameters of a url string into an object ({} when there are none)
const parseUrlParams = (url) => qs.parse(url.split('?')[1]);

// Extract query parameters as object from the last fetch call's url
const extractUrlParamsFromFetch = (fetch) => {
  const url = fetch && fetch.lastCall && fetch.lastCall.args[0];

  return url ? parseUrlParams(url) : null;
};

// Extract body parameters as object from request
const extractBodyParamsFromFetch = (fetch) => {
  const lastCallArguments = fetch && fetch.args && fetch.args[fetch.args.length - 1];
  const requestData = lastCallArguments[1];
  const { body } = requestData;

  if (body) {
    return JSON.parse(body);
  }

  return null;
};

// Get request parameters made in the last fetch spy call
const getRequestInit = (fetchSpy) => fetchSpy.lastCall.args[1] || {};
const getRequestUrl = (fetchSpy) => fetchSpy.lastCall.args[0];
const getRequestHeader = (fetchSpy, name) => new Headers(getRequestInit(fetchSpy).headers).get(name);

const getUserDefinedWindowProperties = () => {
  const iframe = document.createElement('iframe');

  iframe.style.display = 'none';

  document.body.appendChild(iframe);

  const currentWindow = Object.getOwnPropertyNames(window);
  const properties = currentWindow.filter((prop) => !Object.prototype.hasOwnProperty.call(iframe.contentWindow, prop));

  document.body.removeChild(iframe);

  return properties;
};

// Run tests against named mock responses instead of the network with NETWORK_MODE=mock
const isMockMode = process.env.NETWORK_MODE === 'mock';
// Mock responses arrive after a short delay, so tests using a 10-20ms request timeout still time out
const mockDelayMs = 30;

// Reads a named mock: "<file>/<name>" is the entry `name` in spec/mocks/<file>.json
const loadMock = (mockName) => {
  const [file, name] = mockName.split('/');
  // eslint-disable-next-line import/no-dynamic-require, global-require
  const mock = require(`./mocks/${file}.json`)[name];

  if (!mock) {
    throw new Error(`No mock response "${name}" in spec/mocks/${file}.json`);
  }

  return mock;
};

// The fetch a test should use, e.g. fetchForMock('search/results'):
// - live mode (default): the real fetch, the name is ignored
// - mock mode: a fetch that answers with that mock response
// For tests making several requests that need different responses, pass a list of names:
// the first request gets the first response and so on, the last one is reused after that.
const fetchForMock = (mockNames) => {
  if (!isMockMode) {
    return fetch;
  }

  const mocks = [].concat(mockNames).map(loadMock);
  let callCount = 0;

  return (url, { signal } = {}) => new Promise((resolve, reject) => {
    const mock = mocks[Math.min(callCount, mocks.length - 1)];

    callCount += 1;
    const abort = () => reject(new DOMException('This operation was aborted', 'AbortError'));

    if (signal && signal.aborted) {
      abort();
      return;
    }

    const timer = setTimeout(() => {
      if (mock.networkError) {
        // The request never reached a server, e.g. an invalid host
        reject(new TypeError(mock.networkError));
        return;
      }

      // `text` is a raw (non-JSON) body, `body` a JSON one
      const body = mock.text !== undefined ? mock.text : JSON.stringify(mock.body);

      resolve(new Response(mock.body === null ? null : body, { status: mock.status }));
    }, mockDelayMs);

    if (signal) {
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        abort();
      });
    }
  });
};

// The EventSource class a test should use for streams (agent, assistant), e.g. mockEventSource('agent/stream'):
// - live mode (default): the real EventSource
// - mock mode: an EventSource that sends the `events` listed in that mock, then nothing else
const mockEventSource = (mockName) => {
  if (!isMockMode) {
    // eslint-disable-next-line global-require
    return require('eventsource');
  }

  const { events } = loadMock(mockName);

  return class MockEventSource {
    constructor(url) {
      this.url = url;
      this.listeners = [];
      this.closed = false;

      setTimeout(() => {
        events.forEach(({ type, data }) => {
          this.listeners
            .filter((listener) => listener.type === type && !this.closed)
            .forEach((listener) => listener.callback({ type, data: JSON.stringify(data) }));
        });
      }, mockDelayMs);
    }

    addEventListener(type, callback) {
      this.listeners.push({ type, callback });
    }

    close() {
      this.closed = true;
    }
  };
};

/* ---------- Mock fetch ----------
 * Fetch mocks built inline in a test.
 * Use them for error, timeout and negative test cases.
 * Each returns a sinon spy, so tests can also inspect the requests made.
 */

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * Creates a mock SSE response body: a ReadableStream that plays back `steps` in order,
 * one step each time the reader pulls.
 *
 * @param {Array<string | { delay: number } | { error: Error }>} steps - The script to play back:
 *   - string: raw SSE text sent as one chunk (e.g. from `encodeSseEvent`)
 *   - { delay: ms }: wait `ms` milliseconds before the next step (simulates a slow server)
 *   - { error: Error }: fail the stream with this error (simulates a dropped connection)
 * @param {Object} [options]
 * @param {AbortSignal} [options.signal] - The request's abort signal. When it aborts, the
 *   stream fails with `signal.reason`, like a real fetch body.
 * @param {boolean} [options.hang=false] - After the last step: `false` closes the stream
 *   (server finished); `true` keeps it open with no more data (for timeout/cancel tests).
 * @returns {ReadableStream}
 */
function createSseBody(steps, { signal, hang = false } = {}) {
  const encoder = new TextEncoder();
  let index = 0;

  return new ReadableStream({
    start(controller) {
      if (signal) {
        const onAbort = () => {
          try { controller.error(signal.reason); } catch (e) { /* already closed */ }
        };

        if (signal.aborted) {
          onAbort();
        } else {
          signal.addEventListener('abort', onAbort, { once: true });
        }
      }
    },
    async pull(controller) {
      if (index >= steps.length) {
        if (hang) {
          return new Promise(() => {});
        }

        controller.close();
        return undefined;
      }

      const step = steps[index];
      index += 1;

      if (typeof step === 'string') {
        controller.enqueue(encoder.encode(step));
      } else if (step.delay) {
        await wait(step.delay);
      } else if (step.error) {
        controller.error(step.error);
      }

      return undefined;
    },
  });
}

// Responds with a `text/event-stream` body that plays back `steps` (see `createSseBody`)
const mockSseFetch = (steps, { hang = false } = {}) => sinon.spy((url, init = {}) => Promise.resolve(
  new Response(createSseBody(steps, { signal: init.signal, hang }), {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  }),
));

// Responds with `body` as JSON
const mockJsonFetch = (body, { status = 200, statusText = 'OK' } = {}) => sinon.spy(() => Promise.resolve(
  new Response(JSON.stringify(body), {
    status,
    statusText,
    headers: { 'Content-Type': 'application/json' },
  }),
));

// Responds with a raw text body, e.g. an HTML error page from a proxy
const mockTextFetch = (text, { status = 200, statusText = 'OK', contentType = 'text/html' } = {}) => sinon.spy(() => Promise.resolve(
  new Response(text, { status, statusText, headers: { 'Content-Type': contentType } }),
));

// Never resolves on its own. Rejects with the abort reason when the request signal aborts
const mockHangingFetch = () => sinon.spy((url, init = {}) => new Promise((resolve, reject) => {
  if (!init.signal) {
    reject(new Error('fetch was called without an AbortSignal'));
    return;
  }

  init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true });
}));

/* ---------- Promise & Stream Readers ---------- */

// Resolves with the rejection reason. Fails the test if the promise resolves instead
const captureRejection = (promise) => promise.then(
  () => { throw new Error('Expected the promise to reject'); },
  (error) => error,
);

// Reads every chunk until the stream closes
async function readAll(stream) {
  const reader = stream.getReader();
  const events = [];

  for (;;) {
    // eslint-disable-next-line no-await-in-loop
    const { value, done } = await reader.read();

    if (done) {
      return events;
    }

    events.push(value);
  }
}

// Reads until the stream errors. Fails the test if the stream closes cleanly instead
async function readUntilError(stream) {
  const reader = stream.getReader();
  const events = [];

  for (;;) {
    let result;

    try {
      // eslint-disable-next-line no-await-in-loop
      result = await reader.read();
    } catch (error) {
      return { events, error };
    }

    if (result.done) {
      throw new Error('Expected the stream to error, but it closed cleanly');
    }

    events.push(result.value);
  }
}

const waitForAssertions = (assertions, { timeout = 2000, interval = 10 } = {}) => new Promise((resolve, reject) => {
  const start = Date.now();
  const attempt = () => {
    try {
      assertions();
      resolve();
    } catch (error) {
      if (Date.now() - start >= timeout) {
        reject(error);
      } else {
        setTimeout(attempt, interval);
      }
    }
  };

  attempt();
});

module.exports = {
  isMockMode,
  fetchForMock,
  waitForAssertions,
  mockEventSource,
  mockSseFetch,
  mockJsonFetch,
  mockTextFetch,
  mockHangingFetch,
  getRequestInit,
  getRequestUrl,
  getRequestHeader,
  captureRejection,
  readAll,
  readUntilError,
  triggerResize,
  triggerUnload,
  clearStorage,
  parseUrlParams,
  extractUrlParamsFromFetch,
  extractBodyParamsFromFetch,
  getUserDefinedWindowProperties,
};
