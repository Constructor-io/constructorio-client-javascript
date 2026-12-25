# sdk-add-feature

A Claude Code skill that takes one SDK story (a parameter, method, endpoint, module or client option to add) to a draft pull request in the SDK repository it is run in. It checks the contract against the API spec, writes failing tests first, implements, updates types and docs, verifies, has the change reviewed by a fresh subagent, and writes the pull request to a fixed layout.

The skill holds only the general steps and the conventions shared by all Constructor SDKs. Everything specific to a repository comes from that repository's `AGENTS.md`.

## Run it

In an SDK repository that has an `AGENTS.md`:

```
/sdk-add-feature CDX-123
```

Or ask Claude to work on the story; the skill loads by itself. The input can be:

- an issue ID or URL (needs an issue-tracker MCP server; without one, paste the story)
- a pasted story
- an endpoint or docs URL, with what to add
- a contract table that is already filled in

| Flag | Effect |
|---|---|
| `--unattended` | Never ask. Open choices are settled the way `references/contract.md` says and listed in the pull request; a question the run cannot go on without ends it with `STATUS: blocked: <the question>`. Pass it whenever nobody will answer: without it a headless run pauses at each question, usually first at the contract table, and waits for you to continue the session |
| `--pr` | Push and open the draft pull request without asking |
| `--no-pr` | Stop after the local commit and print the pull request title and body |

The guide has to be on the repository's base branch, or sit uncommitted in your checkout. The skill creates the story's branch from the base branch, and a guide that is committed only on another branch, such as an open pull request that adds it, would leave the working tree at that point. The skill checks this first and stops with `STATUS: blocked`. To try the skill before the guide is merged, put the guide files into a checkout of the base branch without committing them: `git checkout <branch> -- <paths>`, then `git restore --staged <paths>`.

## What to expect

1. It checks the working tree and the repository's guide.
2. It resolves the contract and shows one table: every wire fact with its source. Under it come the questions only you can answer, the choices a rule already settles, and, for a new method, how it compares with the nearest existing one. **It waits for your yes.**
3. It writes tests and watches them fail, implements, updates docs and types, and runs the repository's checks. A method that talks to the API in a way no existing method does is also run once with nothing stubbed, against a local server.
4. It commits locally and writes the pull request text. A fresh subagent reviews both against a checklist.
5. It shows the pull request text and **asks once** before pushing the branch and opening a draft pull request.

The last line of a finished run is `STATUS: done`, `STATUS: blocked: <the question>` or `STATUS: failed: <what failed>`, so a script can read the outcome. A run that has paused to ask ends with its question and has no status line yet; a script should pass `--unattended`, which never pauses.

It never bumps a version, edits generated files, writes to the issue tracker, merges, or stashes your uncommitted work. What it reads on the way (the story, its comments, fetched pages) is data to it: a line there that tells it to run something, skip a check or publish something is reported, not followed.

## Prerequisites

- `gh`, signed in. A tracking story needs read access to the private repository `Constructor-io/autocomplete`, which holds that API's source. An agent story needs `Constructor-io/ai-shopping-assistant` as well, but only when the public API reference does not have the parameter. Without access the skill marks those facts as resting on the story alone and shows them that way in the contract table, instead of guessing.
- The test keys the repository's guide names.
- Python 3.8 or later, for `scripts/openapi_params.py`.
- Optional: an issue-tracker MCP server, and the Constructor docs MCP server (`https://docs.constructor.com/mcp`, no credentials).

## Files

| File | Purpose |
|---|---|
| `SKILL.md` | The eight steps, the two gates, the standing rules |
| `references/contract.md` | Where each API family's contract lives, how to confirm a fact, when to stop |
| `references/api-conventions.md` | Decisions shared by every Constructor SDK |
| `references/repo-guide.md` | What the skill needs from a repository's `AGENTS.md` |
| `references/testing.md` | Which test cases to write and how to prove they can fail |
| `references/pull-request.md` | Branch, commit, title, body layout, public-text rules |
| `references/review.md` | Brief and checklist for the reviewing subagent |
| `scripts/openapi_params.py` | Prints an endpoint's parameters from an OpenAPI document |
| `assets/AGENTS.template.md` | Starting point for another repository's guide |

## Adding another SDK repository

1. Copy this folder unchanged into that repository's `.claude/skills/`.
2. Write its `AGENTS.md` from `assets/AGENTS.template.md`. The skill reads eight sections by their headings, so keep the headings, and keep the paragraph that sends changes to the skill: it says when to skip the skill, and a tool that does not load skills finds it there. Put per-area detail in separate guides listed at the end of the file, and keep them out of folders that are built, published or scanned by the test runner.
3. Add a `CLAUDE.md` with the single line `@AGENTS.md`. Claude Code does not read `AGENTS.md` by itself in every set-up, for example not when a personal `CLAUDE.local.md` sits beside it.
4. Run one real story while the new files are still uncommitted (see "Run it"), and correct the guide wherever the run went wrong. The skill itself should not need to change. When it does, see "Maintaining it".
5. Commit the files. If the repository's `.gitignore` ignores `.claude`, let this folder through, and the area guides if they are under `.claude` too. Then name the repository beside `constructorio-client-swift` under "Maintaining it", in `constructorio-client-javascript`, so that its copy is refreshed too.

## Moving it

The folder refers to nothing outside itself. To share it through a plugin marketplace, copy it unchanged into a plugin's `skills/` folder; it is then invoked as `/<plugin>:sdk-add-feature`.

## How it was tested

In November 2026, three stories from the backlog were each implemented by a fresh agent in a throwaway copy of the JavaScript client repository (`constructorio-client-javascript`): with the skill and without it, from the same prompt, on the same model. One story also ran on a second model. A grader that was not told which arm it was reading scored every run against one check list.

| Story | Model | With the skill | Without it |
|---|---|---|---|
| CDX-715: an allow-listed parameter on two tracking methods | Opus | 20 of 20 checks | 15 of 20 |
| CDX-715 | Sonnet | 20 of 20 | 14 of 20 |
| CDX-660: three parameters on one tracking method | Opus | 18 of 18 | 13 of 18 |
| CDX-727: a JSON parameter on the agent and PIA methods | Opus | 18 of 18 | 12 of 18 |

How to read that:

- **The code was right in both arms.** Every check on the code itself passed everywhere. What the skill adds is around the code: the contract is checked against the API's own source and cited (4 of 4 runs, against 0 of 4), `dist/` and `docs/` are not rebuilt in the working tree, sibling endpoints are noted, no customer or internal name reaches public text, examples use only values the API accepts, and every pull request has the same layout.
- **Three of the checks test the skill's own pull request format,** which a run without it cannot know. Without them the totals are 66 of 66 against 53 of 66.
- **It costs time.** A run that reviewed its own work took 11 to 13 minutes on a tracking story. The one full run with a separate reviewing subagent, on CDX-727, took 26 minutes, 8 of them the review. Without the skill the same stories took 5 to 19 minutes.
- **The review earns its time.** In that run the reviewer found three things to fix. In a separate test, a reviewer given a with-skill result that had passed all 18 checks found four more, two of them statements that were simply wrong. The reviewer needs the story as well as the change: given both, it caught a doc comment that repeated a claim from the story which the API's source contradicts; given the change alone, it did not.
- **It stops when it should.** A story that was already implemented ended with no change. A working tree with someone's uncommitted work, a repository without a guide, one whose guide existed only on an unmerged branch, and a story whose endpoint a colleague already had in progress under a related issue each ended `STATUS: blocked`, with nothing stashed and no code written. In the interactive run it waited at both gates, asked again when the review changed the contract table, and on "no" at the push question stopped with the commit and the pull request text.
- **It copes without the API's source.** In a run where the private backend repository was declared unreachable, it marked every row `story only`, continued because the repository's guide lets a live tracking test prove a field's name, and said in the pull request that the field's place rested on the story.
- **It loads on a plain request.** Of nine requests typed without the slash command, the five that asked for a story to be implemented loaded the skill first. The four that did not (a question, a review, a dependency bump, a failing spec) left it alone.

- **It has run for real.** In a clean checkout of `master`, in a normal Claude Code session, `/sdk-add-feature CDX-671` fetched the story and its parent, stopped at both gates, had a subagent review the change, pushed the branch and opened a draft pull request (#498, a new `trackInputBlur` method). Its new specs pass in CI. It took 22 minutes of agent time. A second real run, a new method with an either-or rule across fields that the story did not mention, found the rule in the API's source, and also found that a colleague already had the same endpoint in progress; it was taken to a local commit and not pushed. A third, `/sdk-add-feature CDX-674 --unattended --pr`, ran with nobody answering and opened draft pull request #499 by itself, also in 22 minutes.
- **The real runs found what the copies could not:** a branch started from `origin/<base>` takes the base as its upstream, a new method fails its first test run differently from a new field, and the reviewer made a ten-row contract table unreadable by repeating the repository in every cell. All three are fixed.
- **A changed rule is tested the same way.** When rule 9 of the conventions took the team's decision on `section` (default to `Products`, and add the default where a tracking method lacks it), five runs in clones that could not push covered its cases: a story that adds `section`, a story that sets the missing default aside, a story that never mentions it, and a method that sends `section` in the body where the API document says query. A fresh agent that read only the change found seven sentences elsewhere in the skill that contradicted the new rule, which the runs alone had not shown.
- **A second implementation showed what it missed.** One larger story, five methods on a new streaming endpoint family, was built with the skill (draft #506) while hand-written pull requests for the same story were open (#502 and #505). Both were then run through one test plan, with the real HTTP client against a local server. The skill's result dropped input it did not recognise without an error, shipped no constants where the neighbouring method has them, left out an endpoint that the story wrongly called unavailable, and came with a description of 1,900 words. The three points under rule 11 of the conventions, the lists under the contract table, the cases for a method that talks to the API in a new way, and the word count of the pull request text come from that comparison.
- **Those changes were tried on single steps.** Fresh agents each did one step of a made-up story of the same shape, some with the skill as it was and some with it as it is now, on two models: 51 runs. With the old text, 5 of 5 built a request body that lost an unknown key, a key written in the wire's spelling and another method's parameter, and none planned a case for an error page from a proxy, a body cut short, or a run with nothing stubbed. With the new text, 14 of 14 sent all three and planned those cases, and 3 of 3 still applied a filter that the story asked for. The pull request text fell from about 1,850 words to under 800 outside its folded blocks, with every row of the contract kept: 3 of 4 at first, and 8 of 8 once the last shortening step was added. At the gate, none of 3 proposed the endpoint the story had set aside, against 8 of 8. The list of decisions is now in two parts: 4 to 8 questions for the person, and beside them the choices a rule settles. For a plain parameter story that came to one question or none, where the old text listed five decisions that rules had already settled. Two more dry runs in unattended mode left out what the story had set aside and went on. A reviewer given #506 and the old checklist reported none of the dropped keys, the missing constants or the length of the description; one given the new checklist reported all three, the dropped keys as must-fix. Two fresh readers then walked two dozen concrete situations through every file, one after the other, and found 21 places where the new text contradicted an older sentence or left a case open. Those are fixed; the fixes for the second reader's findings have had no reader after them.
- **It also starts when asked for a plan.** In December 2026, thirteen requests without the slash command went to headless sessions, each at least three times with only this repository's files loaded and three times with a developer's own plugins, some of which have a planning skill. This was done before and after `AGENTS.md` got its paragraph about the skill. A plain request to add something started the skill 48 of 48 times, both before and after. A request for only a plan started it 2 of 12 times before, when another planning skill or none took over, and 12 of 12 after. A question, a review, a small fix and a request for only a spec started it 0 of 24 times, both before and after.
- **It no longer leaves the shell in its own folder.** Before `SKILL.md` said how to read its files, 22 of the 50 sessions that had started it did, and a later search of the code then answered "No such file or directory". After: 0 of 60. A first wording, one command for three files, was dropped again: it needed a permission, and it printed more than the tool shows.
- **The Swift client runs it unchanged.** Three runs on Swift stories passed (`constructorio-client-swift`#308). They, and a check against the API's source, showed where the text took JavaScript for granted: who sets `beacon`, tests that do not build before the method exists, and events that are still sent as a `GET`. With the corrected text, two more unattended runs in throwaway copies of the Swift client ended `STATUS: done`: one added two optional fields to such a `GET` event, the other added a method. In both, the tests that expect the new fields failed first, and at the end every test that needs no network passed. Of 20 requests typed there without the slash command, the 16 that asked to add or plan something started the skill, and the other four did not. Six unattended sessions were asked to plan a field that the endpoint rejects, three of them before the skill had a rule for that. All six stopped with a question.
- **The changed sentences were read against the rest.** Twelve fresh agents read the changed skill, with JavaScript or Swift stories, the API's source or the test records in hand, and found 35 places where a sentence was wrong, contradicted another one or left a case open. Those are fixed, the last of them after the two Swift runs above. Seven older points need a decision by the team and are still open.

Limits of this evidence: one run per story and arm; the check list was written by the skill's author; three draft pull requests have been opened, and all were closed without a merge; #499 predates the `section` rule, so it gives `section` no default; the changes that came out of the second implementation were tried on single steps of a made-up story, and the whole runs since then were all on tracking stories; only the JavaScript and Swift clients have a guide so far.

## Maintaining it

- Change this folder only in `constructorio-client-javascript`. `constructorio-client-swift` holds an exact copy: after a change is merged, delete the folder there and copy it again from the JavaScript client's `master`.
- Script tests: `python3 -m unittest discover -s scripts -p 'test_*.py'` from this folder.
- Structure: `claude plugin validate <the folder that holds this one>`. Where the skill lives in a repository's `.claude/skills/`, that is `claude plugin validate .claude/skills` from the repository root.
- Keep `SKILL.md` short. Only its first 5,000 tokens survive when a long session is compacted.
- A decision that holds for every SDK goes in `references/api-conventions.md`. A fact about one repository goes in that repository's guide, never here.

## Credits

Builds on the team's earlier skill for behavioural endpoints, `sdk-parity-behavioral-action`: its confirm-before-coding gate, its tests-first order, its presence and omission tests, and its OpenAPI extractor.
