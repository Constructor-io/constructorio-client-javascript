/* eslint-disable brace-style, no-unneeded-ternary */
const store = require('./store');
const HumanityCheck = require('./humanity-check');
const helpers = require('./helpers');
const { obfuscatePiiRequest } = require('./helpers');

const storageKey = '_constructorio_requests';
const requestTTL = 180000; // 3 minutes in milliseconds

class RequestQueue {
  constructor(options, eventemitter) {
    this.options = options;
    this.eventemitter = eventemitter;
    this.humanity = new HumanityCheck(options);
    this.requestPending = false;
    this.pageUnloading = false;

    this.sendTrackingEvents = (options && options.sendTrackingEvents === true)
      ? true
      : false; // Defaults to 'false'

    helpers.addEventListener('visibilitychange', () => {
      // Mark if page environment is unloading
      if (document.visibilityState === 'hidden') {
        this.pageUnloading = true;
      } else if (document.visibilityState === 'visible' && this.pageUnloading === true) {
        // Send events once page is visible again
        this.pageUnloading = false;

        if (this.sendTrackingEvents) {
          this.send();
        }
      }
    });

    if (this.sendTrackingEvents) {
      this.send();
    }
  }

  // Tracking is allowed unless the `consent` option is explicitly false
  hasConsent() {
    return helpers.hasConsent(this.options);
  }

  // Store a human event seen before consent and send queued requests
  // - Runs when the client is given consent after construction
  start() {
    this.humanity.persistHumanFlag();

    // Drop requests that expired while there was no consent
    // - Else the TTL check in `sendEvents()` clears the queue and turns tracking off for the page
    RequestQueue.removeExpired();

    if (this.sendTrackingEvents) {
      this.send();
    }
  }

  // Add request to queue to be dispatched
  queue(url, method = 'GET', body = {}, networkParameters = {}) {
    // Consider user "human" if no DOM context is available
    if (this.sendTrackingEvents && this.hasConsent() && (!helpers.canUseDOM() || !this.humanity.isBot())) {
      const queue = RequestQueue.get();

      // PII Detection & Obfuscation
      const obfuscatedUrl = obfuscatePiiRequest(url);

      queue.push({
        url: obfuscatedUrl,
        method,
        body,
        networkParameters,
      });

      // Duplicate request for each additional tracking key
      const additionalKeys = this.options?.additionalTrackingKeys;

      if (additionalKeys?.length) {
        const encodedOriginalKey = helpers.encodeURIComponentRFC3986(this.options.apiKey);

        additionalKeys.forEach((additionalKey) => {
          const encodedAdditionalKey = helpers.encodeURIComponentRFC3986(additionalKey);
          const swappedUrl = url.replace(`key=${encodedOriginalKey}`, `key=${encodedAdditionalKey}`);

          queue.push({
            url: obfuscatePiiRequest(swappedUrl),
            method,
            body: { ...body, key: additionalKey },
            networkParameters,
          });
        });
      }

      RequestQueue.set(queue);
    }
  }

  // Read from queue and send events to server
  sendEvents() {
    // Send nothing without consent, even when the send was scheduled before consent was withdrawn
    // - Checked before the queue is read, as reading storage writes a test key
    if (!this.hasConsent()) {
      return;
    }

    const { fetch } = this.options;
    const queue = RequestQueue.get();

    if (
      // Consider user "human" if no DOM context is available
      (!helpers.canUseDOM() || !this.humanity.isBot())
      && !this.requestPending
      && !this.pageUnloading
      && queue.length
    ) {
      let request;
      let nextInQueue = queue.shift();
      const { networkParameters } = nextInQueue;
      let signal;
      const instance = this;

      RequestQueue.set(queue);

      if (networkParameters && typeof AbortController === 'function') {
        const controller = new AbortController();

        ({ signal } = controller);

        helpers.applyNetworkTimeout(this.options, networkParameters, controller);
      }

      // Backwards compatibility with versions <= 2.0.0, can be removed in future
      // - Request queue entries used to be strings with 'GET' method assumed
      if (typeof nextInQueue === 'string') {
        nextInQueue = {
          url: nextInQueue,
          method: 'GET',
        };
      }

      // If events older than `requestTTL` exist in queue, clear request queue
      // - Prevents issue where stale items are sent in perpetuity
      // - No request should go unsent for longer than `requestTTL`
      if (RequestQueue.isExpired(nextInQueue)) {
        this.sendTrackingEvents = false;

        RequestQueue.remove();

        return;
      }

      if (nextInQueue.method === 'GET') {
        request = fetch(nextInQueue.url, { signal });
      }

      if (nextInQueue.method === 'POST') {
        request = fetch(nextInQueue.url, {
          method: nextInQueue.method,
          body: JSON.stringify(nextInQueue.body),
          mode: 'cors',
          headers: { 'Content-Type': 'text/plain' },
          signal,
        });
      }

      if (request) {
        this.requestPending = true;

        request.then((response) => {
          // Request was successful, and returned a 2XX status code
          if (response.ok) {
            if (instance.eventemitter) {
              instance.eventemitter.emit('success', {
                url: nextInQueue.url,
                method: nextInQueue.method,
                message: 'ok',
              });
            }

            this.requestPending = false;
            this.send();
          }

          // Request was successful, but returned a non-2XX status code
          else {
            response.json().then((json) => {
              if (instance.eventemitter) {
                instance.eventemitter.emit('error', {
                  url: nextInQueue.url,
                  method: nextInQueue.method,
                  message: json && json.message,
                });
              }

              this.requestPending = false;
              this.send();
            }).catch((error) => {
              if (instance.eventemitter) {
                instance.eventemitter.emit('error', {
                  url: nextInQueue.url,
                  method: nextInQueue.method,
                  message: error.type,
                });
              }

              this.requestPending = false;
              this.send();
            });
          }
        }).catch((error) => {
          if (instance.eventemitter) {
            instance.eventemitter.emit('error', {
              url: nextInQueue.url,
              method: nextInQueue.method,
              message: error && error.toString && error.toString(),
            });
          }

          this.requestPending = false;
          this.send();
        });
      }
    }
  }

  // Read from queue and send requests to server
  send() {
    if (this.sendTrackingEvents && this.hasConsent()) {
      if (this.options && this.options.trackingSendDelay === 0) {
        this.sendEvents();
      } else {
        // Defer sending of events to give visibilitychange time to register (avoids race condition)
        setTimeout(this.sendEvents.bind(this), (this.options && this.options.trackingSendDelay) || 250);
      }
    }
  }

  // Return current request queue
  static get() {
    return store.local.get(storageKey) || [];
  }

  // Update current request queue
  static set(queue) {
    // If queue length is zero, remove entry entirely
    if (!queue || (Array.isArray(queue) && queue.length === 0)) {
      RequestQueue.remove();
    } else {
      store.local.set(storageKey, queue);
    }

    const localStorageQueue = RequestQueue.get();

    // Ensure storage queue was set correctly in storage by checking length
    // - Otherwise remove all pending requests as preventative measure
    // - Firefox seeing identical events being transmitted multiple times
    if (Array.isArray(localStorageQueue) && localStorageQueue.length !== queue.length) {
      this.sendTrackingEvents = false;

      RequestQueue.remove();
    }
  }

  // Return true if the request is older than `requestTTL`
  // - The `_dt` parameter in the URL is the origin time of the request
  static isExpired(request) {
    const url = typeof request === 'string' ? request : request && request.url;

    if (!url) {
      return false;
    }

    const dtMatch = url.match(/\?.*_dt=([^&]+)/);
    const requestOriginTime = parseInt(dtMatch && dtMatch[1], 10);
    const now = +new Date();

    return !!(requestOriginTime && Number.isInteger(requestOriginTime) && (now - requestOriginTime > requestTTL));
  }

  // Remove requests older than `requestTTL` from the queue
  static removeExpired() {
    const queue = RequestQueue.get();
    const freshQueue = queue.filter((request) => !RequestQueue.isExpired(request));

    if (freshQueue.length !== queue.length) {
      RequestQueue.set(freshQueue);
    }
  }

  // Remove current request queue key
  static remove() {
    store.local.remove(storageKey);
  }
}

module.exports = RequestQueue;
