# Tests for a contract change

The repository's recipe says where tests live and how they are written. This file says which cases to write and how to prove they test something.

## Which cases

For each parameter, on each method the contract table lists for it, write one case per kind of input:

| Case | Write it when | It asserts |
|---|---|---|
| Present | Always | The request carries the wire name, in the right place, with the value passed |
| Each allowed value | The type is an enum with three or fewer members | The same, once per member |
| Alias | The method accepts a second public name | The alias reaches the same wire field |
| Omitted | The SDK supplies no default for the field, and neither the language nor the method requires it | The wire field is absent, not `null` and not empty |
| Default | The SDK supplies a value when the caller passes none, as it does for `section` on tracking methods | The request carries the default, in the place the contract table gives. The field's Present case then passes some other value, or it could pass on the default alone |
| Bad value | A decision listed at the gate has the SDK filter or reject | One representative per kind: wrong case, empty, unknown value, wrong type |
| Passed through | The parameter is an object, or a list of objects, that the caller supplies, and no listed decision has the SDK filter its keys | A key the contract does not list, put inside it, reaches the request with its value, as rule 11 of `api-conventions.md` asks |
| Merge | A client-level default exists for a dictionary | Per-call keys win and default keys remain |

Aim for at most ten new cases per method for one parameter. Where tests call the live API, each case is a network round trip that can be rate-limited. A second member of the same kind adds time and flakiness without adding coverage.

The Passed through case tests only what the SDK sends. Where the tests call the live API and that API refuses a key it does not know, stub the transport for this one case, as the repo guide shows.

When an existing test already sends every optional parameter, add the new one to it and assert it there. Add a separate Present case only if that leaves a kind of input uncovered.

## When the method talks to the API in a new way

This applies when no existing method of the repository sends this kind of request or reads this kind of answer: the first to send a body, the first to read a stream, the first on another host. The parameter cases above do not reach the code that is new here. Add one case for each way the answer can differ from what the API document promises:

| Case | The answer | It asserts |
|---|---|---|
| Refused | An error status with the documented error body | The caller gets the status and the API's error fields |
| Refused by something else | An error status whose body is not the documented one, such as an HTML page from a proxy | The caller still gets the status, not a parser's complaint |
| Not what was asked for | A success status with another kind of body than the request asked for | An error that says so |
| Cut short | A body that stops before its documented end | An error, after everything that arrived before it |
| Fails part-way | A failure the API reports inside a body that began well | What the contract says the caller gets, after everything that arrived before it |

A stub answers the way you believed the transport behaves, so these cases prove less than they seem to. After the implementation and before Verify, run the new code once with nothing stubbed: with the real HTTP client against a local server that plays each case above, and against the live API where the guide's keys allow it. The repo guide says how its client is pointed at another host. Keep the script outside the repository, and give the command and what it showed under Evidence. A fault it finds gets a test that fails first, like any other.

## Prove the tests can fail

Write the tests before the implementation and run them.

- Where the tests run a built copy of the code, build it from the unchanged source first. A copy left over from another branch can already contain the field, and then nothing fails.
- At least one new test must fail, and for the right reason. Which reason is right depends on what the story adds:
  - **A request parameter:** a Present case fails because the wire field is missing from the request. When the only change to a field is its default, the Default case is the one that must fail, for the same reason.
  - **A method or a module:** every case that calls it fails because it does not exist yet. Where such a case does not even build, see below.
  - **A client option, or anything else that no request shows:** a test of its default or of its effect fails because the option is not stored or not applied.
  - **Types only:** a type test that uses the new type fails to compile or to match, while the request tests pass unchanged. This is also the case for a parameter the code already forwards without naming it, such as a new key inside an object it passes through whole: a Present case for it cannot fail. Write the type test even where the guide asks for type tests only now and then: it is the only failing run such a change can have, so pick an assertion that does fail before the change.
- In some languages, such as Swift, a test that calls a method or passes an argument that does not exist yet does not build, and then no test runs at all. That build error is not the failing run. First add the method and its parameters without the new wire fields, as the repo guide describes, so that the tests build. Then the Present cases fail because the fields are missing from the request, for a new method as well.
- Where the test runner retries, turn retries off for this run. A retry only repeats a failure you expect, and against a live API each one costs a full timeout.
- Record the failing output. It goes into the pull request's Evidence.
- An Omitted or Bad value case passes before the implementation exists. On its own it proves nothing.
- A failure for any other reason is not evidence: a typo, a stale build, or a timeout, unless the repo guide says that a failed assertion shows up as one. The guide says how its tests load the code under test and what a real failure looks like there.
- On a branch continued from an earlier attempt (`contract.md`, under "When to stop"), a test for something the branch already implements passes at once, and its failing run cannot be had any more. Name those tests under Evidence as not seen failing in this run, and do not undo code to stage a failure. What the branch still lacks gets its failing run as above. When it lacks nothing, step 3 is done with that note.

After the implementation the same tests pass. If a test you wrote first turns out to be wrong, fix it in place and say so under Decisions and assumptions; never loosen an assertion to get a pass. Everything else runs once, at Verify.

## Keep tests honest

- Assert the value, not only that the key exists.
- Build inputs fresh in each test. Do not mutate fixtures that other tests share.
- Search for focus markers before you finish (`.only`, `fit`, `fdescribe`, a skipped neighbour) and remove any you find.
- A test against live data needs a fixture that already exists. When none does, use the repository's stub pattern and say so in the pull request.
- When a test you did not touch fails, compare it with the baseline in the guide's `## Tests`. Report it by name either way.
