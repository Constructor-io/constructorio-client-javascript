# Agent Insights migration guide

The Agent Insights methods on the `agent` module replace the deprecated AI Shopping Agent (ASA) and Product Insights Agent (PIA) methods. This guide covers 
- [What's changing](#whats-changing)
- [How to handle events](#handling-server_error)
- [How to migrate](#how-to-migrate) each deprecated method

The deprecated methods still work. They will be removed in a future version.

- **Deprecated:** `agent.getAgentResultsStream`, `assistant.getAssistantResultsStream`, `agent.pia.getSuggestedQuestions`, `agent.pia.getAnswerResults`
- **Replacements:** `agent.getChatInsights`, `agent.getQnaZeroStateInsights`, `agent.getQnaInsights`
- **Reference:** [`agent` module docs](https://constructor-io.github.io/constructorio-client-javascript/module-agent.html), [Agent Insights API reference](https://docs.constructor.com/reference/v1-asa-retrieve-agent-insights-chat)

# Why migrate

- **One API for every mode.** Chat, search, product Q&A, suggested questions, recommendations and query refinement all use the same request and event shapes.
- **Future support.** New features and API updates will land in the Agent Insights methods.

# What's changing

## Method mapping

| Deprecated method | Replacement | Notes |
|---|---|---|
| `agent.getAgentResultsStream(intent, parameters)` | `agent.getChatInsights(parameters)` | `intent` moves into `parameters.shopperInput`. `pageContext` is new and required |
| `assistant.getAssistantResultsStream(intent, parameters)` | `agent.getChatInsights(parameters)` | Same as `getAgentResultsStream`. The whole `assistant` module is deprecated |
| `agent.pia.getSuggestedQuestions(itemId, parameters)` | `agent.getQnaZeroStateInsights(parameters)` | `itemId` moves into `pageContext.itemId` |
| `agent.pia.getAnswerResults(itemId, question, parameters)` | `agent.getQnaInsights(parameters)` | `question` moves into `shopperInput`, `itemId` into `pageContext.itemId` |

The new methods take a single `parameters` object, plus an optional `networkParameters` object:

```javascript
agent.getChatInsights(parameters, networkParameters);
```

## Parameter mapping

### `agent.getAgentResultsStream` and `assistant.getAssistantResultsStream` → `agent.getChatInsights`

| Old parameter | New parameter | Notes |
|---|---|---|
| `intent` | `shopperInput` | |
| `domain` | `domain` | Unchanged |
| none | `pageContext` | New parameter (Required). See [Page context](#page-context) |
| none | `requestContext` | New parameter (Optional). See [Request context](#request-context) |
| `threadId` | `threadId` | Unchanged |
| `guard` | `guard` | Unchanged |
| `numResultsPerPage` | `numResultsPerEvent` | `numResultsPerPage` was already deprecated |
| `numResultsPerEvent` | `numResultsPerEvent` | Unchanged |
| `numResultEvents` | `numResultEvents` | Unchanged |
| `fmtOptions` | `fmtOptions` | Unchanged |
| `qsParam` | `qsParam` | Unchanged |
| `filters`, `preFilterExpression` | no direct equivalent | `pageContext.filters` describes the filters active on the shopper's page. |
| none | `stream` | Optional. `true` by default |

### `pia.getSuggestedQuestions` → `agent.getQnaZeroStateInsights`

| Old parameter | New parameter | Notes |
|---|---|---|
| `itemId` | `pageContext.itemId` | Required |
| none | `pageContext.pageType` | Required, usually `'pdp'` |
| `variationId` | `pageContext.variationId` | |
| `numResults` | `numQuestions` | |
| `threadId` | none | Zero state has no thread. Pass `threadId` to `getQnaInsights` instead |
| `preFilterExpression` | none | |
| none | `stream` | Optional. `true` by default |

### `pia.getAnswerResults` → `agent.getQnaInsights`

| Old parameter | New parameter | Notes |
|---|---|---|
| `itemId` | `pageContext.itemId` | Required |
| `question` | `shopperInput` | Required |
| none | `pageContext.pageType` | Required, usually `'pdp'` |
| `variationId` | `pageContext.variationId` | |
| none | `requestContext` | New parameter (Optional). See [Request context](#request-context) |
| `threadId` | `threadId` | Unchanged |
| `guard` | `guard` | Unchanged |
| `fmtOptions` | `fmtOptions` | Unchanged |
| `preFilterExpression` | no direct equivalent | `pageContext.filters` describes the filters active on the shopper's page. |
| none | `stream` | Optional. `true` by default |

### Page context

`pageContext` tells the agent where the shopper is in the catalog.

| Field | Notes |
|---|---|
| `pageType` | The type of page the shopper is currently viewing. |
| `itemId` | Required for `getQnaInsights` and `getQnaZeroStateInsights`, and for `getChatInsights` when `pageType` is `'pdp'` |
| `variationId` | Only valid when `itemId` is set |
| `searchTerm` | The search query that produced the current listing |
| `browseFilter` | Format: `{ name, value }`, the category or collection being viewed |
| `filters` | Filter expressions applied on the page |

### Request context

`requestContext` sends facts that apply to this request only, such as the shopper's state and store context. It's accepted by methods when enabled for the domain. When it isn't enabled, the API rejects the request with a `400`.

| Field | Notes |
|---|---|
| `prices` | Up to one item-level price and one variation-level price. Requires `pageContext.itemId` |
| `prices[].itemId` | Required. Must equal `pageContext.itemId` |
| `prices[].variationId` | Must equal `pageContext.variationId`. Leave out for an item-level price |
| `prices[].amount` | Required. A decimal string greater than zero, e.g. `'29.95'` |
| `prices[].currency` | Required. A 3-letter currency code |
| `prices[].expiresAt` | Required. ISO 8601 date-time. An expired price is ignored |
| `prices[].source` | Required. Who resolved the price: `'integration'` or `'browser'` |
| `prices[].reason` | Why the shopper gets this price, e.g. `'VIP Loyalty Program'` |
| `notes` | Free-text facts about the shopper, page or session. At most 40 lines |
| `offers` | Up to 6 offers on the product that the shopper doesn't have yet. Requires `pageContext.itemId` |
| `offers[].id` | Required. The storefront's ID for the offer. Never shown to the shopper |
| `offers[].itemId` | Required. Must equal `pageContext.itemId` |
| `offers[].variationId` | Must equal `pageContext.variationId`. Leave out for an item-level offer |
| `offers[].status` | Required. Why the shopper doesn't have the offer yet: `'locked'` or `'app_only'` |
| `offers[].unlock` | What unlocks a `'locked'` offer: `'login'` or `'membership'`. Required for `'locked'`, not allowed for `'app_only'` |
| `offers[].amount`, `offers[].currency` | The product's price under the offer. Send both or neither |
| `offers[].description` | What the offer gives, e.g. `'a free Toiletry Bag with any purchase'`. Required when there's no `amount` |
| `offers[].expiresAt` | Required. ISO 8601 date-time. An expired offer is ignored |
| `shopper` | `{ loggedIn, membership }`. `membership` is `'member'`, `'non_member'` or `'unknown'` (the default) |
| `store` | `{ chosen, nearest }`: the store the shopper chose, and up to 5 nearest stores, nearest first |

- Send `requestContext` on every turn it applies to. Once request context is enabled, a turn without it tells the agent that no price applies, so a price from an earlier turn isn't reused.

## Stream events

> **Warning:** The shape of the stream items has changed. The new streams return `{ event, data }` items, while the deprecated streams return `{ type, data }`. Update your event handling to `switch (item.event)`.

Change needed:

```diff
  const { value: item, done } = await reader.read();

- switch (item.type) {
+ switch (item.event) {
    case 'message':
      renderText(item.data.text);
      break;
  }
```

The event names are in `Agent.InsightsEventTypes`. Every event's `data` has a `result_id`, and a `thread_id` in conversational modes.

| Event | Description |
|---|---|
| `start` | Always emitted at the beginning of the server-sent event stream |
| `message` | Text produced by the agent: an answer, a pod title, or an explanation of the results |
| `item_results` | A set of product results, together with the Constructor request that produced them |
| `article_reference` | A relevant article from the agent's knowledge base. Emitted once per article |
| `follow_up_refinement` | A suggested refinement or follow-up action the shopper can take next. `getQnaZeroStateInsights` returns its questions as this event's `options` |
| `clarification_quiz` | Several questions the agent asks before it searches, rendered as one quiz. Opt-in per domain, and only on conversational domains |
| `image_meta` | An image the agent referenced while answering, such as a size chart or a dimensions diagram |
| `recipe_info` | A recipe the agent assembled, with its cooking times, serving size and ingredients. Emitted only by domains configured for recipes |
| `recipe_instructions` | The preparation steps for the recipe described by the preceding `recipe_info`. Emitted only by domains configured for recipes |
| `ping` | Sent periodically to keep the connection alive and prevent timeouts. Safe to ignore |
| `server_error` | An internal server error occurred after the response headers were already sent. See [Handling `server_error`](#handling-server_error) |
| `end` | Always closes the stream of server-sent events |

The stream also passes through event names the SDK doesn't know yet, so keep a `default` branch.

## Method behavior

The new methods return a Promise. It resolves to a `ReadableStream` when streaming, or to the JSON response when `stream` is `false`.

| Situation | Deprecated methods | New methods |
|---|---|---|
| Return value | `getAgentResultsStream`: a `ReadableStream`, returned synchronously. PIA: a Promise of JSON | A Promise of a `ReadableStream`, or of JSON with `stream: false` |
| Missing or invalid required parameter | `getAgentResultsStream` throws synchronously. PIA rejects | The Promise rejects, e.g. `parameters.pageContext.pageType is a required parameter of type string` |
| HTTP error before the stream starts | `getAgentResultsStream`: the stream errors with the `EventSource` error event. PIA rejects | The Promise rejects with an `Error` that has `status`, `statusText`, and `errors[]` and `trace_id` when the API sends them |
| Error after the stream started | A `server_error` item | A `server_error` item. See [Handling `server_error`](#handling-server_error) |
| Connection closes before `end` | The stream errors with the `EventSource` error event | `reader.read()` rejects with `<methodName> stream ended before the end event` |
| `networkParameters.timeout` | `getAgentResultsStream`: not supported. PIA: limits the whole request | With `stream: false`, limits the whole request. When streaming, limits only the time until the first event |
| Dispatched window events | PIA dispatches `cio.client.pia.getSuggestedQuestions.completed` and `cio.client.pia.getAnswerResults.completed` on `window` | None. Read the results from the stream or the JSON response instead |

## Environment requirements

The new methods use the client's `fetch`. Streaming also needs `ReadableStream`, `TextDecoder` and a response body that can be read as a stream (`response.body.getReader()`).

> **Note:** React Native's default `fetch` can't stream response bodies. Set `stream: false`, or supply a streaming-capable `fetch` in the client options. You no longer need an `EventSource` polyfill.

## Handling `server_error`

A `server_error` event means the server hit an error after it had already started sending the reply. The SDK passes it through as an ordinary stream item, and does not fail the stream:

- `reader.read()` does not reject. The `server_error` item arrives, then `end`, then the stream closes normally.
- The items that arrived before `server_error` are still valid. Treat the reply as **partial**: show what you have, and tell the shopper the answer may be incomplete.
- A read loop that only handles the events it renders will finish without noticing the error. Check for `server_error` explicitly.

```javascript
const stream = await constructorio.agent.getChatInsights({
  shopperInput: 'I want a waterproof jacket',
  domain: 'explorer',
  pageContext: { pageType: 'home' },
});
const reader = stream.getReader();
let isPartial = false;

while (true) {
  const { value: item, done } = await reader.read();

  if (done) break;

  switch (item.event) {
    case 'message':
      renderText(item.data.text);
      break;
    case 'item_results':
      renderProducts(item.data.response.results);
      break;
    case 'server_error':
      // The reply so far is still usable, but may be incomplete
      isPartial = true;
      break;
    default:
      // ping, end, and events this code doesn't render
      break;
  }
}

if (isPartial) {
  showIncompleteAnswerNotice();
}
```

With `stream: false`, the same case comes back as a resolved response with `status: 'partial'`:

```javascript
const response = await constructorio.agent.getChatInsights({ ...parameters, stream: false });

if (response.status === 'partial') {
  showIncompleteAnswerNotice();
}
```

> **Note:** `server_error` is different from an HTTP error. An HTTP error happens before the stream starts and rejects the Promise. `server_error` happens after the stream started.

# How to migrate

1. Replace the deprecated method with its replacement from the [method mapping](#method-mapping).
2. Move the positional arguments (`intent`, `itemId`, `question`) into `parameters`, using the [parameter mapping](#parameter-mapping).
3. `await` the call. The new methods return a Promise, and report invalid parameters and HTTP errors by rejecting it.
4. Read `item.event` instead of `item.type`, and update the event names to the [new events](#stream-events).
5. Handle `server_error` as a partial reply, and ignore `ping`.
6. Optional: set `stream: false` if you'd rather get one JSON response.
7. Remove listeners for the `cio.client.pia.*.completed` window events, if you used them. Details in [method behavior](#method-behavior)

For before/after examples of each method, see [Migration examples by method](#migration-examples-by-method).

# Migration examples by method

The stream examples only read one item; for a full read loop that also handles `server_error`, see [Handling `server_error`](#handling-server_error).

## `agent.getAgentResultsStream` → `agent.getChatInsights`

<details>
<summary>Show before/after example</summary>

**Before:**

```javascript
const stream = constructorio.agent.getAgentResultsStream('I want a waterproof jacket', {
  domain: 'explorer',
  numResultsPerPage: 5,
});
const reader = stream.getReader();
const { value: item } = await reader.read();

switch (item.type) {
  ...
}
```

**After (stream):**

```javascript
const stream = await constructorio.agent.getChatInsights({
  shopperInput: 'I want a waterproof jacket',
  domain: 'explorer',
  pageContext: { pageType: 'home' },
  numResultsPerEvent: 5,
});
const reader = stream.getReader();
const { value: item } = await reader.read();

switch (item.event) {
  ...
}
```

**After (JSON):**

```javascript
const response = await constructorio.agent.getChatInsights({
  shopperInput: 'I want a waterproof jacket',
  domain: 'explorer',
  pageContext: { pageType: 'home' },
  numResultsPerEvent: 5,
  stream: false,
});
const { ... } = response;
```

</details>

## `assistant.getAssistantResultsStream` → `agent.getChatInsights`

Similar to [`migration from agent.getAgentResultsStream`](#agentgetagentresultsstream--agentgetchatinsights).

<details>
<summary>Show before/after example</summary>

**Before:**

```javascript
const stream = constructorio.assistant.getAssistantResultsStream('I want a waterproof jacket', {
  domain: 'explorer',
});
const reader = stream.getReader();
const { value: item } = await reader.read();

switch (item.type) {
  ...
}
```

**After (stream):**

```javascript
const stream = await constructorio.agent.getChatInsights({
  shopperInput: 'I want a waterproof jacket',
  domain: 'explorer',
  pageContext: { pageType: 'home' },
});
const reader = stream.getReader();
const { value: item } = await reader.read();

switch (item.event) {
  ...
}
```

**After (JSON):**

```javascript
const response = await constructorio.agent.getChatInsights({
  shopperInput: 'I want a waterproof jacket',
  domain: 'explorer',
  pageContext: { pageType: 'home' },
  stream: false,
});
const { ... } = response;
```

</details>

## `agent.pia.getSuggestedQuestions` → `agent.getQnaZeroStateInsights`

The suggested questions arrive as the `options` of a `follow_up_refinement` event, or in `follow_up_refinement.options` of the JSON response. Pass one unchanged as `shopperInput` to `getQnaInsights`, with the same `pageContext`, to answer it.

<details>
<summary>Show before/after example</summary>

**Before:**

```javascript
const response = await constructorio.agent.pia.getSuggestedQuestions('jacket-123', {
  variationId: 'jacket-123-blue',
  numResults: 4,
});
```

**After (stream):**

```javascript
const stream = await constructorio.agent.getQnaZeroStateInsights({
  pageContext: { pageType: 'pdp', itemId: 'jacket-123', variationId: 'jacket-123-blue' },
  numQuestions: 4,
});
const reader = stream.getReader();
const { value: item } = await reader.read();

switch (item.event) {
  case 'follow_up_refinement':
    renderQuestions(item.data.options);
    break;
  ...
}
```

**After (JSON):**

```javascript
const response = await constructorio.agent.getQnaZeroStateInsights({
  pageContext: { pageType: 'pdp', itemId: 'jacket-123', variationId: 'jacket-123-blue' },
  numQuestions: 4,
  stream: false,
});
const questions = response.follow_up_refinement?.options || [];
```

</details>

## `agent.pia.getAnswerResults` → `agent.getQnaInsights`

<details>
<summary>Show before/after example</summary>

**Before:**

```javascript
const response = await constructorio.agent.pia.getAnswerResults(
  'jacket-123',
  'Is this jacket machine washable?',
  { threadId },
);
```

**After (stream):**

```javascript
const stream = await constructorio.agent.getQnaInsights({
  shopperInput: 'Is this jacket machine washable?',
  pageContext: { pageType: 'pdp', itemId: 'jacket-123' },
  threadId,
});
const reader = stream.getReader();
const { value: item } = await reader.read();

switch (item.event) {
  ...
}
```

**After (JSON):**

```javascript
const response = await constructorio.agent.getQnaInsights({
  shopperInput: 'Is this jacket machine washable?',
  pageContext: { pageType: 'pdp', itemId: 'jacket-123' },
  threadId,
  stream: false,
});
const { message } = response;
```

</details>

# TypeScript

- Each method has its own parameter type, for example `IAgentInsightsChatParameters` and `IAgentInsightsQnaParameters`.
- The result type follows `stream`:
  - `stream: false` gives `Promise<AgentInsightsResponse>`.
  - `stream` left out or `true` gives `Promise<ReadableStream<AgentInsightsEvent>>`.
  - A `boolean` only known at runtime gives the union of both.
- `AgentInsightsEvent` is a union of the known events, so checking `item.event` narrows `item.data` to that event's type.
- Response and event data keep the API's snake_case keys, for example `result_id` and `page_context`. Request parameters are camelCase.

```typescript
const stream = await constructorio.agent.getChatInsights({
  shopperInput: 'I want a waterproof jacket',
  domain: 'explorer',
  pageContext: { pageType: 'home' },
});
// stream: ReadableStream<AgentInsightsEvent>

const response = await constructorio.agent.getChatInsights({
  shopperInput: 'I want a waterproof jacket',
  domain: 'explorer',
  pageContext: { pageType: 'home' },
  stream: false,
});
// response: AgentInsightsResponse
```

# FAQ

**Can I keep using the deprecated methods?**

Yes, they still work, but they will be removed in a future version. To get new features and API updates for the `agent` module, we highly recommend migrating to the Agent Insights methods.

**My read loop finished without an error, but the answer is cut short. Why?**

The server probably sent a `server_error`. It arrives as a stream item, not a rejection. See [Handling `server_error`](#handling-server_error).
