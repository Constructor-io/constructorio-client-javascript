/* eslint-disable no-unused-expressions, import/no-unresolved, func-names */
const dotenv = require('dotenv');
const chai = require('chai');
const chaiAsPromised = require('chai-as-promised');
const sinon = require('sinon');
const sinonChai = require('sinon-chai');
const fs = require('fs');
const helpers = require('../../mocha.helpers');
const jsdom = require('../utils/jsdom-global');
let ConstructorIO = require('../../../test/constructorio'); // eslint-disable-line import/extensions

chai.use(chaiAsPromised);
chai.use(sinonChai);
dotenv.config();

const piaApiKey = process.env.TEST_PIA_REQUEST_API_KEY;
const clientVersion = 'cio-mocha';
const bundled = process.env.BUNDLED === 'true';
const skipNetworkTimeoutTests = process.env.SKIP_NETWORK_TIMEOUT_TESTS === 'true';
const bundledDescriptionSuffix = bundled ? ' - Bundled' : '';

describe(`ConstructorIO - Pia${bundledDescriptionSuffix}`, () => {
  const validItemId = '149100215';
  const validQuestion = 'What material is this made of?';
  const jsdomOptions = { url: 'http://localhost' };
  let cleanup;

  if (bundled) {
    jsdomOptions.src = fs.readFileSync(`./dist/constructorio-client-javascript-${process.env.PACKAGE_VERSION}.js`, 'utf-8');
  }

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

  describe('getSuggestedQuestions', () => {
    it('Should return a result provided a valid apiKey and itemId', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/suggested-questions'));

      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
      });

      return pia.getSuggestedQuestions(validItemId).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('questions').to.be.an('array');
        expect(res.questions.length).to.be.greaterThan(0);
        expect(res.questions[0]).to.have.property('value').to.be.a('string');
        expect(fetchSpy).to.have.been.called;
        expect(requestedUrlParams).to.have.property('key');
        expect(requestedUrlParams).to.have.property('i');
        expect(requestedUrlParams).to.have.property('s');
        expect(requestedUrlParams).to.have.property('c').to.equal(clientVersion);
        expect(requestedUrlParams).to.have.property('_dt');
        expect(requestedUrlParams).to.have.property('item_id').to.equal(validItemId);
      });
    });

    it('Should return a result provided a valid apiKey, itemId and variationId', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/suggested-questions'));

      const variationId = 'variation-123';
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
      });

      return pia.getSuggestedQuestions(validItemId, { variationId }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('variation_id').to.equal(variationId);
      });
    });

    it('Should return a result provided a valid apiKey, itemId and numResults', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/suggested-questions'));

      const numResults = 2;
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
      });

      return pia.getSuggestedQuestions(validItemId, { numResults }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('questions').to.be.an('array');
        expect(requestedUrlParams).to.have.property('num_results').to.equal(numResults.toString());
      });
    });

    it('Should return a result provided a valid apiKey, itemId and user id', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/suggested-questions'));

      const userId = 'user-id';
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
        userId,
      });

      return pia.getSuggestedQuestions(validItemId).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('ui').to.equal(userId);
      });
    });

    it('Should return a result provided a valid apiKey, itemId and segments', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/suggested-questions'));

      const segments = ['foo', 'bar'];
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
        segments,
      });

      return pia.getSuggestedQuestions(validItemId).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('us').to.deep.equal(segments);
      });
    });

    it('Should pass threadId as a query parameter when provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/suggested-questions'));

      const threadId = '550e8400-e29b-41d4-a716-446655440000';
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
      });

      return pia.getSuggestedQuestions(validItemId, { threadId }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('thread_id').to.equal(threadId);
      });
    });

    it('Should pass pre_filter_expression as a query parameter when provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/suggested-questions'));

      const preFilterExpression = { brand: 'apple' };
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
      });

      return pia.getSuggestedQuestions(validItemId, { preFilterExpression }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('pre_filter_expression').to.equal(JSON.stringify(preFilterExpression));
      });
    });

    it('Should be rejected if response is malformed', () => {
      const malformedFetch = () => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ bad: 'response' }),
      });
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: malformedFetch,
      });

      return expect(pia.getSuggestedQuestions(validItemId)).to.eventually.be.rejectedWith('getSuggestedQuestions response data is malformed');
    });

    it('Should be rejected if no itemId is provided', () => {
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
      });

      return expect(pia.getSuggestedQuestions(null)).to.eventually.be.rejected;
    });

    it('Should be rejected if an invalid apiKey is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/invalid-api-key'));

      const { agent: { pia } } = new ConstructorIO({
        apiKey: 'invalidKey',
        fetch: fetchSpy,
      });

      return expect(pia.getSuggestedQuestions(validItemId)).to.eventually.be.rejected;
    });

    if (!skipNetworkTimeoutTests) {
      it('Should be rejected when network request timeout is provided and reached', () => {
        const fetchSpy = sinon.spy(helpers.fetchForMock('pia/suggested-questions'));

        const { agent: { pia } } = new ConstructorIO({
          apiKey: piaApiKey,
          fetch: fetchSpy,
        });

        return expect(pia.getSuggestedQuestions(validItemId, {}, { timeout: 20 })).to.eventually.be.rejectedWith('This operation was aborted');
      });

      it('Should be rejected when global network request timeout is provided and reached', () => {
        const fetchSpy = sinon.spy(helpers.fetchForMock('pia/suggested-questions'));

        const { agent: { pia } } = new ConstructorIO({
          apiKey: piaApiKey,
          fetch: fetchSpy,
          networkParameters: { timeout: 20 },
        });

        return expect(pia.getSuggestedQuestions(validItemId)).to.eventually.be.rejectedWith('This operation was aborted');
      });
    }
  });

  describe('getAnswerResults', () => {
    it('Should return a result provided a valid apiKey, itemId and question', function () {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/answer'));

      this.timeout(10000);
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
      });

      return pia.getAnswerResults(validItemId, validQuestion).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('qna_result_id').to.be.a('string');
        expect(res).to.have.property('value').to.be.a('string');
        expect(fetchSpy).to.have.been.called;
        expect(requestedUrlParams).to.have.property('key');
        expect(requestedUrlParams).to.have.property('i');
        expect(requestedUrlParams).to.have.property('s');
        expect(requestedUrlParams).to.have.property('c').to.equal(clientVersion);
        expect(requestedUrlParams).to.have.property('_dt');
        expect(requestedUrlParams).to.have.property('item_id').to.equal(validItemId);
      });
    });

    it('Should return a result provided a valid apiKey, itemId, question and variationId', function () {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/answer'));

      this.timeout(10000);
      const variationId = 'variation-123';
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
      });

      return pia.getAnswerResults(validItemId, validQuestion, { variationId }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('variation_id').to.equal(variationId);
      });
    });

    it('Should return a result provided a valid apiKey, itemId, question and user id', function () {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/answer'));

      this.timeout(10000);
      const userId = 'user-id';
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
        userId,
      });

      return pia.getAnswerResults(validItemId, validQuestion).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('ui').to.equal(userId);
      });
    });

    it('Should return a result provided a valid apiKey, itemId, question and segments', function () {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/answer'));

      this.timeout(10000);
      const segments = ['foo', 'bar'];
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
        segments,
      });

      return pia.getAnswerResults(validItemId, validQuestion).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('us').to.deep.equal(segments);
      });
    });

    it('Should pass threadId as a query parameter when provided', function () {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/answer'));

      this.timeout(10000);
      const threadId = '550e8400-e29b-41d4-a716-446655440000';
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
      });

      return pia.getAnswerResults(validItemId, validQuestion, { threadId }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('thread_id').to.equal(threadId);
      });
    });

    it('Should pass pre_filter_expression as a query parameter when provided', function () {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/answer'));

      this.timeout(10000);
      const preFilterExpression = { brand: 'apple' };
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
      });

      return pia.getAnswerResults(validItemId, validQuestion, { preFilterExpression }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('pre_filter_expression').to.equal(JSON.stringify(preFilterExpression));
      });
    });

    it('Should pass guard as a query parameter when provided', function () {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/answer'));

      this.timeout(10000);
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
      });

      return pia.getAnswerResults(validItemId, validQuestion, { guard: true }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('guard').to.equal('true');
      });
    });

    it('Should pass fmt_options as query parameters when provided', function () {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/answer'));

      this.timeout(10000);
      const fmtOptions = { groups_max_depth: 2 };
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: fetchSpy,
      });

      return pia.getAnswerResults(validItemId, validQuestion, { fmtOptions }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('fmt_options').to.deep.equal({ groups_max_depth: '2' });
      });
    });

    it('Should be rejected if response is malformed', () => {
      const malformedFetch = () => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ bad: 'response' }),
      });
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
        fetch: malformedFetch,
      });

      return expect(pia.getAnswerResults(validItemId, validQuestion)).to.eventually.be.rejectedWith('getAnswerResults response data is malformed');
    });

    it('Should be rejected if no itemId is provided', () => {
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
      });

      return expect(pia.getAnswerResults(null, validQuestion)).to.eventually.be.rejected;
    });

    it('Should be rejected if no question is provided', () => {
      const { agent: { pia } } = new ConstructorIO({
        apiKey: piaApiKey,
      });

      return expect(pia.getAnswerResults(validItemId, null)).to.eventually.be.rejected;
    });

    it('Should be rejected if an invalid apiKey is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('pia/invalid-api-key'));

      const { agent: { pia } } = new ConstructorIO({
        apiKey: 'invalidKey',
        fetch: fetchSpy,
      });

      return expect(pia.getAnswerResults(validItemId, validQuestion)).to.eventually.be.rejected;
    });

    if (!skipNetworkTimeoutTests) {
      it('Should be rejected when network request timeout is provided and reached', () => {
        const fetchSpy = sinon.spy(helpers.fetchForMock('pia/answer'));

        const { agent: { pia } } = new ConstructorIO({
          apiKey: piaApiKey,
          fetch: fetchSpy,
        });

        return expect(pia.getAnswerResults(validItemId, validQuestion, {}, { timeout: 20 })).to.eventually.be.rejectedWith('This operation was aborted');
      });

      it('Should be rejected when global network request timeout is provided and reached', () => {
        const fetchSpy = sinon.spy(helpers.fetchForMock('pia/answer'));

        const { agent: { pia } } = new ConstructorIO({
          apiKey: piaApiKey,
          fetch: fetchSpy,
          networkParameters: { timeout: 20 },
        });

        return expect(pia.getAnswerResults(validItemId, validQuestion)).to.eventually.be.rejectedWith('This operation was aborted');
      });
    }

    describe('requestContext (stubbed fetch)', () => {
      // fetch is stubbed, so no real key is needed
      const stubApiKey = 'key_stub';
      const answerResponse = { qna_result_id: 'qna-1', value: 'An answer' };
      let fetchStub;

      beforeEach(() => {
        fetchStub = sinon.spy(() => Promise.resolve({
          ok: true,
          json: () => Promise.resolve(answerResponse),
        }));
      });

      it('Should pass request_context as a JSON query parameter with snake_case keys when provided', () => {
        const requestContext = {
          prices: [{
            itemId: validItemId,
            amount: '29.95',
            currency: 'USD',
            expiresAt: '2027-01-01T00:00:00Z',
            source: 'integration',
          }],
          notes: 'Shopper rated every vanilla fragrance 1/5.',
          offers: [{
            id: 'app-gift',
            itemId: validItemId,
            status: 'app_only',
            description: 'A free gift with any purchase',
            expiresAt: '2027-01-01T00:00:00Z',
          }],
          shopper: { loggedIn: true, membership: 'member' },
          store: { chosen: 'Downtown' },
        };
        const { agent: { pia } } = new ConstructorIO({
          apiKey: stubApiKey,
          fetch: fetchStub,
        });

        return pia.getAnswerResults(validItemId, validQuestion, { requestContext }).then(() => {
          const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchStub);

          expect(requestedUrlParams).to.have.property('request_context');
          expect(JSON.parse(requestedUrlParams.request_context)).to.deep.equal({
            prices: [{
              item_id: validItemId,
              amount: '29.95',
              currency: 'USD',
              expires_at: '2027-01-01T00:00:00Z',
              source: 'integration',
            }],
            notes: 'Shopper rated every vanilla fragrance 1/5.',
            offers: [{
              id: 'app-gift',
              item_id: validItemId,
              status: 'app_only',
              description: 'A free gift with any purchase',
              expires_at: '2027-01-01T00:00:00Z',
            }],
            shopper: { logged_in: true, membership: 'member' },
            store: { chosen: 'Downtown' },
          });
        });
      });

      it('Should leave out requestContext keys other than prices, notes, offers, shopper and store', () => {
        const { agent: { pia } } = new ConstructorIO({
          apiKey: stubApiKey,
          fetch: fetchStub,
        });

        return pia.getAnswerResults(validItemId, validQuestion, {
          requestContext: { notes: 'x', pastRatings: [1, 5] },
        }).then(() => {
          const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchStub);

          expect(JSON.parse(requestedUrlParams.request_context)).to.deep.equal({ notes: 'x' });
        });
      });

      it('Should pass keys inside requestContext.shopper through, snake_cased', () => {
        const { agent: { pia } } = new ConstructorIO({
          apiKey: stubApiKey,
          fetch: fetchStub,
        });

        return pia.getAnswerResults(validItemId, validQuestion, {
          requestContext: { shopper: { loyaltyTier: 'gold' } },
        }).then(() => {
          const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchStub);

          expect(JSON.parse(requestedUrlParams.request_context)).to.deep.equal({
            shopper: { loyalty_tier: 'gold' },
          });
        });
      });

      it('Should not pass request_context when requestContext is not provided', () => {
        const { agent: { pia } } = new ConstructorIO({
          apiKey: stubApiKey,
          fetch: fetchStub,
        });

        return pia.getAnswerResults(validItemId, validQuestion).then(() => {
          const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchStub);

          expect(requestedUrlParams).to.not.have.property('request_context');
        });
      });
    });
  });
});
