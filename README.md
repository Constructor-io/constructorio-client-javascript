# Constructor.io JavaScript Client

[![npm](https://img.shields.io/npm/v/@constructor-io/constructorio-client-javascript)](https://www.npmjs.com/package/@constructor-io/constructorio-client-javascript)
[![MIT licensed](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/Constructor-io/constructorio-client-javascript/blob/master/LICENSE)
[![Minzipped Size](https://img.shields.io/bundlephobia/minzip/@constructor-io/constructorio-client-javascript)](https://bundlephobia.com/result?p=@constructor-io/constructorio-client-javascript)

A JavaScript client for [Constructor.io](http://constructor.io/). [Constructor.io](http://constructor.io/) provides search as a service that optimizes results using artificial intelligence (including natural language processing, re-ranking to optimize for conversions, and user personalization).

> This client is intended for use in a browser environment but can also be used in React Native based mobile applications.  Additional information about utilization in a React Native context can be found on the [Wiki](https://github.com/Constructor-io/constructorio-client-javascript/wiki/Utilization-in-a-DOM-less-environment).  If you want a JavaScript client for server side integrations please use [@constructor-io/constructorio-node](https://github.com/Constructor-io/constructorio-node) 

## Documentation
Full API documentation is available on [Github Pages](https://constructor-io.github.io/constructorio-client-javascript/index.html)

## 1. Install

This package can be installed via npm: `npm i @constructor-io/constructorio-client-javascript`. Once installed, simply import or require the package into your repository.

Alternatively, a bundled version consisting of a single JavaScript file is attached to each [GitHub release](https://github.com/Constructor-io/constructorio-client-javascript/releases) (`constructorio-client-javascript-<version>.js`, and an ES module build, `constructorio-client-javascript-<version>.esm.js`). This can be utilized within a browser context if hosted locally - _please do not link directly to the GitHub hosted version_.

**Important**: this library should only be used in a client-side context where standard HTTP request headers are populated by the client (`User-Agent`, `Referer`, etc.).

## 2. Retrieve an API key

You can find this in your [Constructor.io dashboard](https://app.constructor.io/dashboard). Contact sales if you'd like to sign up, or support if you believe your company already has an account.

## 3. Implement the Client

Once imported, an instance of the client can be created as follows:

```javascript
const ConstructorioClient = require('@constructor-io/constructorio-client-javascript');

const constructorio = new ConstructorioClient({
    apiKey: 'YOUR API KEY',
});
```

## 4. Retrieve Results

After instantiating an instance of the client, seven modules will be exposed as properties to help retrieve data or send behavioral events: `search`, `browse`, `autocomplete`, `recommendations`, `quizzes`, `agent`, and `tracker`.

### AI Shopping Agent and Product Insights Agent

- [`agent`](https://constructor-io.github.io/constructorio-client-javascript/module-agent.html) retrieves AI Shopping Agent (ASA) results as a stream.
  - `getAgentResultsStream` is deprecated. To move to the Agent Insights methods, see the [Agent Insights migration guide](./migration-docs/agent-insights.md).
  - The Agent Insights methods call the Agent Insights API, one method per mode. By default each resolves to a `ReadableStream` of `{ event, data }` objects. The event names are listed in `Agent.InsightsEventTypes`. Set `stream: false` in the parameters to get one JSON response instead.
    - `getChatInsights` holds one turn of a conversation with the shopping agent.
    - `getSearchInsights` retrieves the AI overview shown above search results.
    - `getQnaInsights` answers a shopper's question about one product.
    - `getQnaZeroStateInsights` retrieves suggested questions about one product, before the shopper has asked anything.
    - `getRecommendationsInsights` retrieves a curated set of recommendations built around one product.
    - `getQueryRefinementInsights` refines a product listing page and suggests filters to narrow it.
- [`agent.pia`](https://constructor-io.github.io/constructorio-client-javascript/module-pia.html) retrieves Product Insights Agent (PIA) questions and answers.
- `getSuggestedQuestions` and `getAnswerResults` are deprecated. To move to the Agent Insights methods, see the [Agent Insights migration guide](./migration-docs/agent-insights.md).
- [`tracker`](https://constructor-io.github.io/constructorio-client-javascript/module-tracker.html) has the `trackAgent*` methods for ASA events and the `trackProductInsightsAgent*` methods for PIA events.

#### Note:
1. The `assistant` namespace is deprecated. Use `agent` instead, as described in the [Agent Insights migration guide](./migration-docs/agent-insights.md).

2. `agent.getAgentResultsStream` receives results through the browser `EventSource` interface. React Native does not include `EventSource`. If you use it in React Native, add an `EventSource` polyfill.

3. The Agent Insights methods (eg. `getChatInsights`) send requests with the client's `fetch`. Streaming also needs `ReadableStream`, `TextDecoder` and a response body that can be read as a stream (`response.body.getReader()`). If your environment's `fetch` can't stream response bodies (eg. React Native's default `fetch`), set `stream: false` in the parameters, or supply a streaming-capable `fetch` in the client options.

4. For Agent Insights, `networkParameters.timeout` limits the whole request when `stream` is `false`. When streaming, it limits only the time until the first event arrives.

### Dispatched events

Modules may dispatch custom events on the browser `window` with response data when a request has been completed. The event name follows the following structure: `cio.client.[moduleName].[methodName].completed`. Example consuming code can be found below:

```javascript
window.addEventListener('cio.client.search.getSearchResults.completed', (event) => {
  // `event.detail` will be response data
}, false);
```

## Development / npm commands

```bash
npm run prepare       # one-time after cloning: install husky git hooks (pre-push lint)
npm run lint          # run lint on source code and tests
npm run test          # run tests against mock responses (no API keys needed)
npm run test:integration  # run tests against the live API (needs the keys in .env)
npm run coverage      # run tests and serves coverage reports from localhost:8081
npm run docs          # output documentation to `./docs` directory (not committed)
npm run bundle        # output the browser bundles to `./dist` directory (not committed)
```

> **Note:** `.npmrc` sets `ignore-scripts=true` for supply-chain safety, so lifecycle scripts do not run automatically. Run `npm run prepare` once after cloning to enable the husky `pre-push` lint hook.

> **Note:** the version is set only when a release is built. In the repository, `package.json` and `src/version.js` hold the placeholder `0.0.0-development`, so a local build sends `c=ciojs-client-0.0.0-development`. Do not change either by hand.

## Releasing

Releases are cut by the [Publish](https://github.com/Constructor-io/constructorio-client-javascript/actions/workflows/publish.yml) workflow. There are no local steps:

1. Merge the changes to `master`.
2. Go to Actions → Publish → Run workflow, keep the branch `master`, pick `patch`, `minor` or `major`, enter a release title, and run it.

The workflow works out the next version from the latest `vX.Y.Z` tag, builds that version, checks that every build sends `c=ciojs-client-<version>` (with the `domless-` and `bundled-` modifiers), and runs the mock test suite against the source build, the bundle and the ES module bundle. Only then does it push the tag, create the GitHub release with generated notes and the bundles attached, publish the same package to npm with [Trusted Publishing](https://docs.npmjs.com/trusted-publishers) and provenance and, at the same time, upload the same bundles to the CDN (`https://cdn.cnstrc.com/sdk/client-javascript/<version>.js` and `latest.js`). Both wait for approval in the `release` environment, and one approval covers both. Once both are done, it deploys the docs to GitHub Pages. It commits nothing to `master`.

If a step after the tests fails, open the run and use **Re-run failed jobs**: it reuses the same build, and the steps that already finished are skipped. **Re-run all jobs** and new runs stop with an error once the commit has a release tag, so the same commit is never released twice.
