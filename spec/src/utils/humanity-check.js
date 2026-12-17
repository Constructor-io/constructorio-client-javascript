/* eslint-disable
  no-underscore-dangle,
  no-restricted-properties,
  import/no-unresolved
*/
const dotenv = require('dotenv');
const chai = require('chai');
const sinon = require('sinon');
const sinonChai = require('sinon-chai');
const chaiAsPromised = require('chai-as-promised');
const store = require('../../../test/utils/store'); // eslint-disable-line import/extensions
const HumanityCheck = require('../../../test/utils/humanity-check'); // eslint-disable-line import/extensions
const helpers = require('../../mocha.helpers');
const jsdom = require('./jsdom-global');

chai.use(chaiAsPromised);
chai.use(sinonChai);
dotenv.config();

const bundled = process.env.BUNDLED === 'true';

describe('ConstructorIO - Utils - Humanity Check', () => {
  // Don't run tests in bundle context, as these tests are for library internals
  if (!bundled) {
    describe('constructor', () => {
      const storageKey = '_constructorio_is_human';
      let cleanup;

      beforeEach(() => {
        global.CLIENT_VERSION = 'cio-mocha';

        cleanup = jsdom();
      });

      afterEach(() => {
        sinon.restore();
        delete global.CLIENT_VERSION;
        cleanup();

        helpers.clearStorage();
      });

      it('Should not have isHuman flag set on initial instantiation', () => {
        const humanity = new HumanityCheck();

        expect(humanity.hasPerformedHumanEvent).to.equal(false);
        expect(store.session.get(storageKey)).to.equal(null);
      });

      it('Should have isHuman flag set if human-like actions are detected', () => {
        const humanity = new HumanityCheck();

        expect(humanity.hasPerformedHumanEvent).to.equal(false);
        helpers.triggerResize();
        expect(humanity.hasPerformedHumanEvent).to.equal(true);
        expect(store.session.get(storageKey)).to.equal(true);
      });

      it('Should keep a human event in memory only when the consent option is false', () => {
        const humanity = new HumanityCheck({ consent: false });

        helpers.triggerResize();

        expect(humanity.hasPerformedHumanEvent).to.equal(true);
        expect(store.session.get(storageKey)).to.equal(null);
      });

      it('Should write a human event kept in memory to storage once the consent option is true', () => {
        const options = { consent: false };
        const humanity = new HumanityCheck(options);

        helpers.triggerResize();
        options.consent = true;
        humanity.persistHumanFlag();

        expect(store.session.get(storageKey)).to.equal(true);
        expect(humanity.isBot()).to.equal(false);
      });

      it('Should not read or write storage on construction when the consent option is false', () => {
        const storageCalls = ['getItem', 'setItem', 'removeItem'].map((method) => sinon.spy(window.Storage.prototype, method));

        new HumanityCheck({ consent: false }); // eslint-disable-line no-new

        storageCalls.forEach((storageCall) => expect(storageCall).to.not.have.been.called);
      });

      it('Should count a human flag stored on an earlier visit once the consent option is true', () => {
        store.session.set(storageKey, true);
        const options = { consent: false };
        const humanity = new HumanityCheck(options);

        options.consent = true;
        humanity.persistHumanFlag();

        expect(humanity.isBot()).to.equal(false);
      });

      it('Should not write anything to storage when no human event was seen and the consent option is true', () => {
        const options = { consent: false };
        const humanity = new HumanityCheck(options);

        options.consent = true;
        humanity.persistHumanFlag();

        expect(store.session.get(storageKey)).to.equal(null);
      });
    });

    describe('humanityCheckLocation', () => {
      const storageKey = '_constructorio_is_human';
      let cleanup;

      beforeEach(() => {
        global.CLIENT_VERSION = 'cio-mocha';

        cleanup = jsdom();
      });

      afterEach(() => {
        delete global.CLIENT_VERSION;
        cleanup();

        helpers.clearStorage();
      });

      it('Should write to sessionStorage by default (no option)', () => {
        const _ = new HumanityCheck();

        helpers.triggerResize();
        expect(store.session.get(storageKey)).to.equal(true);
        expect(store.local.get(storageKey)).to.equal(null);
      });

      it('Should write to sessionStorage when humanityCheckLocation is "session"', () => {
        const _ = new HumanityCheck({ humanityCheckLocation: 'session' });

        helpers.triggerResize();
        expect(store.session.get(storageKey)).to.equal(true);
        expect(store.local.get(storageKey)).to.equal(null);
      });

      it('Should write to localStorage when humanityCheckLocation is "local"', () => {
        const _ = new HumanityCheck({ humanityCheckLocation: 'local' });

        helpers.triggerResize();
        expect(store.local.get(storageKey)).to.equal(true);
        expect(store.session.get(storageKey)).to.equal(null);
      });

      it('Should read existing localStorage value on construction when location is "local"', () => {
        store.local.set(storageKey, true);
        const humanity = new HumanityCheck({ humanityCheckLocation: 'local' });

        expect(humanity.hasPerformedHumanEvent).to.equal(true);
      });

      it('Should NOT read sessionStorage when humanityCheckLocation is "local" (isolation)', () => {
        store.session.set(storageKey, true);
        const humanity = new HumanityCheck({ humanityCheckLocation: 'local' });

        expect(humanity.hasPerformedHumanEvent).to.equal(false);
      });

      it('Should return false from isBot after human action when using localStorage mode', () => {
        const humanity = new HumanityCheck({ humanityCheckLocation: 'local' });

        expect(humanity.isBot()).to.equal(true);
        helpers.triggerResize();
        expect(humanity.isBot()).to.equal(false);
      });
    });

    describe('isBot', () => {
      const storageKey = '_constructorio_is_human';
      let cleanup;
      let defaultAgent;

      beforeEach(() => {
        global.CLIENT_VERSION = 'cio-mocha';
        cleanup = jsdom();

        defaultAgent = window.navigator.userAgent;
      });

      afterEach(() => {
        delete global.CLIENT_VERSION;
        delete window.navigator.webdriver;
        window.navigator.__defineGetter__('userAgent', () => defaultAgent);
        cleanup();

        helpers.clearStorage();
      });

      it('Should return true if it detects a webdriver', () => {
        window.navigator.webdriver = true;
        const humanity = new HumanityCheck();

        expect(humanity.isBot()).to.equal(true);
        expect(store.session.get(storageKey)).to.equal(null);
      });

      it('Should return true if it detects a webdriver and the session variable is set via human-like action', () => {
        window.navigator.webdriver = true;
        const humanity = new HumanityCheck();

        expect(humanity.isBot()).to.equal(true);
        helpers.triggerResize();
        expect(humanity.isBot()).to.equal(true);
        expect(store.session.get(storageKey)).to.equal(true);
      });

      it('Should return true if it detects a bot user agent', () => {
        window.navigator.__defineGetter__('userAgent', () => 'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)');
        const humanity = new HumanityCheck();

        expect(humanity.isBot()).to.equal(true);
        expect(store.session.get(storageKey)).to.equal(null);
      });

      it('Should return true if it detects a bot user agent and the session variable is set via human-like action', () => {
        window.navigator.__defineGetter__('userAgent', () => 'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)');
        const humanity = new HumanityCheck();

        expect(humanity.isBot()).to.equal(true);
        helpers.triggerResize();
        expect(humanity.isBot()).to.equal(true);
        expect(store.session.get(storageKey)).to.equal(true);
      });

      it('Should return true if it does not detect the user is a bot user nor webdriver and the session variable has not been set yet', () => {
        const humanity = new HumanityCheck();

        expect(humanity.isBot()).to.equal(true);
      });

      it('Should return false if it does not detect the user is a bot/webdriver and the session variable is set via human-like action', () => {
        const humanity = new HumanityCheck();

        expect(humanity.isBot()).to.equal(true);
        helpers.triggerResize();
        expect(humanity.isBot()).to.equal(false);
      });
    });
  }
});
