# Testing

Commands are in the [README](../README.md#test-it).

## Automated results

| Date | Phase | pytest | Vitest | Playwright | Computer |
|---|---|---|---|---|---|
| 2027-01-01 | 1 | 8 passed | 11 passed | 6 passed (3 tests at 360 px and 1440 px) | Windows 11, Python 3.13, Node 20.19 |
| 2027-01-01 | 2 | 61 passed | 19 passed | 14 passed (7 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | 3 | 105 passed | 20 passed | 18 passed (9 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | 4 | 252 passed | 20 passed | 18 passed (9 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | 5 | 304 passed | 20 passed | 28 passed (14 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | 6 | 314 passed | 31 passed | 54 passed (27 tests at 360 px and 1440 px) | Same |

After phase 5 went live (commit `0e5875b`), 4 browser tests failed on the public site, although all
had passed on our computer. The public server is slower, and a click made while it was still
working was lost without a message. The controls are now locked during that time, and
`slow.spec.ts` repeats the problem with a slowed server.

The rule tests in `test_meaning.py` and `test_conflicts.py` hold real phrases with the label each
must get. We wrote both the phrases and the rules, so passing them does not show how often the
rules are right on new requests. A first check with about 50 new phrases found 15 or so that the
rules got wrong, most of them doubts they missed. Those were fixed and the main ones became tests.

`saving.spec.ts` covers a reload, deleting, damaged and changed storage, a full browser, a server
that does not answer, and two tabs.

In the browser test, the pretend AI calls every bakery point Confirmed. The rules correct it.

The AI tests use the real adapter and library with fixed answers, so they show that our code
handles good, broken, late and refused answers. They do not show how well Claude reads requests.

## Public site

2027-01-01: the first version, commit `c2bcf91`, was built from the Dockerfile by Render. All
14 Playwright tests passed on https://briefready-civ4.onrender.com, each in a fresh browser
session without sign-in. HTTPS, the security headers and the "no copy kept" header were checked.

## Not tested yet

- Running the Docker image on our own computers (Docker is not installed).
- Any call to the real Claude API: no key was available.
- Whether Claude resists instructions hidden in a request.
- The rules on requests written by other people.
- Screen readers, and browsers other than Chromium.

## Evaluation on 20 requests

Not run. Planned for phase 7.

## User feedback

To be completed with real people only.

| Date | Tester | Task | Sent the questions easily? | What they said | What we changed |
|---|---|---|---|---|---|
| | | | | | |
| | | | | | |
| | | | | | |
| | | | | | |
| | | | | | |
