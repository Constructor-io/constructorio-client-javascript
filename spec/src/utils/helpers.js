/* eslint-disable import/no-unresolved, no-unused-expressions */
const dotenv = require('dotenv');
const chai = require('chai');
const chaiAsPromised = require('chai-as-promised');
const sinon = require('sinon');
const CRC32 = require('crc-32');
const sinonChai = require('sinon-chai');
const {
  cleanParams,
  throwHttpErrorFromResponse,
  canUseDOM,
  addEventListener,
  removeEventListener,
  getNavigator,
  isNil,
  getWindowLocation,
  getCanonicalUrl,
  getDocumentReferrer,
  dispatchEvent,
  createCustomEvent,
  hasOrderIdRecord,
  addOrderIdRecord,
  applyNetworkTimeout,
  stringify,
  convertResponseToJson,
  addHTTPSToString,
  trimUrl,
  cleanAndValidateUrl,
  toValidTestCells,
  applyWindowParameterGetters,
  obfuscatePiiRequest,
  decodeURIComponentFully: utilsDecodeFully,
} = require('../../../test/utils/helpers'); // eslint-disable-line import/extensions
const jsdom = require('./jsdom-global');
const store = require('../../../test/utils/store'); // eslint-disable-line import/extensions

const purchaseEventStorageKey = '_constructorio_purchase_order_ids';

chai.use(chaiAsPromised);
chai.use(sinonChai);
dotenv.config();

const bundled = process.env.BUNDLED === 'true';

describe('ConstructorIO - Utils - Helpers', () => {
  if (!bundled) {
    describe('cleanParams', () => {
      it('Should clean up parameters', () => {
        const params = {
          origin_referrer: 'https://test.com/search/pizza?a=bread&b=pizza+burrito',
          filters: {
            size: 'large',
            color: 'green',
          },
          userId: 'boink doink yoink', // contains non-breaking spaces
          section: 'Products',
        };
        const cleanedParams = cleanParams(params);

        expect(cleanedParams).to.deep.equal({
          origin_referrer: 'https://test.com/search/pizza?a=bread&b=pizza+burrito',
          filters: {
            size: 'large',
            color: 'green',
          },
          userId: 'boink doink yoink', // contains non-breaking spaces
          section: 'Products',
        });
      });
    });

    describe('throwHttpErrorFromResponse', () => {
      it('Should throw an error based on the information from the response', async () => {
        const errorMessage = 'Error Message';
        const responseData = {
          status: 400,
          statusText: 'Bad Request',
          url: 'https://constructor.io',
          headers: {
            'x-forwarded-for': '192.168.0.1',
          },
        };

        try {
          await throwHttpErrorFromResponse(new Error(), {
            json: () => new Promise((resolve) => {
              resolve({
                message: errorMessage,
              });
            }),
            ...responseData,
          });
        } catch (e) {
          expect(e.message).to.equal(errorMessage);
          expect(e.status).to.equal(responseData.status);
          expect(e.statusText).to.equal(responseData.statusText);
          expect(e.url).to.equal(responseData.url);
          expect(e.headers).to.deep.equal(responseData.headers);
        }
      });
    });

    describe('canUseDOM', () => {
      it('Should return false if not in a DOM context', () => {
        expect(canUseDOM()).to.equal(false);
      });

      it('Should return true if in a DOM context', () => {
        const cleanup = jsdom();
        expect(canUseDOM()).to.equal(true);
        cleanup();
      });
    });

    describe('addEventListener', () => {
      it('Should add an event listener to the window if in the DOM context', () => {
        const cleanup = jsdom();

        const callback = sinon.stub();
        const clickEvent = new window.Event('click', { bubbles: true });

        addEventListener('click', callback, false);
        document.dispatchEvent(clickEvent);

        expect(callback).to.have.been.called;

        cleanup();
      });

      it('Should not add an event listener to the window if not in a DOM context', () => {
        const callback = sinon.stub();
        addEventListener('click', callback, false);

        try {
          const clickEvent = new window.Event('click', { bubbles: true });
          document.dispatchEvent(clickEvent);
        } catch (e) {
          expect(e.message).to.equal('window is not defined');
          expect(callback).to.not.have.been.called;
        }
      });
    });

    describe('removeEventListener', () => {
      it('Should remove an event listener to the window if in a DOM context', () => {
        const cleanup = jsdom();

        const callback = sinon.stub();
        const clickEvent = new window.Event('click', { bubbles: true });

        addEventListener('click', callback, false);
        document.dispatchEvent(clickEvent);

        expect(callback).to.have.been.calledOnce;

        removeEventListener('click', callback, false);
        document.dispatchEvent(clickEvent);

        // Make sure that the handler was still called only once
        expect(callback).to.have.been.calledOnce;

        cleanup();
      });
    });

    describe('getNavigator', () => {
      it('Should return information about the window navigator property if in a DOM context', () => {
        const cleanup = jsdom();

        const navigatorInfo = {
          userAgent: '',
          webdriver: true,
        };
        Object.defineProperty(window, 'navigator', {
          get: () => navigatorInfo,
        });

        expect(getNavigator()).to.deep.equal(navigatorInfo);

        cleanup();
      });

      it('Should return default information if not in a DOM context', () => {
        expect(getNavigator()).to.deep.equal({
          userAgent: '',
          webdriver: false,
        });
      });
    });

    describe('isNil', () => {
      it('Should return true if the value is null', () => {
        expect(isNil(null)).to.equal(true);
      });

      it('Should return false if the value is not null', () => {
        expect(isNil({})).to.equal(false);
      });
    });

    describe('getWindowLocation', () => {
      it('Should return information about the window location property if in a DOM context', () => {
        const cleanup = jsdom({ url: 'https://constructor.io/home' });

        const location = getWindowLocation();
        expect(location.hostname).to.equal('constructor.io');
        expect(location.protocol).to.equal('https:');
        expect(location.pathname).to.equal('/home');

        cleanup();
      });

      it('Should return empty object if not in a DOM context', () => {
        expect(getWindowLocation()).to.deep.equal({});
      });
    });

    describe('getCanonicalUrl', () => {
      it('Should return android app referrers in a valid url structure', () => {
        const cleanup = jsdom();

        const canonicalUrl = 'android-app://com.google.android.googlequicksearchbox/';
        const canonicalEle = document.querySelector('[rel=canonical]');
        canonicalEle.setAttribute('href', canonicalUrl);

        expect(getCanonicalUrl()).to.equal('https://com.google.android.googlequicksearchbox/');

        cleanup();
      });

      it('Should return the canonical URL from the DOM link element', () => {
        const cleanup = jsdom();

        const canonicalUrl = 'https://constructor.io/products/item';
        const canonicalEle = document.querySelector('[rel=canonical]');
        canonicalEle.setAttribute('href', canonicalUrl);

        expect(getCanonicalUrl()).to.equal(canonicalUrl);

        cleanup();
      });

      it('Should return a complete URL when given a relative canonical URL', () => {
        const cleanup = jsdom();

        const relativeUrl = '/products/item';
        const canonicalEle = document.querySelector('[rel=canonical]');
        canonicalEle.setAttribute('href', relativeUrl);

        const result = getCanonicalUrl();
        expect(result).to.include(relativeUrl);
        expect(result).to.match(/^https?:\/\//);

        cleanup();
      });

      it('Should return null when canonical link element does not exist', () => {
        const cleanup = jsdom();
        const canonicalEle = document.querySelector('[rel=canonical]');
        canonicalEle.remove();

        expect(getCanonicalUrl()).to.be.null;
        cleanup();
      });

      it('Should return null when href attribute is empty', () => {
        const cleanup = jsdom();
        const canonicalEle = document.querySelector('[rel=canonical]');
        canonicalEle.setAttribute('href', '');

        expect(getCanonicalUrl()).to.be.null;
        cleanup();
      });

      it('Should return null when not in a DOM context', () => {
        expect(getCanonicalUrl()).to.be.null;
      });
    });

    describe('getDocumentReferrer', () => {
      it('Should return android app referrers in a valid url structure', () => {
        const cleanup = jsdom();

        const referrerUrl = 'android-app://com.google.android.googlequicksearchbox/';
        Object.defineProperty(document, 'referrer', {
          value: referrerUrl,
          configurable: true,
        });

        expect(getDocumentReferrer()).to.equal('https://com.google.android.googlequicksearchbox/');

        cleanup();
      });

      it('Should return the referrer URL from the document', () => {
        const cleanup = jsdom();

        const referrerUrl = 'https://constructor.io/products/item';
        Object.defineProperty(document, 'referrer', {
          value: referrerUrl,
          configurable: true,
        });

        expect(getDocumentReferrer()).to.equal(referrerUrl);

        cleanup();
      });

      it('Should return null for a relative url', () => {
        const cleanup = jsdom();

        const relativeUrl = '/products/item';
        Object.defineProperty(document, 'referrer', {
          value: relativeUrl,
          configurable: true,
        });

        const result = getDocumentReferrer();
        expect(result).to.be.null;

        cleanup();
      });

      it('Should return null when referrer is empty', () => {
        const cleanup = jsdom();

        Object.defineProperty(document, 'referrer', {
          value: '',
          configurable: true,
        });

        expect(getDocumentReferrer()).to.be.null;
        cleanup();
      });

      it('Should return null when not in a DOM context', () => {
        expect(getDocumentReferrer()).to.be.null;
      });
    });

    describe('dispatchEvent', () => {
      it('Should dispatch an event if in a DOM context', () => {
        const cleanup = jsdom();

        const windowDispatch = sinon.spy(window, 'dispatchEvent');
        dispatchEvent(new window.Event('click'));
        expect(windowDispatch).to.have.been.called;

        cleanup();
      });
    });

    describe('createCustomEvent', () => {
      it('Should create a custom event if in a DOM context', () => {
        const cleanup = jsdom();

        const eventName = 'custom.event';
        const eventDetails = { a: 1, b: 2 };
        const customEvent = createCustomEvent(eventName, eventDetails);

        expect(customEvent.type).to.equal(eventName);
        expect(customEvent.detail).to.deep.equal(eventDetails);

        cleanup();
      });

      it('Should not create a custom event if not in a DOM context', () => {
        expect(createCustomEvent('cio.loaded', { a: 1, b: 2 })).to.equal(null);
      });
    });

    describe('hasOrderIdRecord', () => {
      const orderId = '12345';

      afterEach(() => {
        store.local.clear();
      });

      it('Should return true if the order id already exists from a previous purchase event', () => {
        store.local.set(purchaseEventStorageKey, [CRC32.str(orderId)]);
        expect(hasOrderIdRecord({ orderId })).to.equal(true);
      });

      it('Should return null if the order id does not already exist', () => {
        expect(hasOrderIdRecord({ orderId })).to.equal(null);
      });

      it('Should return null if the order id is repeated but for a different apiKey', () => {
        expect(hasOrderIdRecord({ orderId, apiKey: 'test-key' })).to.equal(null);
      });

      it('Should return true if the order id is repeated but for a different apiKey', () => {
        store.local.set(purchaseEventStorageKey, [CRC32.str(`test-key-${orderId}`)]);
        expect(hasOrderIdRecord({ orderId, apiKey: 'test-key' })).to.equal(true);
      });
    });

    describe('addOrderIdRecord', () => {
      const orderId = '67890';
      const orderId2 = '51231';
      const orderId3 = '45124';

      afterEach(() => {
        store.local.clear();
      });

      it('Should add the order id to the purchase event storage', () => {
        const orderIds = store.local.get(purchaseEventStorageKey);
        expect(orderIds).to.equal(null);

        addOrderIdRecord({ orderId });
        const newOrderIds = store.local.get(purchaseEventStorageKey);
        const newOrderIdExists = newOrderIds.includes(CRC32.str(orderId));

        expect(newOrderIdExists).to.equal(true);
      });

      it('Should limit order ids to 10', () => {
        let orderIds = store.local.get(purchaseEventStorageKey);
        expect(orderIds).to.equal(null);

        store.local.set(purchaseEventStorageKey, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
        orderIds = store.local.get(purchaseEventStorageKey);
        expect(orderIds).to.eql([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);

        addOrderIdRecord({ orderId });
        const newOrderIds = store.local.get(purchaseEventStorageKey);

        expect(newOrderIds).to.eql([3, 4, 5, 6, 7, 8, 9, 10, 11, CRC32.str(orderId)]);
      });

      it('Should not add duplicate order ids to the purchase event storage', () => {
        const orderIds = store.local.get(purchaseEventStorageKey);
        expect(orderIds).to.equal(null);

        addOrderIdRecord({ orderId });
        addOrderIdRecord({ orderId });
        const newOrderIds = store.local.get(purchaseEventStorageKey);
        const newOrderIdExists = newOrderIds.includes(CRC32.str(orderId));

        expect(newOrderIds.length).to.equal(1);
        expect(newOrderIdExists).to.equal(true);
      });

      it('Should allow adding of duplicate order ids for different keys to the purchase event storage', () => {
        const orderIds = store.local.get(purchaseEventStorageKey);
        const apiKey1 = 'test-key-1';
        const apiKey2 = 'test-key-2';

        expect(orderIds).to.equal(null);

        addOrderIdRecord({ orderId, apiKey: apiKey1 });
        addOrderIdRecord({ orderId, apiKey: apiKey2 });
        const newOrderIds = store.local.get(purchaseEventStorageKey);

        expect(newOrderIds.length).to.equal(2);
      });

      it('Should keep a history of order ids', () => {
        const orderIds = store.local.get(purchaseEventStorageKey);
        expect(orderIds).to.equal(null);

        addOrderIdRecord({ orderId });
        addOrderIdRecord({ orderId: orderId2 });
        addOrderIdRecord({ orderId: orderId3 });
        const newOrderIds = store.local.get(purchaseEventStorageKey);

        expect(Object.keys(newOrderIds).length).to.equal(3);
        expect(newOrderIds.includes(CRC32.str(orderId))).to.equal(true);
        expect(newOrderIds.includes(CRC32.str(orderId2))).to.equal(true);
        expect(newOrderIds.includes(CRC32.str(orderId3))).to.equal(true);
      });
    });

    describe('applyNetworkTimeout', () => {
      it('Should send an abort signal to the controller using the networkParameter timeout', (done) => {
        const controller = new AbortController();

        expect(controller.signal.aborted).to.equal(false);
        applyNetworkTimeout(null, { timeout: 50 }, controller);

        setTimeout(() => {
          expect(controller.signal.aborted).to.equal(true);
          done();
        }, 100);
      });

      it('Should send an abort signal to the controller using the options timeout', (done) => {
        const controller = new AbortController();

        expect(controller.signal.aborted).to.equal(false);
        applyNetworkTimeout({ networkParameters: { timeout: 50 } }, null, controller);

        setTimeout(() => {
          expect(controller.signal.aborted).to.equal(true);
          done();
        }, 100);
      });

      it('Should prefer timeout value from networkParameters (second parameter) over global options (first parameter)', (done) => {
        const controller = new AbortController();

        expect(controller.signal.aborted).to.equal(false);
        applyNetworkTimeout({ networkParameters: { timeout: 100 } }, { timeout: 50 }, controller);

        setTimeout(() => {
          expect(controller.signal.aborted).to.equal(true);
          done();
        }, 75);
      });
    });

    describe('stringify', () => {
      it('Should stringify falsy values', () => {
        expect(stringify(undefined)).to.equal('');
        expect(stringify(null)).to.equal('');
        expect(stringify(false)).to.equal('');
        expect(stringify({ a: false })).to.equal('a=false');
        expect(stringify({ a: { b: { c: false } } })).to.equal('a%5Bb%5D%5Bc%5D=false');
      });

      it('Should stringify emojis', () => {
        expect(stringify({ a: '👍' })).to.equal('a=%F0%9F%91%8D');
        expect(stringify({ '😀': 'b' })).to.equal('%F0%9F%98%80=b');
        expect(stringify({ 'facet😀': '👍' })).to.equal('facet%F0%9F%98%80=%F0%9F%91%8D');
      });

      it('Should stringify complex values', () => {
        expect(stringify({ a: 1, b: 2 })).to.equal('a=1&b=2');
        expect(stringify({ a: 'A_Z' })).to.equal('a=A_Z');
        expect(stringify({ a: '€' })).to.equal('a=%E2%82%AC');
        expect(stringify({ a: '' })).to.equal('a=%EE%80%80');
        expect(stringify({ a: 'א' })).to.equal('a=%D7%90');
        expect(stringify({ a: '𐐷' })).to.equal('a=%F0%90%90%B7');
        expect(stringify({ a: { b: ['g'] } })).to.equal('a%5Bb%5D=g');
        expect(stringify({ a: { b: 'c', d: 'e' } })).to.equal('a%5Bb%5D=c&a%5Bd%5D=e');
      });

      it('Should stringify the object into correct format', () => {
        const obj = {
          a: '1',
          b: ['1,2'],
          c: ['2', '3'],
          d: [true, false],
          e: { f: ['g', 'h'] },
          i: undefined,
          j: null,
        };
        const stringified = stringify(obj);

        expect(stringified).to.equal('a=1&b=1%2C2&c=2&c=3&d=true&d=false&e%5Bf%5D=g&e%5Bf%5D=h');
      });
    });

    describe('convertResponseToJson', () => {
      it('Should return valid JSON response', () => {
        const responseData = { testKey: 'testValue' };
        const response = {
          ok: true,
          json: async () => Promise.resolve(responseData),
        };

        return expect(convertResponseToJson(response)).to.eventually.deep.equal(responseData);
      });

      it('Should return error if response cannot be converted to json', () => {
        const response = {
          ok: true,
          code: 500,
          json: async () => { throw Error('invalid JSON'); },
          text: async () => 'plaintext response',
        };

        return expect(convertResponseToJson(response)).to.eventually.be.rejectedWith('Server responded with an invalid JSON object. Response code: 500, Response: plaintext response');
      });

      it('Should return error if response is not ok', () => {
        const response = {
          ok: false,
          code: 500,
          json: async () => { throw Error('invalid JSON'); },
          text: async () => 'plaintext response',
        };

        return expect(convertResponseToJson(response)).to.eventually.be.rejectedWith('invalid JSON');
      });
    });

    describe('addHTTPSToString', () => {
      describe('when allowHttp is not given', () => {
        it('Should return the url without any modification', () => {
          const testUrl = 'https://www.constructor.io';

          expect(addHTTPSToString(testUrl)).to.equal(testUrl);
        });

        it('Should return url with no protocol with https at the beginning', () => {
          const testUrl = 'www.constructor.io';
          const expectedUrl = 'https://www.constructor.io';

          expect(addHTTPSToString(testUrl)).to.equal(expectedUrl);
        });

        it('Should return url with an http protocol with https at the beginning', () => {
          const testUrl = 'http://www.constructor.io';
          const expectedUrl = 'https://www.constructor.io';

          expect(addHTTPSToString(testUrl)).to.equal(expectedUrl);
        });

        it('Should not replace "http" in the middle of the url', () => {
          const testUrl = 'http://www.constructor.io/http/';
          const expectedUrl = 'https://www.constructor.io/http/';

          expect(addHTTPSToString(testUrl)).to.equal(expectedUrl);
        });

        it('Should return null if param is not a string', () => {
          const testUrl = {};

          expect(addHTTPSToString(testUrl)).to.equal(null);
        });
      });
      describe('when allowHttp is true', () => {
        it('Should return the url without any modification', () => {
          const testUrl = 'https://www.constructor.io';

          expect(addHTTPSToString(testUrl, true)).to.equal(testUrl);
        });

        it('Should return url with no protocol with https at the beginning', () => {
          const testUrl = 'www.constructor.io';
          const expectedUrl = 'https://www.constructor.io';

          expect(addHTTPSToString(testUrl, true)).to.equal(expectedUrl);
        });

        it('Should return url with an http protocol without any modification', () => {
          const testUrl = 'http://localhost:8080';

          expect(addHTTPSToString(testUrl, true)).to.equal(testUrl);
        });

        it('Should not replace "http" in the middle of the url', () => {
          const testUrl = 'http://www.constructor.io/http/';

          expect(addHTTPSToString(testUrl, true)).to.equal(testUrl);
        });

        it('Should return null if param is not a string', () => {
          const testUrl = {};

          expect(addHTTPSToString(testUrl, true)).to.equal(null);
        });
      });
    });

    describe('trimUrl', () => {
      it('Should return the URL as-is if it is under the max length', () => {
        const testUrl = new URL('https://www.constructor.io/search?q=test');
        const result = trimUrl(testUrl);

        expect(result).to.equal('https://www.constructor.io/search?q=test');
      });

      it('Should remove the longest parameter when URL exceeds max length', () => {
        const longValue = 'a'.repeat(2000);
        const testUrl = new URL(`https://www.constructor.io/search?short=b&long=${longValue}`);
        const result = trimUrl(testUrl, 100);

        expect(result).to.include('short=b');
        expect(result).to.not.include('long=');
        expect(result.length).to.be.at.most(100);
      });

      it('Should remove multiple parameters starting with the longest', () => {
        const testUrl = new URL('https://www.constructor.io/search?a=1&b=22&c=333&d=4444');
        const result = trimUrl(testUrl, 50);

        expect(result.length).to.be.at.most(50);
      });

      it('Should truncate URL if removing all parameters is not enough', () => {
        const longPath = 'a'.repeat(2000);
        const testUrl = new URL(`https://www.constructor.io/${longPath}`);
        const result = trimUrl(testUrl, 100);

        expect(result.length).to.equal(100);
      });

      it('Should use custom maxLen parameter', () => {
        const testUrl = new URL('https://www.constructor.io/search?param=value');
        const customMaxLen = 30;
        const result = trimUrl(testUrl, customMaxLen);

        expect(result.length).to.be.at.most(customMaxLen);
      });
    });

    describe('cleanAndValidateUrl', () => {
      it('Should return a valid URL string', () => {
        const testUrl = 'https://www.constructor.io/search?q=test';
        const result = cleanAndValidateUrl(testUrl);

        expect(result).to.equal(testUrl);
      });

      it('Should handle android-app referrers by converting to https', () => {
        const androidUrl = 'android-app://com.google.android.googlequicksearchbox/path';
        const result = cleanAndValidateUrl(androidUrl);

        expect(result).to.include('https://');
        expect(result).to.include('com.google.android.googlequicksearchbox');
      });

      it('Should return null for invalid URLs', () => {
        const invalidUrl = 'not a valid url';
        const result = cleanAndValidateUrl(invalidUrl);

        expect(result).to.be.null;
      });

      it('Should handle relative URLs with baseUrl', () => {
        const relativeUrl = '/search?q=test';
        const baseUrl = 'https://www.constructor.io';
        const result = cleanAndValidateUrl(relativeUrl, baseUrl);

        expect(result).to.include('https://www.constructor.io/search?q=test');
      });

      it('Should trim URLs that exceed max length', () => {
        const longValue = 'a'.repeat(2000);
        const testUrl = `https://www.constructor.io/search?param=${longValue}`;
        const result = cleanAndValidateUrl(testUrl);

        expect(result).to.not.be.null;
        expect(result.length).to.be.at.most(2000);
      });
    });

    describe('obfuscatePiiRequest', () => {
      const baseUrl = 'https://ac.cnstrc.com/behavior?';
      const getParam = (url, name) => new URL(url).searchParams.get(name);

      it('Should obfuscate an encoded email in a query value', () => {
        const url = `${baseUrl}${stringify({ term: 'john@example.com', key: 'key_test' })}`;

        expect(obfuscatePiiRequest(url)).to.equal(`${baseUrl}term=<email_omitted>&key=key_test`);
      });

      it('Should obfuscate an encoded phone number in a query value', () => {
        const url = `${baseUrl}${stringify({ term: '+12363334011', key: 'key_test' })}`;

        expect(obfuscatePiiRequest(url)).to.equal(`${baseUrl}term=<phone_omitted>&key=key_test`);
      });

      it('Should obfuscate an encoded email in a path segment', () => {
        const url = 'https://ac.cnstrc.com/autocomplete/john%40example.com/search?key=key_test';

        expect(obfuscatePiiRequest(url)).to.equal('https://ac.cnstrc.com/autocomplete/<email_omitted>/search?key=key_test');
      });

      it('Should obfuscate an email in a document_referrer query value and keep the rest of the referrer', () => {
        const documentReferrer = 'https://shop.com/reset?email=john@example.com&step=2';
        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;
        const obfuscatedUrl = obfuscatePiiRequest(url);

        expect(getParam(obfuscatedUrl, 'document_referrer')).to.equal('https://shop.com/reset?email=<email_omitted>&step=2');
        expect(getParam(obfuscatedUrl, 'key')).to.equal('key_test');
      });

      it('Should obfuscate an encoded email in a document_referrer query value', () => {
        const documentReferrer = 'https://shop.com/reset?email=john%40example.com';
        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;

        expect(getParam(obfuscatePiiRequest(url), 'document_referrer')).to.equal('https://shop.com/reset?email=<email_omitted>');
      });

      it('Should obfuscate an email in a document_referrer path segment', () => {
        const documentReferrer = 'https://shop.com/users/john@example.com/orders';
        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;

        expect(getParam(obfuscatePiiRequest(url), 'document_referrer')).to.equal('https://shop.com/users/<email_omitted>/orders');
      });

      it('Should obfuscate an email in a link nested in the document_referrer', () => {
        const returnTo = 'https://shop.com/account?email=john@example.com';
        const documentReferrer = `https://shop.com/login?return_to=${encodeURIComponent(returnTo)}`;
        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;
        const maskedReferrer = getParam(obfuscatePiiRequest(url), 'document_referrer');

        expect(new URL(maskedReferrer).searchParams.get('return_to')).to.equal('https://shop.com/account?email=<email_omitted>');
      });

      it('Should obfuscate the whole value when an email is nested deeper than the max depth', () => {
        let documentReferrer = 'https://shop.com/?email=john@example.com';

        for (let i = 0; i < 5; i += 1) {
          documentReferrer = `https://shop.com/?next=${encodeURIComponent(documentReferrer)}`;
        }

        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;
        const obfuscatedUrl = obfuscatePiiRequest(url);

        expect(obfuscatedUrl).to.include('email_omitted');
        expect(obfuscatedUrl).to.not.include('john');
      });

      it('Should obfuscate a document_referrer with an email outside its path and query', () => {
        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: 'https://john@example.com/' })}`;

        expect(getParam(obfuscatePiiRequest(url), 'document_referrer')).to.equal('<email_omitted>');
      });

      it('Should not change a document_referrer without PII', () => {
        const documentReferrer = 'https://shop.com/search?q=red%20shoes&utm_source=newsletter';
        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;

        expect(obfuscatePiiRequest(url)).to.equal(url);
      });

      it('Should not change a document_referrer without PII that a url parser would normalize', () => {
        const documentReferrer = 'https://SHOP.com:443/a b/"x"/./c?q=red shoes#top';
        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;

        expect(obfuscatePiiRequest(url)).to.equal(url);
      });

      it('Should obfuscate an email in a document_referrer path segment removed by a dot segment', () => {
        ['https://shop.com/a/john@example.com/../b', 'https://shop.com/a/john%40example.com/%2e%2e/b'].forEach((documentReferrer) => {
          const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;
          const obfuscatedUrl = obfuscatePiiRequest(url);

          expect(getParam(obfuscatedUrl, 'document_referrer')).to.include('/a/<email_omitted>/');
          expect(obfuscatedUrl).to.not.include('john');
        });
      });

      it('Should obfuscate a double-encoded email in a document_referrer query value', () => {
        const documentReferrer = 'https://shop.com/reset?email=john%2540example.com&step=2';
        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;

        expect(getParam(obfuscatePiiRequest(url), 'document_referrer')).to.equal('https://shop.com/reset?email=<email_omitted>&step=2');
      });

      it('Should obfuscate an encoded email in a document_referrer fragment', () => {
        const documentReferrer = 'https://shop.com/account#email=john%40example.com&tab=2';
        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;

        expect(getParam(obfuscatePiiRequest(url), 'document_referrer')).to.equal('https://shop.com/account#email=<email_omitted>&tab=2');
      });

      it('Should obfuscate a form-encoded phone number in a document_referrer query value', () => {
        const documentReferrer = 'https://shop.com/reset?phone=%2B1+236+333+4011';
        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;

        expect(getParam(obfuscatePiiRequest(url), 'document_referrer')).to.equal('https://shop.com/reset?phone=<phone_omitted>');
      });

      [
        { name: 'phone number', value: '+12363334011', replaceWith: '<phone_omitted>' },
        { name: 'card number', value: '4111111111111111', replaceWith: '<credit_omitted>' },
      ].forEach(({ name, value, replaceWith }) => {
        it(`Should obfuscate the whole value when a ${name} is nested deeper than the max depth`, () => {
          let documentReferrer = `https://shop.com/?number=${encodeURIComponent(value)}`;

          for (let i = 0; i < 5; i += 1) {
            documentReferrer = `https://shop.com/?next=${encodeURIComponent(documentReferrer)}`;
          }

          const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;
          const obfuscatedUrl = obfuscatePiiRequest(url);

          expect(decodeURIComponent(obfuscatedUrl)).to.include(replaceWith.slice(1, -1));
          expect(utilsDecodeFully(obfuscatedUrl)).to.not.include(value);
        });

        it(`Should obfuscate a ${name} in a scheme-less origin_referrer`, () => {
          const url = `${baseUrl}${stringify({ key: 'key_test', origin_referrer: `shop.com/users/${value}` })}`;

          expect(getParam(obfuscatePiiRequest(url), 'origin_referrer')).to.equal(replaceWith);
        });
      });

      it('Should obfuscate an email in a mailto document_referrer', () => {
        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: 'mailto:john@example.com' })}`;

        expect(getParam(obfuscatePiiRequest(url), 'document_referrer')).to.equal('<email_omitted>');
      });

      it('Should obfuscate a deeply nested url with many delimiters in linear time', () => {
        const documentReferrer = `https://shop.com/p?${'?'.repeat(50000)}`;
        const url = `${baseUrl}${stringify({ key: 'key_test', document_referrer: documentReferrer })}`;
        const start = Date.now();

        expect(obfuscatePiiRequest(url)).to.equal(url);
        expect(Date.now() - start).to.be.below(1000);
      });

      it('Should still obfuscate other values when one value cannot be decoded', () => {
        const url = `${baseUrl}bad=%E0%A4%A&term=john%40example.com`;

        expect(obfuscatePiiRequest(url)).to.equal(`${baseUrl}bad=%E0%A4%A&term=<email_omitted>`);
      });

      it('Should return the input unchanged when it is not a url', () => {
        expect(obfuscatePiiRequest('not a url john@example.com')).to.equal('not a url john@example.com');
      });
    });

    describe('applyWindowParameterGetters', () => {
      const jsdomLocal = require('./jsdom-global');
      let cleanup;

      beforeEach(() => {
        cleanup = jsdomLocal({ url: 'http://localhost' });
      });

      afterEach(() => {
        delete window.cnstrc;
        delete window.cnstrcUserId;
        delete window.cnstrcTestCells;
        delete window.cnstrcUserSegments;
        cleanup();
      });

      it('Should fall back to window.cnstrc.userId when options.userId is absent', () => {
        window.cnstrc = { userId: 'cnstrc-user' };
        const options = {};
        applyWindowParameterGetters(options);
        expect(options.userId).to.equal('cnstrc-user');
      });

      it('Should fall back to window.cnstrcUserId when window.cnstrc does not exist', () => {
        window.cnstrcUserId = 'global-user';
        const options = {};
        applyWindowParameterGetters(options);
        expect(options.userId).to.equal('global-user');
      });

      it('Should prefer window.cnstrc.userId over window.cnstrcUserId', () => {
        window.cnstrc = { userId: 'cnstrc-user' };
        window.cnstrcUserId = 'global-user';
        const options = {};
        applyWindowParameterGetters(options);
        expect(options.userId).to.equal('cnstrc-user');
      });

      it('Should use options.userId when provided (priority over window globals)', () => {
        window.cnstrc = { userId: 'cnstrc-user' };
        const options = { userId: 'options-user' };
        applyWindowParameterGetters(options);
        expect(options.userId).to.equal('options-user');
      });

      it('Should ignore non-string userId from window globals', () => {
        window.cnstrc = { userId: 12345 };
        window.cnstrcUserId = { notAString: true };
        const options = {};
        applyWindowParameterGetters(options);
        expect(options.userId).to.be.undefined;
      });

      it('Should ignore empty string userId from window globals', () => {
        window.cnstrc = { userId: '' };
        const options = {};
        applyWindowParameterGetters(options);
        expect(options.userId).to.be.undefined;
      });

      it('Should fall back to window.cnstrc.testCells when options.testCells is empty', () => {
        window.cnstrc = { testCells: { foo: 'bar' } };
        const options = { testCells: {} };
        applyWindowParameterGetters(options);
        expect(options.testCells).to.deep.equal({ foo: 'bar' });
      });

      it('Should fall back to window.cnstrcTestCells when window.cnstrc does not exist', () => {
        window.cnstrcTestCells = { baz: 'qux' };
        const options = { testCells: {} };
        applyWindowParameterGetters(options);
        expect(options.testCells).to.deep.equal({ baz: 'qux' });
      });

      it('Should prefer window.cnstrc.testCells over window.cnstrcTestCells', () => {
        window.cnstrc = { testCells: { foo: 'bar' } };
        window.cnstrcTestCells = { baz: 'qux' };
        const options = { testCells: {} };
        applyWindowParameterGetters(options);
        expect(options.testCells).to.deep.equal({ foo: 'bar' });
      });

      it('Should use options.testCells when provided (priority over window globals)', () => {
        window.cnstrc = { testCells: { foo: 'bar' } };
        const options = { testCells: { mine: 'value' } };
        applyWindowParameterGetters(options);
        expect(options.testCells).to.deep.equal({ mine: 'value' });
      });

      it('Should validate testCells from window through toValidTestCells', () => {
        window.cnstrc = { testCells: { valid: 'yes', invalid: null, num: 123 } };
        const options = { testCells: {} };
        applyWindowParameterGetters(options);
        expect(options.testCells).to.deep.equal({ valid: 'yes' });
      });

      it('Should ignore non-object testCells from window globals', () => {
        window.cnstrc = { testCells: 'not-an-object' };
        window.cnstrcTestCells = [1, 2, 3];
        const options = { testCells: {} };
        applyWindowParameterGetters(options);
        expect(options.testCells).to.be.undefined;
      });

      it('Should fall back to window.cnstrc.userSegments when options.segments is empty', () => {
        window.cnstrc = { userSegments: ['seg1', 'seg2'] };
        const options = { segments: [] };
        applyWindowParameterGetters(options);
        expect(options.segments).to.deep.equal(['seg1', 'seg2']);
      });

      it('Should fall back to window.cnstrcUserSegments when window.cnstrc does not exist', () => {
        window.cnstrcUserSegments = ['seg3'];
        const options = {};
        applyWindowParameterGetters(options);
        expect(options.segments).to.deep.equal(['seg3']);
      });

      it('Should prefer window.cnstrc.userSegments over window.cnstrcUserSegments', () => {
        window.cnstrc = { userSegments: ['seg1'] };
        window.cnstrcUserSegments = ['seg2'];
        const options = {};
        applyWindowParameterGetters(options);
        expect(options.segments).to.deep.equal(['seg1']);
      });

      it('Should use options.segments when provided (priority over window globals)', () => {
        window.cnstrc = { userSegments: ['window-seg'] };
        const options = { segments: ['option-seg'] };
        applyWindowParameterGetters(options);
        expect(options.segments).to.deep.equal(['option-seg']);
      });

      it('Should ignore non-array userSegments from window globals', () => {
        window.cnstrc = { userSegments: 'not-an-array' };
        window.cnstrcUserSegments = { notArray: true };
        const options = {};
        applyWindowParameterGetters(options);
        expect(options.segments).to.be.undefined;
      });

      it('Should ignore empty array userSegments from window globals', () => {
        window.cnstrc = { userSegments: [] };
        const options = {};
        applyWindowParameterGetters(options);
        expect(options.segments).to.be.undefined;
      });

      it('Should allow setting values via setter after getters are applied', () => {
        window.cnstrc = { userId: 'cnstrc-user' };
        const options = {};
        applyWindowParameterGetters(options);
        expect(options.userId).to.equal('cnstrc-user');
        options.userId = 'new-user';
        expect(options.userId).to.equal('new-user');
      });

      it('Should read latest window globals at access time', () => {
        const options = {};
        applyWindowParameterGetters(options);
        expect(options.userId).to.be.undefined;
        window.cnstrc = { userId: 'late-user' };
        expect(options.userId).to.equal('late-user');
      });
    });
  }

  describe('toValidTestCells', () => {
    it('Should return an empty object for null input', () => {
      expect(toValidTestCells(null)).to.deep.equal({});
    });

    it('Should return an empty object for undefined input', () => {
      expect(toValidTestCells(undefined)).to.deep.equal({});
    });

    it('Should return an empty object for an empty object input', () => {
      expect(toValidTestCells({})).to.deep.equal({});
    });

    it('Should return an empty object for an array input', () => {
      expect(toValidTestCells(['foo'])).to.deep.equal({});
    });

    it('Should return an empty object for a string input', () => {
      expect(toValidTestCells('foo')).to.deep.equal({});
    });

    it('Should return an empty object for a number input', () => {
      expect(toValidTestCells(123)).to.deep.equal({});
    });

    it('Should filter out entries with null values', () => {
      expect(toValidTestCells({ key: null })).to.deep.equal({});
    });

    it('Should filter out entries with undefined values', () => {
      expect(toValidTestCells({ key: undefined })).to.deep.equal({});
    });

    it('Should filter out entries with numeric values', () => {
      expect(toValidTestCells({ key: 123 })).to.deep.equal({});
    });

    it('Should filter out entries with object values', () => {
      expect(toValidTestCells({ key: { nested: 'value' } })).to.deep.equal({});
    });

    it('Should filter out entries with boolean values', () => {
      expect(toValidTestCells({ key: true })).to.deep.equal({});
    });

    it('Should filter out entries with empty string values', () => {
      expect(toValidTestCells({ key: '' })).to.deep.equal({});
    });

    it('Should keep entries with valid non-empty string values', () => {
      expect(toValidTestCells({ key: 'valid' })).to.deep.equal({ key: 'valid' });
    });

    it('Should keep only valid string entries from mixed input', () => {
      const input = {
        valid1: 'bar',
        nullVal: null,
        numVal: 123,
        valid2: 'baz',
        emptyStr: '',
        objVal: {},
        undefVal: undefined,
      };
      expect(toValidTestCells(input)).to.deep.equal({ valid1: 'bar', valid2: 'baz' });
    });
  });
});
