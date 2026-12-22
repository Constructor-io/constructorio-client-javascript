/* eslint-disable no-unused-expressions, import/no-unresolved */
const dotenv = require('dotenv');
const chai = require('chai');
const chaiAsPromised = require('chai-as-promised');
const sinon = require('sinon');
const sinonChai = require('sinon-chai');
const helpers = require('../../mocha.helpers');
const jsdom = require('../utils/jsdom-global');
let ConstructorIO = require('../../../test/constructorio'); // eslint-disable-line import/extensions

chai.use(chaiAsPromised);
chai.use(sinonChai);
dotenv.config();

const testApiKey = process.env.TEST_REQUEST_API_KEY;
const clientVersion = 'cio-mocha';
const bundled = process.env.BUNDLED === 'true';
const skipNetworkTimeoutTests = process.env.SKIP_NETWORK_TIMEOUT_TESTS === 'true';
const bundledDescriptionSuffix = bundled ? ' - Bundled' : '';
const timeoutRejectionMessage = 'This operation was aborted';

describe(`ConstructorIO - Search${bundledDescriptionSuffix}`, () => {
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
    delete window.cnstrc;
    cleanup();
  });

  describe('getSearchResults', () => {
    const query = 'item';
    const section = 'Products';

    it('Should return a response with a valid query, and section', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, { section }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.term).to.equal(query);
        expect(res.request.section).to.equal(section);
        expect(res.response).to.have.property('results').to.be.an('array');
        expect(fetchSpy).to.have.been.called;
        expect(requestedUrlParams).to.have.property('key');
        expect(requestedUrlParams).to.have.property('i');
        expect(requestedUrlParams).to.have.property('s');
        expect(requestedUrlParams).to.have.property('section').to.equal(section);
        expect(requestedUrlParams).to.have.property('c').to.equal(clientVersion);
        expect(requestedUrlParams).to.have.property('_dt');
        done();
      });
    });

    it('Should return a response with a valid query, section and testCells', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const testCells = { foo: 'bar' };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        testCells,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, { section }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request).to.have.property(`ef-${Object.keys(testCells)[0]}`).to.equal(Object.values(testCells)[0]);
        expect(requestedUrlParams).to.have.property(`ef-${Object.keys(testCells)[0]}`).to.equal(Object.values(testCells)[0]);
        done();
      });
    });

    it('Should only include valid string testCells in request params', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const testCells = { valid: 'bar', invalid: null, numVal: 123 };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        testCells,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, { section }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(requestedUrlParams).to.have.property('ef-valid').to.equal('bar');
        expect(requestedUrlParams).to.not.have.property('ef-invalid');
        expect(requestedUrlParams).to.not.have.property('ef-numVal');
        done();
      });
    });

    it('Should return a response with a valid query, section and segments', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const segments = ['foo', 'bar'];
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        segments,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, { section }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.us).to.deep.equal(segments);
        expect(requestedUrlParams).to.have.property('us').to.deep.equal(segments);
        done();
      });
    });

    it('Should return a response with a valid query, section and user id', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const userId = 'user-id';
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        userId,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, { section }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(requestedUrlParams).to.have.property('ui').to.equal(userId);
        done();
      });
    });

    it('Should include window global userId when useWindowParameters is true and options.userId is absent', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      window.cnstrc = { userId: 'window-user-id' };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        useWindowParameters: true,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, { section }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);
        expect(requestedUrlParams).to.have.property('ui').to.equal('window-user-id');
        done();
      });
    });

    it('Should include window global testCells when useWindowParameters is true and options.testCells is absent', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      window.cnstrc = { testCells: { experiment: 'variation_a' } };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        useWindowParameters: true,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, { section }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);
        expect(requestedUrlParams).to.have.property('ef-experiment').to.equal('variation_a');
        done();
      });
    });

    it('Should include window global userSegments when useWindowParameters is true and options.segments is absent', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      window.cnstrc = { userSegments: ['vip', 'beta'] };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        useWindowParameters: true,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, { section }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);
        expect(requestedUrlParams).to.have.property('us').to.deep.equal(['vip', 'beta']);
        done();
      });
    });

    it('Should prefer options.userId over window global when useWindowParameters is true', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      window.cnstrc = { userId: 'window-user-id' };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        userId: 'options-user-id',
        useWindowParameters: true,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, { section }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);
        expect(requestedUrlParams).to.have.property('ui').to.equal('options-user-id');
        done();
      });
    });

    it('Should not include window globals when useWindowParameters is false', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      window.cnstrc = { userId: 'window-user-id', testCells: { exp: 'var' }, userSegments: ['seg'] };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, { section }).then(() => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);
        expect(requestedUrlParams).to.not.have.property('ui');
        expect(requestedUrlParams).to.not.have.property('ef-exp');
        expect(requestedUrlParams).to.not.have.property('us');
        done();
      });
    });

    it('Should return a response with a valid query, section, and offset', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const offset = 1;
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, {
        section,
        offset,
      }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.response).to.have.property('results').to.be.an('array');
        expect(res.request.offset).to.equal(offset);
        expect(requestedUrlParams).to.have.property('offset').to.equal(offset.toString());
        done();
      });
    });

    it('Should return a response with a valid query, section, and page', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const page = 1;
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, {
        section,
        page,
      }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.page).to.equal(page);
        expect(requestedUrlParams).to.have.property('page').to.equal(page.toString());
        done();
      });
    });

    it('Should return a response with a valid query, section, and resultsPerPage', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/two-results-per-page'));

      const resultsPerPage = 2;
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, {
        section,
        resultsPerPage,
      }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.num_results_per_page).to.equal(resultsPerPage);
        expect(res.response).to.have.property('results').to.be.an('array');
        expect(res.response.results.length).to.equal(resultsPerPage);
        expect(requestedUrlParams).to.have.property('num_results_per_page').to.equal(resultsPerPage.toString());
        done();
      });
    });

    it('Should return a response with a valid query, section, and filters', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const filters = { keywords: ['battery-powered'] };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, {
        section,
        filters,
      }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.filters).to.deep.equal(filters);
        expect(requestedUrlParams).to.have.property('filters');
        expect(requestedUrlParams.filters).to.have.property('keywords').to.equal(Object.values(filters)[0][0]);
        done();
      });
    });

    it('Should return a response with a valid query, section, and fmtOptions', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const fmtOptions = { groups_max_depth: 2, groups_start: 'current' };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, {
        section,
        fmtOptions,
      }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.fmt_options).to.have.property('groups_max_depth').to.equal(fmtOptions.groups_max_depth);
        expect(res.request.fmt_options).to.have.property('groups_start').to.equal(fmtOptions.groups_start);
        expect(requestedUrlParams).to.have.property('fmt_options');
        expect(requestedUrlParams.fmt_options).to.have.property('groups_max_depth').to.equal(Object.values(fmtOptions)[0].toString());
        expect(requestedUrlParams.fmt_options).to.have.property('groups_start').to.equal(Object.values(fmtOptions)[1]);
        done();
      });
    });

    it('Should return a response with a valid query, section, and sortBy', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const sortBy = 'relevance';
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, {
        section,
        sortBy,
      }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.sort_by).to.equal(sortBy);
        expect(requestedUrlParams).to.have.property('sort_by').to.equal(sortBy);
        done();
      });
    });

    it('Should return a response with a valid query, section, and sortOrder', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const sortOrder = 'ascending';
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, {
        section,
        sortOrder,
      }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.sort_order).to.equal(sortOrder);
        expect(requestedUrlParams).to.have.property('sort_order').to.equal(sortOrder);
        done();
      });
    });

    it('Should return a response with a valid query, section with a result_id appended to each result', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });

      search.getSearchResults(query, { section }).then((res) => {
        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.response).to.have.property('results').to.be.an('array');
        res.response.results.forEach((result) => {
          expect(result).to.have.property('result_id').to.be.a('string').to.equal(res.result_id);
        });
        done();
      });
    });

    it('Should return a return a response with pre filter expression properly parsed', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const preFilterExpression = {
        or: [
          {
            and: [
              {
                name: 'group_id',
                value: 'electronics-group-id',
              },
              {
                name: 'Price',
                range: ['-inf', 200],
              },
            ],
          },
          {
            and: [
              {
                name: 'Type',
                value: 'Laptop',
              },
              {
                not: {
                  name: 'Price',
                  range: [800, 'inf'],
                },
              },
            ],
          },
        ],
      };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults('Jacket', { preFilterExpression }, {}).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(JSON.stringify(res.request.pre_filter_expression)).to.equal(JSON.stringify(preFilterExpression));
        expect(JSON.parse(requestedUrlParams.pre_filter_expression)).to.deep.equal(preFilterExpression);
        done();
      }).catch(done);
    });

    it('Should return a response with a valid query, section and hiddenFields', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const hiddenFields = ['testField', 'hiddenField2'];
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults('item1', { section, hiddenFields }, {}).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        const resultWithTestField = res.response.results.find((result) => result.data.testField);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.fmt_options.hidden_fields).to.eql(hiddenFields);
        expect(requestedUrlParams.fmt_options).to.have.property('hidden_fields').to.eql(hiddenFields);
        expect(resultWithTestField).to.be.an('object');
        expect(resultWithTestField.data.testField).to.eql('hiddenFieldValue');
        done();
      });
    });

    it('Should return a response with a valid query, section and hiddenFacets', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const hiddenFacets = ['Brand', 'testFacet'];
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults('item1', { section, hiddenFacets }, {}).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        const facetWithNameBrand = res.response.facets.find((facet) => facet.name === hiddenFacets[0]);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.fmt_options.hidden_facets).to.eql(hiddenFacets);
        expect(requestedUrlParams.fmt_options).to.have.property('hidden_facets').to.eql(hiddenFacets);
        expect(facetWithNameBrand).to.be.an('object');
        expect(facetWithNameBrand.name).to.eql(hiddenFacets[0]);
        done();
      });
    });

    it('Should return a redirect rule response with a valid query and section', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/redirect'));

      const redirectQuery = 'rolling';
      const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });

      search.getSearchResults(redirectQuery, { section }).then((res) => {
        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.response).to.have.property('redirect');
        expect(res.response.redirect).to.have.property('matched_terms').includes(redirectQuery);
        expect(res.response.redirect).to.have.property('data');
        expect(res.response.redirect.data).to.have.property('url');
        done();
      });
    });

    it('Should properly encode path parameter', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/special-characters-in-query'));

      const specialCharacters = '+[]&';
      const querySpecialCharacters = `apple ${specialCharacters}`;
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults(querySpecialCharacters).then((res) => {
        const requestUrl = fetchSpy.args[0][0];

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.term).to.equal(querySpecialCharacters);
        expect(requestUrl).to.include(encodeURIComponent(querySpecialCharacters));
        done();
      });
    });

    it('Should properly encode query parameters', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/special-characters-in-sort-by'));

      const specialCharacters = '+[]&';
      const sortBy = `relevance ${specialCharacters}`;
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, { sortBy }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.sort_by).to.equal(sortBy);
        expect(requestedUrlParams).to.have.property('sort_by').to.equal(sortBy);
        done();
      });
    });

    it('Should properly transform non-breaking spaces in parameters', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/non-breaking-spaces-in-sort-by'));

      const breakingSpaces = '   ';
      const sortBy = `relevance ${breakingSpaces} relevance`;
      const sortByExpected = 'relevance     relevance';
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults(query, { sortBy }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.sort_by).to.equal(sortByExpected);
        expect(requestedUrlParams).to.have.property('sort_by').to.equal(sortByExpected);
        done();
      });
    });

    it('Should return a return a response with qs param properly parsed', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const qsParam = {
        num_results_per_page: '10',
        filters: {
          keywords: ['battery-powered'],
        },
      };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults('Jacket', { qsParam }, {}).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.num_results_per_page).to.equal(parseInt(qsParam.num_results_per_page, 10));
        expect(res.request.filters.keywords[0]).to.equal(qsParam.filters.keywords[0]);
        expect(JSON.parse(requestedUrlParams.qs)).to.deep.equal(qsParam);
        done();
      }).catch(done);
    });

    it('Should return a variations_map object in the response', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const variationsMap = {
        group_by: [
          {
            name: 'variation',
            field: 'data.variation_id',
          },
        ],
        values: {
          size: {
            aggregation: 'all',
            field: 'data.facets.size',
          },
        },
        dtype: 'array',
      };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults('Jacket', { variationsMap }, {}).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(JSON.stringify(res.request.variations_map)).to.eql(JSON.stringify(variationsMap));
        expect(res.response.results[0]).to.have.property('variations_map');
        expect(res.response.results[0].variations_map[0]).to.have.property('size');
        expect(res.response.results[0].variations_map[0]).to.have.property('variation');
        expect(JSON.parse(requestedUrlParams.variations_map)).to.deep.equal(variationsMap);
        done();
      }).catch(done);
    });

    it('Should return a response with a valid filterName, filterValue and additional filters and filterMatchTypes', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const filters = { keywords: ['battery-powered'] };
      const filterMatchTypes = { keywords: 'any' };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getSearchResults('Jacket', { filters, filterMatchTypes }, {}).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);
        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.filters).to.deep.equal(filters);
        expect(requestedUrlParams).to.have.property('filters');
        expect(requestedUrlParams.filters).to.have.property('keywords').to.equal(Object.values(filters)[0][0]);
        expect(requestedUrlParams).to.have.property('filter_match_types');
        expect(requestedUrlParams.filter_match_types).to.have.property('keywords').to.equal(filterMatchTypes.keywords);
        done();
      });
    });

    it('Should emit an event with response data', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
        eventDispatcher: {
          waitForBeacon: false,
        },
      });
      const customEventSpy = sinon.spy(window, 'CustomEvent');
      const eventName = 'cio.client.search.getSearchResults.completed';

      // Note: `CustomEvent` in Node context not containing `detail`, so checking arguments instead
      window.addEventListener(eventName, () => {
        const customEventSpyArgs = customEventSpy.getCall(0).args;
        const { detail: customEventDetails } = customEventSpyArgs[1];

        expect(customEventSpy).to.have.been.called;
        expect(customEventSpyArgs[0]).to.equal(eventName);
        expect(customEventDetails).to.have.property('request').to.be.an('object');
        expect(customEventDetails).to.have.property('response').to.be.an('object');
        expect(customEventDetails).to.have.property('result_id').to.be.an('string');
        done();
      }, false);

      search.getSearchResults(query);
    });

    it('Should be rejected when invalid query is provided', () => {
      const { search } = new ConstructorIO({ apiKey: testApiKey });

      return expect(search.getSearchResults([], { section })).to.eventually.be.rejected;
    });

    it('Should be rejected when no query is provided', () => {
      const { search } = new ConstructorIO({ apiKey: testApiKey });

      return expect(search.getSearchResults(null, { section })).to.eventually.be.rejected;
    });

    it('Should be rejected when invalid page parameter is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/invalid-parameters'));

      const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });
      const searchParams = {
        section,
        page: 'abc',
      };

      return expect(search.getSearchResults(query, searchParams)).to.eventually.be.rejected;
    });

    it('Should be rejected when invalid resultsPerPage parameter is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/invalid-parameters'));

      const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });
      const searchParams = {
        section,
        resultsPerPage: 'abc',
      };

      return expect(search.getSearchResults(query, searchParams)).to.eventually.be.rejected;
    });

    it('Should be rejected when invalid filters parameter is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/invalid-parameters'));

      const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });
      const searchParams = {
        section,
        filters: 'abc',
      };

      return expect(search.getSearchResults(query, searchParams)).to.eventually.be.rejected;
    });

    it('Should be rejected when invalid sortBy parameter is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/invalid-parameters'));

      const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });
      const searchParams = {
        section,
        sortBy: ['foo', 'bar'],
      };

      return expect(search.getSearchResults(query, searchParams)).to.eventually.be.rejected;
    });

    it('Should be rejected when invalid sortOrder parameter is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/invalid-parameters'));

      const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });
      const searchParams = {
        section,
        sortOrder: 123,
      };

      return expect(search.getSearchResults(query, searchParams)).to.eventually.be.rejected;
    });

    it('Should be rejected when invalid section parameter is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/invalid-parameters'));

      const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });

      return expect(search.getSearchResults(query, { section: 123 })).to.eventually.be.rejected;
    });

    it('Should be rejected when invalid apiKey is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/invalid-api-key'));

      const { search } = new ConstructorIO({ apiKey: 'fyzs7tfF8L161VoAXQ8u', fetch: fetchSpy });

      return expect(search.getSearchResults(query, { section })).to.eventually.be.rejected;
    });

    if (!skipNetworkTimeoutTests) {
      it('Should be rejected when network request timeout is provided and reached', () => {
        const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

        const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });

        return expect(search.getSearchResults(
          query,
          { section },
          { timeout: 10 },
        )).to.eventually.be.rejectedWith(timeoutRejectionMessage);
      });

      it('Should be rejected when global network request timeout is provided and reached', () => {
        const fetchSpy = sinon.spy(helpers.fetchForMock('search/results'));

        const { search } = new ConstructorIO({
          apiKey: testApiKey,
          fetch: fetchSpy,
          networkParameters: { timeout: 20 },
        });

        return expect(search.getSearchResults(query, {
          section,
        })).to.eventually.be.rejectedWith(timeoutRejectionMessage);
      });
    }
  });

  describe('getVoiceSearchResults', () => {
    const voiceSearchQuery = 'show me peanut';
    const term = 'peanut';
    const section = 'Products';

    it('Should return a response with a valid query, and section', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults(voiceSearchQuery, { section }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.term).to.equal(term);
        expect(res.request.original_query).to.equal(voiceSearchQuery);
        expect(res.request.section).to.equal(section);
        expect(res.response).to.have.property('results').to.be.an('array');
        expect(fetchSpy).to.have.been.called;
        expect(requestedUrlParams).to.have.property('key');
        expect(requestedUrlParams).to.have.property('i');
        expect(requestedUrlParams).to.have.property('s');
        expect(requestedUrlParams).to.have.property('section').to.equal(section);
        expect(requestedUrlParams).to.have.property('c').to.equal(clientVersion);
        expect(requestedUrlParams).to.have.property('_dt');
        done();
      });
    });

    it('Should return a response with a valid query, section and testCells', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const testCells = { foo: 'bar' };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        testCells,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults(voiceSearchQuery, { section }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request).to.have.property(`ef-${Object.keys(testCells)[0]}`).to.equal(Object.values(testCells)[0]);
        expect(requestedUrlParams).to.have.property(`ef-${Object.keys(testCells)[0]}`).to.equal(Object.values(testCells)[0]);
        done();
      });
    });

    it('Should return a response with a valid query, section and segments', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const segments = ['foo', 'bar'];
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        segments,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults(voiceSearchQuery, { section }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.us).to.deep.equal(segments);
        expect(requestedUrlParams).to.have.property('us').to.deep.equal(segments);
        done();
      });
    });

    it('Should return a response with a valid query, section and user id', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const userId = 'user-id';
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        userId,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults(voiceSearchQuery, { section }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(requestedUrlParams).to.have.property('ui').to.equal(userId);
        done();
      });
    });

    it('Should return a response with a valid query, section, and offset', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const offset = 1;
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults(voiceSearchQuery, {
        section,
        offset,
      }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.response).to.have.property('results').to.be.an('array');
        expect(res.request.offset).to.equal(offset);
        expect(requestedUrlParams).to.have.property('offset').to.equal(offset.toString());
        done();
      });
    });

    it('Should return a response with a valid query, section, and page', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const page = 1;
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults(voiceSearchQuery, {
        section,
        page,
      }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.page).to.equal(page);
        expect(requestedUrlParams).to.have.property('page').to.equal(page.toString());
        done();
      });
    });

    it('Should return a response with a valid query, section, and resultsPerPage', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-one-result-per-page'));

      const resultsPerPage = 1;
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults(voiceSearchQuery, {
        section,
        resultsPerPage,
      }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.num_results_per_page).to.equal(resultsPerPage);
        expect(res.response).to.have.property('results').to.be.an('array');
        expect(res.response.results.length).to.equal(resultsPerPage);
        expect(requestedUrlParams).to.have.property('num_results_per_page').to.equal(resultsPerPage.toString());
        done();
      });
    });

    it('Should return a response with a valid query, section, and fmtOptions', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const fmtOptions = { groups_max_depth: 2, groups_start: 'current' };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults(voiceSearchQuery, {
        section,
        fmtOptions,
      }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.fmt_options).to.have.property('groups_max_depth').to.equal(fmtOptions.groups_max_depth);
        expect(res.request.fmt_options).to.have.property('groups_start').to.equal(fmtOptions.groups_start);
        expect(requestedUrlParams).to.have.property('fmt_options');
        expect(requestedUrlParams.fmt_options).to.have.property('groups_max_depth').to.equal(Object.values(fmtOptions)[0].toString());
        expect(requestedUrlParams.fmt_options).to.have.property('groups_start').to.equal(Object.values(fmtOptions)[1]);
        done();
      });
    });

    it('Should return a response with a valid query, section, and sortBy', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const sortBy = 'relevance';
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults(voiceSearchQuery, {
        section,
        sortBy,
      }).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.sort_by).to.equal(sortBy);
        expect(requestedUrlParams).to.have.property('sort_by').to.equal(sortBy);
        done();
      }).catch(done);
    });

    it('Should return a response with a valid query, section with a result_id appended to each result', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });

      search.getVoiceSearchResults(voiceSearchQuery, { section }).then((res) => {
        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.response).to.have.property('results').to.be.an('array');
        res.response.results.forEach((result) => {
          expect(result).to.have.property('result_id').to.be.a('string').to.equal(res.result_id);
        });
        done();
      });
    });

    it('Should return a return a response with pre filter expression properly parsed', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const preFilterExpression = {
        or: [
          {
            and: [
              {
                name: 'group_id',
                value: 'electronics-group-id',
              },
              {
                name: 'Price',
                range: ['-inf', 200],
              },
            ],
          },
          {
            and: [
              {
                name: 'Type',
                value: 'Laptop',
              },
              {
                not: {
                  name: 'Price',
                  range: [800, 'inf'],
                },
              },
            ],
          },
        ],
      };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults(voiceSearchQuery, { preFilterExpression }, {}).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(JSON.stringify(res.request.pre_filter_expression)).to.equal(JSON.stringify(preFilterExpression));
        expect(JSON.parse(requestedUrlParams.pre_filter_expression)).to.deep.equal(preFilterExpression);
        done();
      }).catch(done);
    });

    it('Should return a response with a valid query, section and hiddenFields', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const hiddenFields = ['testField', 'hiddenField2'];
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults('item1', { section, hiddenFields }, {}).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        const resultWithTestField = res.response.results.find((result) => result.data.testField);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.fmt_options.hidden_fields).to.eql(hiddenFields);
        expect(requestedUrlParams.fmt_options).to.have.property('hidden_fields').to.eql(hiddenFields);
        expect(resultWithTestField).to.be.an('object');
        expect(resultWithTestField.data.testField).to.eql('hiddenFieldValue');
        done();
      });
    });

    it('Should return a response with a valid query, section and hiddenFacets', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const hiddenFacets = ['Brand', 'testFacet'];
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults('item1', { section, hiddenFacets }, {}).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        const facetWithNameBrand = res.response.facets.find((facet) => facet.name === hiddenFacets[0]);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.fmt_options.hidden_facets).to.eql(hiddenFacets);
        expect(requestedUrlParams.fmt_options).to.have.property('hidden_facets').to.eql(hiddenFacets);
        expect(facetWithNameBrand).to.be.an('object');
        expect(facetWithNameBrand.name).to.eql(hiddenFacets[0]);
        done();
      });
    });

    it('Should properly encode path parameter', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-special-characters-in-query'));

      const specialCharacters = '+[]&';
      const querySpecialCharacters = `${voiceSearchQuery} ${specialCharacters}`;
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults(querySpecialCharacters).then((res) => {
        const requestUrl = fetchSpy.args[0][0];

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.term).to.equal(`${term} [ ]`);
        expect(requestUrl).to.include(encodeURIComponent(`${term} ${specialCharacters}`));
        done();
      });
    });

    it('Should return a return a response with qs param properly parsed', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const qsParam = {
        num_results_per_page: '10',
      };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults(voiceSearchQuery, { qsParam }, {}).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(res.request.num_results_per_page).to.equal(parseInt(qsParam.num_results_per_page, 10));
        expect(JSON.parse(requestedUrlParams.qs)).to.deep.equal(qsParam);
        done();
      }).catch(done);
    });

    it('Should return a variations_map object in the response', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const variationsMap = {
        group_by: [
          {
            name: 'variation',
            field: 'data.variation_id',
          },
        ],
        values: {
          size: {
            aggregation: 'all',
            field: 'data.facets.size',
          },
        },
        dtype: 'array',
      };
      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
      });

      search.getVoiceSearchResults('show me Jacket', { variationsMap }, {}).then((res) => {
        const requestedUrlParams = helpers.extractUrlParamsFromFetch(fetchSpy);

        expect(res).to.have.property('request').to.be.an('object');
        expect(res).to.have.property('response').to.be.an('object');
        expect(res).to.have.property('result_id').to.be.an('string');
        expect(JSON.stringify(res.request.variations_map)).to.eql(JSON.stringify(variationsMap));
        expect(res.response.results[0]).to.have.property('variations_map');
        expect(res.response.results[0].variations_map[0]).to.have.property('size');
        expect(res.response.results[0].variations_map[0]).to.have.property('variation');
        expect(JSON.parse(requestedUrlParams.variations_map)).to.deep.equal(variationsMap);
        done();
      }).catch(done);
    });

    it('Should emit an event with response data', (done) => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

      const { search } = new ConstructorIO({
        apiKey: testApiKey,
        fetch: fetchSpy,
        eventDispatcher: {
          waitForBeacon: false,
        },
      });
      const customEventSpy = sinon.spy(window, 'CustomEvent');
      const eventName = 'cio.client.search.getVoiceSearchResults.completed';

      // Note: `CustomEvent` in Node context not containing `detail`, so checking arguments instead
      window.addEventListener(eventName, () => {
        const customEventSpyArgs = customEventSpy.getCall(0).args;
        const { detail: customEventDetails } = customEventSpyArgs[1];

        expect(customEventSpy).to.have.been.called;
        expect(customEventSpyArgs[0]).to.equal(eventName);
        expect(customEventDetails).to.have.property('request').to.be.an('object');
        expect(customEventDetails).to.have.property('response').to.be.an('object');
        expect(customEventDetails).to.have.property('result_id').to.be.an('string');
        done();
      }, false);

      search.getVoiceSearchResults(voiceSearchQuery);
    });

    it('Should be rejected when invalid query is provided', () => {
      const { search } = new ConstructorIO({ apiKey: testApiKey });

      return expect(search.getVoiceSearchResults([], { section })).to.eventually.be.rejected;
    });

    it('Should be rejected when no query is provided', () => {
      const { search } = new ConstructorIO({ apiKey: testApiKey });

      return expect(search.getVoiceSearchResults(null, { section })).to.eventually.be.rejected;
    });

    it('Should be rejected when invalid page parameter is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/invalid-parameters'));

      const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });
      const searchParams = {
        section,
        page: 'abc',
      };

      return expect(search.getVoiceSearchResults(voiceSearchQuery, searchParams)).to.eventually.be.rejected;
    });

    it('Should be rejected when invalid resultsPerPage parameter is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/invalid-parameters'));

      const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });
      const searchParams = {
        section,
        resultsPerPage: 'abc',
      };

      return expect(search.getVoiceSearchResults(voiceSearchQuery, searchParams)).to.eventually.be.rejected;
    });

    it('Should be rejected when invalid section parameter is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/invalid-parameters'));

      const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });

      return expect(search.getVoiceSearchResults(voiceSearchQuery, { section: 123 })).to.eventually.be.rejected;
    });

    it('Should be rejected when invalid apiKey is provided', () => {
      const fetchSpy = sinon.spy(helpers.fetchForMock('search/invalid-api-key'));

      const { search } = new ConstructorIO({ apiKey: 'fyzs7tfF8L161VoAXQ8u', fetch: fetchSpy });

      return expect(search.getVoiceSearchResults(voiceSearchQuery, { section })).to.eventually.be.rejected;
    });

    if (!skipNetworkTimeoutTests) {
      it('Should be rejected when network request timeout is provided and reached', () => {
        const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

        const { search } = new ConstructorIO({ apiKey: testApiKey, fetch: fetchSpy });

        return expect(search.getVoiceSearchResults(
          voiceSearchQuery,
          { section },
          { timeout: 10 },
        )).to.eventually.be.rejectedWith(timeoutRejectionMessage);
      });

      it('Should be rejected when global network request timeout is provided and reached', () => {
        const fetchSpy = sinon.spy(helpers.fetchForMock('search/voice-results'));

        const { search } = new ConstructorIO({
          apiKey: testApiKey,
          fetch: fetchSpy,
          networkParameters: { timeout: 20 },
        });

        return expect(search.getVoiceSearchResults(voiceSearchQuery, {
          section,
        })).to.eventually.be.rejectedWith(timeoutRejectionMessage);
      });
    }
  });
});
