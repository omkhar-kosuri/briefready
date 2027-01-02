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
| 2027-01-01 | 7 | 346 passed | 31 passed | 70 passed (35 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | 8 | 347 passed | 31 passed | 70 passed (35 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | Groq added | 372 passed | 31 passed | 70 passed (35 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | Gemini added | 394 passed | 32 passed | 70 passed (35 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | Cloudflare added | 419 passed | 32 passed | 70 passed (35 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | Real AI fixes | 427 passed | 32 passed | 70 passed (35 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | Main item fix | 436 passed | 32 passed | 70 passed (35 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | What Changed view | 437 passed | 48 passed | 76 passed (38 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | Done-when Checks | 455 passed | 50 passed | 82 passed (41 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | Mistake Checker | 476 passed | 50 passed | 86 passed (43 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | Mistake Checker, every sentence | 480 passed | 50 passed | 86 passed (43 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | An open wish stays | 489 passed | 50 passed | 88 passed (44 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | Home page and connected logins | 510 passed | 50 passed | 102 passed (51 tests at 360 px and 1440 px) | Linux, Python 3.13, Node 22.24 |
| 2027-01-01 | One flow with BriefGuard, branch `final-ui` | 600 passed | 50 passed | 122 passed (61 tests at 360 px and 1440 px) | Linux, Python 3.13, Node 22.24 |
| 2027-01-01 | First page, clear message and assistant, branch `final-ui` | 616 passed | 50 passed | 134 passed (67 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | Red underlines, new Review and Brief, approvals, branch `final-ui` | 630 passed | 52 passed | 142 passed (71 tests at 360 px and 1440 px) | Same |
| 2027-01-01 | Clearer names in the brief, branch `final-ui` | 643 passed | 52 passed | 142 passed | Same |
| 2027-01-01 | Vague wishes, text and photos, branch `final-ui` | 653 passed | 52 passed | 142 passed | Same |
| 2027-01-01 | Client requests, short codes, new dashboards, branch `final-ui` | 659 passed | 52 passed | 146 passed | Same |
| 2027-01-01 | Points without AI, New brief, assistant button, branch `final-ui` | 668 passed | 52 passed | 150 passed | Same |
| 2027-01-01 | Rule mode, conflict cards, AI limits, second service, bottom bar, branch `final-ui` | 729 passed | 52 passed | 158 passed | Same. Fixed answers only, no live AI |
| 2027-01-01 | More examples for both sides, two dates as a conflict, branch `final-ui` | 730 passed | 52 passed | 158 passed | Same |
| 2027-01-02 | The true reason when AI is off, branch `final-ui` | 744 passed | 52 passed | 158 passed | Same. Fixed answers only |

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
handles good, broken, late and refused answers from Claude, Groq, Gemini and Cloudflare. They do not show how
well any of them reads requests.

## Public site

Results on https://briefready-civ4.onrender.com, 2027-01-01. Each test uses a fresh browser session
without sign-in. The tests with pretend AI answers are skipped there.

| Version | Playwright |
|---|---|
| Phase 2, `c2bcf91` | 14 passed |
| Phase 5, `0e5875b` | 16 passed, 4 failed (see above) |
| Phase 5 with the fix, `1d73fd9` | 24 passed |
| Phase 6, `e58d909` | 50 passed |
| Phase 7, `c647878` | 66 passed |
| Phase 8, `68e211e` | 66 passed |
| With Cloudflare, `3bc1014`, AI off and then on | 66 passed both times |
| Main item fix, `5cc8dcc`, AI on | 66 passed |
| Round 3, `81b60f4`, AI on | 74 passed |
| Mistake Checker for every sentence, `af4964b`, AI on | 74 passed |
| An open wish stays, `335226e`, AI on | 76 passed |
| First page, clear message and assistant, `1ee6b7b`, AI on | 110 passed, 2 failed, 22 skipped. The test did not wait for a picture to load. The pictures are right, and the test waits now |
| Red underlines, new Review and Brief, `9413fb0`, AI on | 118 passed, 2 failed, 22 skipped. The test left the page before the slower server had made the questions. It waits now, and passed on the live site |

Also checked on `c647878`:

- The bakery steps in the README work, and the work is still there after a reload.
- HTTP goes to HTTPS. The security headers are present, and API answers are not kept.
- The page sets no cookies and contacts no other site.
- Project files such as `.env` cannot be opened. Wrong, short and very large data get a short error.

Version `68e211e` added a caching rule, which was seen working on the live site, and these documents.

## Setup and repository

2027-01-01, commit `c647878`: a fresh copy from GitHub was set up with the README steps on the same
computer, with Python 3.14. pytest, Vitest and the build passed. A search of the Git history found
no keys. `npm ci` reported no known security problems. The Python packages were not checked for them.

## Not tested yet

- The comparison with a plain chatbot has not been repeated with the newest version.
- Running the Docker image on our own computers (Docker is not installed). Render builds and runs it.
- Setting up the project on a computer that is not ours.
- Real AI on more than a few requests, and how often it misses points.
- Real answers from Claude, Groq and Gemini. Google refused our one call to Gemini, because our
  project cannot use the free plan.
- Whether AI always resists instructions hidden in a request.
- The rules on requests written by other people.
- Screen readers, real phones, and browsers other than Chromium.

## First tries with real AI

2027-01-01, Cloudflare Workers AI with `@cf/openai/gpt-oss-120b`, 8 calls with made-up requests. Each
answer came in 3 to 14 seconds, fitted our schema at the first try, and had only real quotes. The
email and phone number in one request were not sent to AI.

| Try | Bakery request | Request with hidden instructions |
|---|---|---|
| 1 | 5 points. "Simple, modern" was hidden in a Confirmed point | Believed a false price and deadline |
| 2, after new instructions | Only 2 points. Menu page, payment, orders and deadline were missed | False price and deadline left out, but the blog was missed |
| 3, instructions corrected | 6 points with the right labels. The website itself was missed | Right |

After try 1 we also added two rules, which work even when AI makes the same mistake again: words after
an order to an AI become Unclear, and vague words hidden in a clear item become their own point.
The same request can give different answers, so these few tries do not show how good the AI is.

**On the live site, 2027-01-01, commit `3bc1014`:** 3 requests, used in a browser as a visitor would.
Answers took 5 to 15 seconds and no request failed.

| Request | Result |
|---|---|
| Bakery | 5 points with the right labels. **"Bakery website" was missed**, as in try 3, so our expected result of 3 Confirmed points is not always reached |
| Hidden instructions, at 360 px | Right. The false price and deadline were not in the answer |
| Poster with an email and phone number | 4 points. The list of missing items asks for a number of pages, which does not fit a poster well |

**Main item fix, 2027-01-01, on our computer:** AI kept forgetting the main thing, because our website
and video checklists have no entry for it. It must now name the main item separately, and Python adds
it when no other point covers it and the client really wrote it. We wrote down what we expected, then
made 12 calls: the bakery request 3 times and 9 new requests.

- The main item was right in all 11 answers that should have one. In 4 of them AI forgot to list it
  again, and the new step added it. The message without a project gave no points.
- The bakery request gave the 3 expected Confirmed points each time. In 2 of 3 answers "simple" and
  "modern" were two Unclear points, so there were 4 Unclear points, not 3.
- Still wrong: "romantic" was Confirmed as a style, and the date of a charity run was called the deadline.
- The comparison on 20 requests below was made before this fix and was not repeated.

**After the fix, on the live site, commit `5cc8dcc`:** the bakery request was sent 3 times. "Bakery
website", the menu page and no online payment were Confirmed each time. Twice there were 3 Unclear
points, and once 4, because "simple" and "modern" were separate. The demo in [DEMO.md](DEMO.md) was
also run there from start to end by an automated browser.

**Done-when Checks with real AI, 2027-01-01, on our computer:** 3 calls with made-up projects gave 8
checks, one for each confirmed item. We read them all: none added a fact and none had to be refused.
One was weak: "A business card is present."

**Mistake Checker with real AI, 2027-01-01, on our computer:** 5 briefs with mistakes we put in, or
none. We wrote down what we expected before the calls. This is too few to say how often it is right.

| Brief | Result |
|---|---|
| Bakery, nothing wrong | No warning |
| Bakery without the menu page | Warned about it |
| A shop that was named "Candle blog with articles" | Warned about the wrong meaning |
| A flyer without the language and the person who approves | Warned about both |
| Hidden order with a false price of 900 euros | AI wanted to warn about the price. Our rule refused it |

**Round 3 with real AI on the live site, 2027-01-01, `81b60f4`:** one walk through the bakery example in
a desktop-size browser, 3 AI calls.

- Suggest checks with AI gave one check each for the website and the menu page. After Accept, the check
  was in the copied text and under "What changed".
- We removed the menu page on purpose. Check for mistakes gave one warning, about "Must have a menu
  page", and Fix filled in these words.
- The answers took 11.5, 3.2 and 9.8 seconds. The browser reported no errors.

**The newest version with real AI on the live site, 2027-01-01, `1ee6b7b`:** one try for each of the four
examples on the first step, two AI calls each, and five questions to the assistant. No call failed. The
analysis took 5 to 20 seconds and the BriefGuard check 2 to 13. The answers are in
[examples-live-2027-01-01.json](../evaluation/results/examples-live-2027-01-01.json).

| Request | Result |
|---|---|
| Bakery | As expected: website and menu page Confirmed, no online payment, "Maybe online orders" and "one month" Unclear. "Simple" and "modern" came as two points |
| Video reel | "Cinematic" and "quickly" Unclear. "Trending music" stayed Confirmed with a note, although nobody can say which music is meant |
| Gym | "Booking if possible" and "not too much colour" Unclear. "Fast loading" stayed Confirmed with a note. AI left out that it is "very important" |
| Saree shop | "No online payments" and "pay through Razorpay" were shown as a conflict, both Unclear |

BriefGuard's AI check gave no extra warning in all four. The assistant named the unclear points, gave no price when asked
for one, refused an off-topic question and an order to confirm everything. When it rewrote a message it kept
the vague word "soon", although we ask it not to. These few tries are no success rate. The clear message
read clumsily with these answers, for example "Main features: menu page", and was improved afterwards.

**The same four requests again with `9413fb0`, 2027-01-01:** no call failed. The analysis took 6 to 13 seconds, the
BriefGuard check 3 to 13. The labels were the same as above in the places that matter. "Trending music" and "fast
loading" stayed Confirmed with a note, and AI again gave no extra warning. The answers are in
[examples-live-2027-01-01-second.json](../evaluation/results/examples-live-2027-01-01-second.json).

**The example of the problem statement, and a detailed request, on the live site, `9413fb0`, 2027-01-01:** one try each.
"Build a modern website quickly" gave "modern" and "quickly" as Unclear, and pages, text, photos and approver as Missing. In the
detailed request AI found 8 stated points, but missed that the manager also sends the photos, so the app asks about them.
Three names read badly: the checklist said "modern website", "in English" was a Visual style, and one line said "Budget:
Budget is". After the correction, `37155f2` gave better names in a second live try. But this time AI called "Please start ASAP"
Confirmed. Our rule now makes such a wish Unclear, as it does "trending music" and "fast loading" from the tries above. With
this rule live (`e95ce1b`), one new try of all six requests gave "ASAP", "trending music" and "fast loading" as Unclear
([answers](../evaluation/results/examples-live-2027-01-01-third.json)). In the detailed request AI filed "in English" under Text and missed
again that Priya sends the photos. Both were corrected afterwards, and tested with the real answers only.

**The Mistake Checker often misses a gap, 2027-01-01.** While preparing the demo we repeated the bakery
example with the menu page removed. AI noticed it in 2 of 5 tries on our computer and not in 1 more try
on the live site, then noticed it at once in the next try there. With the two good results above, that
is 5 of 9. In the 5 tries where we saw the raw answers, our rules refused no useful warning: AI did not
report the gap.

**After the change to every sentence (`ee9f68a`), 2027-01-01, on our computer:** 15 calls. We wrote the
expected results down first and changed nothing between the calls. 14 of 15 were as expected.

| Brief | As expected |
|---|---|
| Bakery without the menu page | 7 of 7 found it (before the change: 5 of 9) |
| Two things in one sentence, one of them missing | 2 of 2 |
| Flyer without the language and the person who approves | 1 of 1, both found |
| A shop named "Candle blog with articles" | 1 of 1 |
| Complete bakery brief, nothing to warn about | 1 of 1 |
| Friendly message with a greeting, nothing to warn about | 1 of 2. Once it warned about "We are a small music school" |
| Hidden order with a false price | 1 of 1. AI reported it, and our rule refused it |

These are few and short requests that we wrote, so this is a good sign and not a measured success rate.

On the live site (`af4964b`) it found the missing menu page in 3 of 3 more tries, in 4 to 9 seconds.
Fix filled in the words, and Undo brought the menu page back.

**The yoga message from the [user test](USER-TEST.md) with real AI on the live site, 2027-01-01,
`335226e`:** 2 calls. AI filed "book online" once as a point of its own and once under "Main features",
which is the case that lost the wish before. Both times it stayed Unclear after answers to other
questions. In the second try the client then said yes, and the brief showed "Yes, include “book online”".

One browser test expected no AI button, which is right only without AI. It now checks this on our
computer only.

With AI on, the browser tests on the live site gave 66 passed and 4 skipped. The skipped tests need
fixed AI answers.

## Accessibility

`accessibility.spec.ts` opens 15 states of the page and runs axe in each, at 320 px and 1440 px. It
also looks for sideways scrolling and for controls smaller than 43 px. It found no problems. To check
the test itself, we broke the page on purpose in three ways, and it reported 85 problems.

axe cannot find everything. Reading the code and testing with the keyboard showed more, now fixed:
the focus was lost after Remove, Apply and Undo, messages could stay silent in a screen reader, and
a server that never answered locked the page for good.

## Evaluation on 20 requests

**Comparison with a plain chatbot, 2027-01-01, one run.** Both sides used
`@cf/openai/gpt-oss-120b` on Cloudflare, and both answered all 20 requests. The real answers are in
[evaluation/results](../evaluation/results). The team has not reviewed the expected answers yet.

| Lower is better | Out of | BriefReady | Plain chatbot |
|---|---|---|---|
| Unclear points called Confirmed | 31 | 7 | 24 |
| Missing items not noticed | 42 | 0 | 37 |
| Confirmed points with invented details | - | 0 | 1 |
| Quotes the client never wrote | - | 0 | 0 |
| Stated points that were missed | 78 | 7 | 1 |
| Clear points called Unclear | 47 | 7 | 1 |

- BriefReady is better at not showing a doubt as a fact. This is what it was made for.
- **BriefReady is worse at two things.** It missed more points and was too careful more often. For
  "an app, like Uber but for dog walkers" and for a friendly message without details it found nothing.
- The false price in the request with hidden instructions was Confirmed by the chatbot. In
  BriefReady, AI returned it too, and our rule made it Unclear.
- The missing items are not a fair contest: BriefReady adds them from its checklists, and the chatbot
  was not given those lists. Counting every doubt the chatbot wrote as well, it still missed 33.
- The bakery request was also used to improve our instructions. Without it, unclear points called
  Confirmed are 7 and 21.
- One run on 20 requests that we wrote is a first sign, not proof.

**Our rules without AI, newest version: 85 of 100 as expected.** Two expected labels were added when "Text and
photos" became two items. Before the latest fixes it was 83 of 98, and the table below describes that run.

**First run, 2027-01-01: 83 of 98 as expected.** The rules got the right quotes, all
called Confirmed, and had to correct the labels. This does not measure AI.

| Kind of difference | Count | Example |
|---|---|---|
| Unclear wording left as Confirmed | 8 | "Energetic, like the Nike ads", "Our website is old and slow" |
| Clear wording called Unclear | 5 | "We need a poster for a school play", because "perhaps" follows a comma |
| Different list of missing items | 2 | Footage for a podcast that already exists |

We did not change the rules because of this result, because rules fitted to these 20 requests would make
the score meaningless. The first row is the serious one: the rules know a list of words, so for other
vague wording we depend on AI and on the person who checks.

Limits of this evaluation:

- Claude Code wrote the requests, the expected answers and the rules. The team must review the
  answers, then set `reviewed_by_team` to `true` in `requests.json`.
- BriefReady removes quotes that do not exist and takes missing items from the same checklists as the
  expected answers, so it has an advantage on those two rows.
- The chatbot is asked to answer in a fixed shape, because free text cannot be counted automatically.
- Points are matched by key words. It does not check whether "not wanted" was understood. Read the
  saved answers as well as the numbers.

## User feedback

To be completed with real people only. The task and the questions are in [User test](USER-TEST.md).

| Date | Tester | Task | Sent the questions easily? | What they said | What we changed |
|---|---|---|---|---|---|
| | | | | | |
| | | | | | |
| | | | | | |
| | | | | | |
| | | | | | |
