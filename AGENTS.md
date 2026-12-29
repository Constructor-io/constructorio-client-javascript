# constructorio-client-javascript: guide for agents

Browser-side JavaScript client for the Constructor API, published to npm as `@constructor-io/constructorio-client-javascript`. The source is CommonJS compiled by Babel. The published types are hand-written `.d.ts` files in `src/types/`, and the published docs are generated from JSDoc.

This is the root guide. Detail for each area is in the area guides listed at the end; read the one for the files you are about to change.

## Commands

Node 22.18.0 and npm 11, pinned through `volta` in `package.json`.

| Purpose | Command | Notes |
|---|---|---|
| Lint | `npm run lint` | eslint with spell check over `src/` and `spec/`. Also the pre-push hook. About 5 seconds |
| Type tests | `npm run compile && npm run test:types` | tsd reads the compiled `lib/`, so compile first. Every `test:all*` script runs it too. No CI workflow runs it |
| Build the test copy | `npm run pretest` | Compiles `src/` to `lib/` and copies it to `test/`, which is what the specs load |
| One spec block | `npx mocha spec/src/modules/<module>.js --retries 3 --grep "<title>"` | While you work. Run `npm run pretest` after every source change. `npx mocha` retries only when told to; leave `--retries` off for a run you expect to fail |
| Whole suite, mocks | `npm run test:parallel -- --jobs 3` | Once, before the pull request. Every request gets a named mock response, so it needs no keys or network. About a minute. Should be fully green. It runs every spec file, so do not also run a spec file whole |
| Whole suite, live | `npm run test:integration:parallel -- --jobs 3` | When a change needs the live API to accept it (see API families). About two minutes. Never fully green today: see the baseline under Tests |
| Preview the docs | `npx jsdoc --configure ./.jsdoc.json ./README.md --recurse ./src --destination <folder outside the repo>` | Nothing validates JSDoc, so check the rendered row |

Keep `--jobs 3` on either whole suite. With mocha's default worker count on a machine with many cores, a worker dies on an unhandled `error` event; the run then prints no `passing` and `failing` summary and exits 0, whatever failed. CI is not affected.

`.npmrc` sets `ignore-scripts=true`: npm never runs `pre*` or `post*` hooks. Every test script therefore builds explicitly: `npm run pretest`, `npm run bundle`, or a copy of `src/`. A new script must do the same. A bare `npx mocha` does not rebuild. `.npmrc` also sets `save-exact=true`.

Do not run `npm run clean` in the working tree. It deletes `node_modules` and the lockfile with `sudo`. `npm run bundle` and `npm run docs` write `dist/` and `docs/`, which are build output and not committed.

## API families

| Module | Family | A passing live test proves the API accepts a field |
|---|---|---|
| `src/modules/tracker.js` | `tracking` | Yes for the name: a spec waits for the `success` event, which fires only on a 2xx, and the API rejects fields it does not know. Not for the place: the API accepts `section` in the body on endpoints whose document puts it in the query |
| `search.js`, `browse.js`, `autocomplete.js` | `read` | Yes. These endpoints answer HTTP 400 to an unknown parameter |
| `recommendations.js` | `read` | No. The endpoint accepts and echoes unknown parameters |
| `quizzes.js` | `read` | Not established |
| `agent.js`, `pia.js`, and the deprecated `assistant.js` | `agent` | No. The agent spec's parameter tests only build URLs, and the PIA spec needs its own key |

## Change recipes

| Change | Recipe | Worked example |
|---|---|---|
| Add a parameter to a tracking method | `.claude/rules/tracker.md` | #454 (`analyticsTags` on `trackConversion`); #463 (one parameter on several methods) |
| Add a tracking method | `.claude/rules/tracker.md` | #489 (`trackAgentButtonClick`) |
| Add a parameter to a read method | `.claude/rules/read-modules.md` | #435 (`variationId` on `getRecommendations`); #447 (a JSON parameter per section) |
| Add a read method | `.claude/rules/read-modules.md` | #288 (`getQuizResultsConfig`) |
| Add a module | `.claude/rules/client-entry.md` | #449 (the PIA module) |
| Add a client option | `.claude/rules/client-entry.md` | #472 (`additionalTrackingKeys`); #460 (a constructor-only option) |

Every change also touches types and specs: read `.claude/rules/types.md` and `.claude/rules/specs.md` as well.

## Conventions

- **Names.** Public names are camelCase. Names on the wire are whatever the API spec says, usually snake_case. In read modules the mapping is written by hand and is often irregular (`resultsPerPage` is sent as `num_results_per_page`), so take the wire name from the spec.
- **Errors.** Tracking methods never throw: bad input returns an `Error`, success returns `true`. Read methods throw inside the URL builder, and the public method turns that into a rejected promise.
- **Lint.** airbnb-base with `max-len` 120 (JSDoc lines count unless they hold a URL), `max-params` 4 and `complexity` 20. Some module files disable a rule at the top of the file, and `tracker.js` also disables `complexity` on single functions with `// eslint-disable-next-line complexity`. When new code needs an exception in a file that has none, use the single-line form, so the rule keeps applying to the rest of the file.
- **Spelling.** The spell check is a lint error. Add a new domain word to `words` in `cspell.json`.
- **Console.** Library code writes nothing to the console.
- **Docs.** JSDoc on the method is the only source of that method's published docs, and `README.md` is the docs home page. Match the wording and doc links of the sibling method.

## Tests

- Specs run in two modes. In mock mode (`NETWORK_MODE=mock`), the default for `npm test`, `test:parallel`, `test:src*`, `test:bundled*`, `test:all*` and `test:release` (which the `Publish` workflow runs against the release build without recompiling), every request gets a named mock response from `spec/mocks/`. In integration mode, every script with `:integration` in its name and a bare `npx mocha`, requests go to the live API. The npm scripts run mocha with `--retries 3`.
- Integration mode reads keys from `.env`: `TEST_REQUEST_API_KEY` (most specs, and every tracker block except media), `TEST_MEDIA_REQUEST_API_KEY` (two tracker media blocks), `TEST_PIA_REQUEST_API_KEY` (the PIA spec). Mock mode needs none and sets placeholders. `SKIP_NETWORK_TIMEOUT_TESTS=true` skips the timeout tests, as the weekly integration run does. Mock mode runs them, because its responses arrive after a fixed delay.
- Mock mode should be fully green. Integration baseline as of 2026-11-10: every live run fails two tests, the "before all" hooks of `trackMediaImpressionView` and `trackMediaImpressionClick` (a `TypeError` reading `banner_ad_id`, CDX-796). Locally, with only `TEST_REQUEST_API_KEY`, those two fail and so does every test in `ConstructorIO - Pia` except the two that pass an invalid key: 22 failures in all with `SKIP_NETWORK_TIMEOUT_TESTS=true`, 26 without it. Judge a change by new failures, by test name.
- On a pull request CI runs lint, the mock suite three ways (source, bundle, ESM bundle), a spell check over `**/*.js`, a licence check, a dependency check (Diffend), CodeQL and an automated review. It does not run the type tests or the integration suite. The mock suite needs no keys, so it also runs on a pull request from a fork.
- The integration suite runs the same three ways every Monday at 9:00 am EST (`run-tests-integration.yml`, or start it by hand) and posts the result to Slack through `CUSTOMER_INTEGRATIONS_SLACK_WEBHOOK`, tagging `@hey-customer-developer-experience` when it fails or is cancelled.

## Generated and off-limits

| Path | Why | Written by |
|---|---|---|
| `src/version.js`, `version` in `package.json` and `package-lock.json` | Hold the placeholder `0.0.0-development`. The release sets the real version at build time and commits nothing | The release workflow |
| `lib/`, `test/`, `dist/`, `docs/` | Build output, not committed. The release builds `dist/` for the CDN and `docs/` for GitHub Pages | `npm run compile`, `npm run pretest`, `npm run bundle`, `npm run docs` |
| `src/utils/events.js` | Vendored | Nobody |

Any file placed under `src/` is copied into the npm package. Keep notes and guides out of it.

## Pull requests

- **Branch:** the name the issue tracker suggests, pushed to this repository. A pull request from a fork runs without test keys.
- **Title:** `[CDX-123] <summary>`. Without a ticket: `[NO-REF] <summary>`. Reviewer assignment reads the ticket from the title.
- **Base branch:** `master`.
- **Review:** one approval from a maintainer of this repository, or two approvals. Automated review and reviewer assignment skip draft pull requests, so mark it ready when you want review.
- **Diff:** only the change. No reformatting, no whitespace edits, no `.only` left in a spec.

## Releases

Maintainers release after the merge by running the `Publish` workflow (`.github/workflows/publish.yml`) from `master`; the README's Releasing section has the steps. The workflow works out the version from the latest `vX.Y.Z` tag, sets it at build time, runs `scripts/verify-release-version.js` and the mock suite (`test:release`), then pushes the tag, creates the GitHub release, and publishes the same build to npm (Trusted Publishing), the CDN and GitHub Pages. It commits nothing. A feature pull request never changes the version fields.

There is no changelog file. GitHub generates the release notes from pull request titles, so the title is the changelog line. Put a one-sentence release note and a suggested bump in the pull request body.

### Canary releases

`.github/workflows/publish-npm-canary.yml` publishes a throwaway npm version from a pull request, so a change can be tried in a real app before it is released. `.github/workflows/request-npm-canary.yml` starts it.

- **Start and stop.** A person with write access adds the `canary` label to an open pull request into `master` from a branch in this repository. Every later push publishes a new canary while the label is on. Removing the label stops it. Forks never publish. A push by an app does not publish, and neither does a push to a pull request with merge conflicts. To publish such a commit, a person with write access runs **Publish canary to npm** from the Actions tab with the pull request number.
- **Version.** `<latest release>-canary.<short hash>.<run number>`, where the latest release is the highest `vX.Y.Z` tag. With a line `canary-name: <name>` in the pull request description it is `<latest release>-<name>-pr<number>.<run number>`. The name is 1 to 40 lowercase letters, digits and hyphens, and starts with a letter.
- **Install.** By the exact version in the bot comment on the pull request. All canaries share the `canary` dist-tag, and `latest` never moves.
- **Slack.** Every publish is posted to `#cdx-canary-releases` in Slack (version, pull request, commit, who added the label, who asked), one thread per pull request. The CDX Canary Releases app posts with the `SLACK_CANARY_BOT_TOKEN` secret of the `npm-canary` environment, and the thread is remembered in a hidden line of the bot's pull request comment. A failed post fails the run after the publish; re-run the failed jobs to post again.
- **Changing the workflow.** There are two files. `request-npm-canary.yml` runs on `pull_request` and only asks for a publish, so a pull request can change it and it holds no rule that matters. `publish-npm-canary.yml` holds every rule and is started on `master`, so an edit to it has no effect until it is merged and cannot be tried from its own pull request. Its result is not a check on the pull request: look at the bot comment, Slack, or the Actions tab. Publishing also depends on two settings outside the repository. The `npm-canary` GitHub environment must allow only `master`. The trusted publisher on npm names `publish-npm-canary.yml` and that environment, so renaming either breaks publishing. npm refuses trusted publishing from `pull_request_target`, which is why the publish is a separate `workflow_dispatch` workflow.
- **Agents.** A canary is a public npm version that stays on npm. Do not add the `canary` label or a `canary-name:` line unless asked.

## Area guides

Each loads automatically in Claude Code when a matching file is opened. Other tools: read the one that matches.

| Guide | Covers |
|---|---|
| `.claude/rules/tracker.md` | `src/modules/tracker.js`, the request queue, tracker types and specs |
| `.claude/rules/read-modules.md` | Search, browse, autocomplete, recommendations, quizzes, agent, PIA |
| `.claude/rules/client-entry.md` | `src/constructorio.js`: client options and module wiring |
| `.claude/rules/types.md` | `src/types/`: declarations and type tests |
| `.claude/rules/specs.md` | `spec/`: how the specs run and how to write one |
