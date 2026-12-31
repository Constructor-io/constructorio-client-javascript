/* eslint-disable class-methods-use-this */
const store = require('./store');
const botList = require('./botlist');
const helpers = require('./helpers');

const storageKey = '_constructorio_is_human';
const humanEvents = [
  'scroll',
  'resize',
  'touchmove',
  'mouseover',
  'mousemove',
  'keydown',
  'keypress',
  'keyup',
  'focus',
];

class HumanityCheck {
  constructor(options = {}) {
    const { humanityCheckLocation } = options;

    // Read at event time, as the client can change `consent` after construction
    this.options = options;

    // Resolve storage backend: 'local' for localStorage, 'session' (default) for sessionStorage
    this.store = humanityCheckLocation === 'local' ? store.local : store.session;

    // Check if a human event has been performed in the past
    // - Without consent storage is not read, as the storage check itself writes a test key
    this.hasPerformedHumanEvent = helpers.hasConsent(options) ? this.getIsHumanFromStorage() : false;

    // Humanity proved, remove handlers
    const remove = () => {
      this.hasPerformedHumanEvent = true;

      // Without consent the result is kept in memory only
      if (helpers.hasConsent(this.options)) {
        this.persistHumanFlag();
      }

      humanEvents.forEach((eventType) => {
        helpers.removeEventListener(eventType, remove, true);
      });
    };

    // Add handlers to prove humanity
    if (!this.hasPerformedHumanEvent) {
      humanEvents.forEach((eventType) => {
        helpers.addEventListener(eventType, remove, true);
      });
    }
  }

  // Write the human flag to storage if a human event was seen
  // - Called only with consent, including for an event seen before consent was given
  persistHumanFlag() {
    if (this.hasPerformedHumanEvent) {
      this.store.set(storageKey, true);
    }
  }

  // Helper function to grab the human variable from storage
  getIsHumanFromStorage() {
    return !!this.store.get(storageKey) || false;
  }

  // Backward-compatible alias
  getIsHumanFromSessionStorage() {
    return !!store.session.get(storageKey) || false;
  }

  // Return boolean indicating if user is a bot
  // ...if it has a bot-like useragent
  // ...or uses webdriver
  // ...or has not performed a human event
  isBot() {
    const { userAgent, webdriver } = helpers.getNavigator();
    const botRegex = new RegExp(`(${botList.join('|')})`);

    // Always check the user agent and webdriver fields first to determine if the user is a bot
    if (Boolean(userAgent.match(botRegex)) || Boolean(webdriver)) {
      return true;
    }

    // If the user hasn't performed a human event, it indicates it is a bot
    if (!this.getIsHumanFromStorage()) {
      return true;
    }

    // Otherwise, it is a human
    return false;
  }
}

module.exports = HumanityCheck;
