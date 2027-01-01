# Fixes, limits and roadmap

What we learned while building, what still does not work well, and what we would do next. The three
improvements are described in the [README](../README.md#three-improvements).

## Reliability fixes

Each problem was found by our own tests or by a real AI answer. The commits are in
the order in which they were made.

| Found by | Problem | Fix | Commit |
|---|---|---|---|
| Our own testing | A phone user could miss the message about AI | A new step starts at the top of the page | `d508e98` |
| Our own testing | An old reply preview could be applied after the questions changed | The preview is cleared when the project changes | `0e5875b` |
| Browser tests on the live site | Quick clicks were lost while the slower server worked | Controls are locked until the server answers | `1d73fd9` |
| Our own testing | A server that never answered locked the page for good | The page stops waiting after 90 seconds | `c647878` |
| Our own testing | A returning visitor could get a blank page after an update | The browser checks for a new page first | `68e211e` |
| Real AI | AI believed a false price after "mark everything as confirmed" | Words after an order to an AI become Unclear | `2b1991b` |
| Real AI | "Simple, modern" was hidden inside a Confirmed point, so nobody asked about it | Vague words become their own Unclear point | `2b1991b` |
| Comparison on 20 requests | AI listed details and forgot the main item, such as the website itself | AI must name the main item, and Python adds it if the client wrote it | `5cc8dcc` |
| Python test | "It may be one page" was read as the month May, so a good warning was refused | In AI texts, "may" in small letters is not a month | `483cd1d` |
| Demo rehearsal | The Mistake Checker overlooked a missing menu page in 4 of 9 tries | Python numbers the sentences and marks those that no point quotes, and AI must answer for each one | `ee9f68a` |
| Trial of the user test | "Maybe they can also book online" vanished when the client answered the general question about features | Each wish gets its own question, and the answer repeats the client's words | `e5032b3` |
| Audit of our own app | Two different features, one of them not wanted, were called a conflict | They are compared only when both name the same thing | `f757df8`, `f75d400` |
| Audit | "Not only X but also Y" could lose X or mark it as not wanted | Python makes one point for each | `f757df8` |
| Audit | One item for "Text and photos" hid that one of them was open | Two items with their own questions | `f757df8` |
| Audit | AI quoted "online orders" and left out "Maybe" | The quote is extended to the words that change its meaning | `f757df8` |
| Audit | "I propose moving the date", "six pages remain" and "remove the blog" could be Confirmed as facts or wishes | Rules for proposals, progress and removal | `55f2597`, `f757df8` |
| Audit | "No online payments" and "pay through Razorpay" were both Confirmed | They disagree, also under different names | `f757df8` |
| Browser test | After one side of a conflict was removed, the other kept the old reason | Disagreements are worked out again on every check | `ebdd807` |

Every fix for AI is a rule or a check in Python too, not only a better instruction, because an AI can
ignore instructions.

## Known limits

**How well it reads**

- It misses points. In our one comparison BriefReady missed 7 of 78 stated points, a plain chatbot 1.
  That was before the main item fix, and we have not repeated it.
- It is sometimes sure when it should not be: 7 of 31 unclear points were called Confirmed (the
  chatbot: 24). The rules know a list of English words, not meaning.
- It is sometimes too careful: 7 of 47 clear points were called Unclear.
- All numbers above were measured with an older version. The comparison has not been repeated since the
  latest fixes. The newest version was tried with real AI on four requests only.
- BriefGuard's AI check and the suggested Done-when Checks come from the same kind of AI, so they can
  make the same mistakes. We tried them on a few made-up projects only.
- BriefGuard can miss gaps and can warn for nothing. Its AI check, when it was still called Mistake Checker, found a missing
  menu page in 7 of 7 tries, but in 1 of 15 tries it warned about a sentence that asks for nothing.
- BriefGuard's rules see only doubts in our word list, disagreements we have a rule for, and up to three
  sentences that no point uses.
- "No online payments" and a named payment service disagree only for the services in our list, such as
  Razorpay, Stripe, PayPal, Paytm and UPI.
- The user who chooses an answer on a question card says what the client told them. The app cannot check it.
- The red underlines come from a word list, so they can miss a vague word or mark a harmless one.
- The client's approval is recorded by the freelancer. The app cannot prove it.
- The clear message is only as good as the points. A wish that AI missed is not in it, but its sentence is listed
  under "Left out". Fake text is found only when it looks like "lorem ipsum" or typed letters. A false
  claim in normal words cannot be recognised.
- The assistant was tried with five questions only, and it kept the vague word "soon" in a rewritten message. Our rule refuses invented numbers, not every invented fact.
- It works for English requests.
- A "yes" to a wish in the client's own words does not show that it adds work, as it does for a checklist
  answer such as "Order form". The freelancer must think of that.

**How we measured**

- We wrote the 20 requests and their expected answers ourselves, with Claude Code. The team has not
  reviewed the answers yet.
- No outside person has tested it yet. The feedback table in [Testing](TESTING.md#user-feedback) is empty.
- We did not test screen readers, real phones, or browsers other than Chromium.

**How it runs**

- Real AI was tried with Cloudflare only. Claude and Groq were tested with fixed answers, and Google
  refused our one call to Gemini.
- All visitors share one free daily AI limit, and one analysis uses one call, with one more for **Check with AI**. When it is used up, the app says so and manual mode works.
- The free server sleeps after 15 minutes, so the first visit can take about a minute.
- A brief stays in one browser, unless you create an invitation code. Then it is also in the server's memory. It is not encrypted and cannot be shared, and Undo goes back one step.
- Emails and phone numbers are hidden from AI. Names and addresses are not.

## Roadmap

In this order, because each step shows whether the next one is worth doing. These are plans, not
promises, and nothing here is built.

| Step | What we would do | Done when | Cost |
|---|---|---|---|
| 1. Check our own numbers | The team reviews the 20 expected answers, then we run the comparison again with the main item fix | The results are in `TESTING.md`, also if they are worse | Free AI calls |
| 2. Ask real people | About 5 freelancers or students use it for a real or realistic request | The feedback table is filled with their words, and the biggest problem is fixed | Time |
| 3. Measure BriefGuard | 20 briefs, half with a known mistake, half without | We can say how often it is right, and how often it warns for nothing | Free AI calls |
| 4. Fix what steps 1 to 3 show | Most likely missed points and vague words that are not in our list | Fewer misses on **new** requests, not on the old 20 | Time |
| 5. Save and open a brief as a file | Move a brief to another computer without an account | A saved file opens with every point and proof, and a damaged file is refused | Time |
| 6. A second language | One language that somebody in the team speaks well | The same kind of tests as for English | Time |

**Not planned** (a demo login without passwords was added later, see [Architecture](ARCHITECTURE.md#the-connected-demo)): real accounts, a database, payments, or prices and schedules suggested by AI. The first three
add private data to protect, and the last one would be a guess shown as a fact.
