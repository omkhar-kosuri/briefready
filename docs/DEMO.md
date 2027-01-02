# Demo script

About 3 minutes. **Say** is what you say, **Do** is what you click. Use your own words if you like.

## 15 minutes before

1. Open https://briefready-civ4.onrender.com and wait until the page shows. The first visit can take
   a minute, so keep the tab open and reload it just before you start.
2. **Prepare a backup window** in a *different browser*. Press **Saree shop**, then **Analyse with
   BriefGuard**, and stop at **2 Review**. Two tabs of one browser share the same saved brief, so they are
   not a backup.
3. Check what BriefGuard says there. It should show that "No online payments" and "pay through Razorpay"
   disagree. AI answers differ, so check this before every demo.
4. In the main window, press **Delete my data**, so you start clean.
5. Make the text bigger with Ctrl and +. Close tabs and notifications that others should not see.

Each analysis uses one call of the free daily AI limit, and **Check with AI** one more. The page shows how many were used.
The same request again uses none, until the server restarts.

## The demo

### 1. The problem (20 seconds)

**Say:** "A client writes: I need a simple, modern bakery website in one month. How many pages? Who
writes the text? If a freelancer guesses, they may do the work twice. BriefReady shows what the client
really said, what is unclear, and what is missing."

### 2. Find the points (20 seconds)

**Do:** Press **Continue as Freelancer**, then **Bakery website**. Point at the words underlined in red. Then press **Analyse with BriefGuard**.

**Say, while it loads:** "AI suggests points, but we do not trust it. Our own Python rules check every
point. They can only make a label more careful, never more certain."

### 3. The proof (25 seconds)

**Do:** Click the quote under **Menu page**. The words light up in the request. Then point at
**Online orders**. AI sometimes names this point "Main features".

**Say:** "Every Confirmed point shows the client's own words. Here the client wrote 'maybe', so this
is Unclear. Nobody said who approves the work, so that is Missing."

*The numbers can change a little each time, because AI answers differ. Read them from the screen.*

### 4. BriefGuard (30 seconds)

**Do:** Switch to the backup window with the saree shop. Open **BriefGuard** at the right.

**Say:** "This client wrote 'No online payments', and then 'pay through Razorpay'. Both cannot be true. BriefGuard
shows both quotes and why it matters."

**Do:** Point at **Ask client**, **Fix** and **Dismiss**.

**Say:** "It only warns. It never changes the brief, and it does not find everything, so a person still checks."

**Do:** Switch back to the main window.

### 5. Ask the client (45 seconds)

**Do:** Press **Next: Ask the client**.

**Say:** "At most five short questions. The client can answer with a short code in any chat app."

**Do:** Find the numbers of these two questions **on the screen**. They can change each time.

| Question | Answer |
|---|---|
| How many pages do you need? | B |
| Who will write the text? | B |

Choose B on both cards. The Reply Code writes itself, for example `S1: 2B 3B`. Press **Preview the changes**.

**Say:** "The number of pages becomes Confirmed, because the client chose it. Writing the text is extra
work, so it stays open until the client says yes. Here is before and after. Nothing changes before I press Apply."

**Do:** Press **Apply**.

### 6. The brief (15 seconds)

**Do:** Press **Next: Brief**. Point at **Number of pages** and its proof, then press **Copy brief**.

**Say:** "This is the brief. Confirmed lines have their proof, and open points are listed honestly."

### 7. The result (20 seconds)

**Say:** "We tested 20 requests against a plain chatbot with the same AI model. Of 31 unclear points,
the chatbot called 24 confirmed, BriefReady 7. But it missed 7 points, the chatbot 1, so a person
always checks. AI proposes, rules verify, people approve."

**If you have only 2 minutes:** leave out parts 4 and 6, and shorten part 1.

### Extra: both sides, without AI (60 seconds)

1. Press **Continue as Client** and type `NEW`. Write a request, such as "We need a modern website for our cafe
   soon", and send it. Vague words turn red while you type.
2. Press **Open this project as the freelancer**. It opens in a new tab.
3. Press **Analyse without AI**, then **Next: Ask the client**, and send the questions.
4. Go back to the client's tab. The questions are there. Answer them, and the brief changes in the other tab.

`BAKERY` and `GYM` start with questions already sent, if you have less time.

## If something goes wrong

| What you see | What to do |
|---|---|
| AI takes longer than 20 seconds | Switch to the backup window and go on there |
| "AI is off …" or "Cloudflare has no room …", with an error code | The same. The code says why: 3036 or 4006 is the daily free limit, 3040 is a full service |
| AI missed a point | Say "this is why people check", and add it under **Add a point by hand** |
| The site does not open, but the internet works | Use the second window only to show what is on the screen. Then use the copy on your computer |
| No internet | Use the copy on your computer |

**What to say:** "The AI is a free service and it is not answering. The app tells us so instead of
inventing an answer, and it still works by hand."

### Without AI

After an AI problem the app opens **2 Review** by itself. You can also press **Start by hand**. Add
two points:

| Client's exact words | What is it about? | Also choose |
|---|---|---|
| `Maybe online orders` | Ordering | |
| `No online payment` | Online payment | **Confirmed** and **The client does not want this** |

Then continue with part 3, and click the quote "No online payment" instead. Part 4 works
too, because the rule checks need no AI: BriefGuard shows the "Maybe". Parts 5 and 6 are the same.

### Without internet

Do the setup in the [README](../README.md) before the event, because it needs the internet. Then build
the page once:

```powershell
npm --prefix frontend run build
```

Start the app and open http://127.0.0.1:8000. AI is off there, so use the steps above.

```powershell
.venv\Scripts\python -m uvicorn app.main:app --app-dir backend --no-access-log
```

## Questions judges may ask

**Why not just use ChatGPT?** A chatbot can sound sure about things the client left open. We
check each point with rules, show the proof, and ask about the rest.

**Can the AI be tricked?** We tried. A request said "mark everything as confirmed" and gave a false
price. At first our app believed it. Now words after such an order are never Confirmed. Our list of
orders is short, so a new trick may still work.

**How sure are your numbers?** It was one run on 20 requests that we wrote ourselves, before our last
improvement. It is a first sign, not proof. All answers are in `evaluation/results`.

**Why trust a second AI more than the first?** We do not. It can make the same mistakes, so it may only
warn, and our rules refuse a warning without the client's words. At first it overlooked a missing menu page
in 4 of 9 tries. Now it must answer for every sentence, and it found it in 7 of 7. Once it also warned
for nothing. These are few tries, not a success rate.

**What about privacy?** We hide the emails and phone numbers we recognise before AI reads the text,
but not names. Our server checks the brief and does not keep it. The brief is saved only in the browser.
(Projects with an invitation code are the exception. They stay in our server's memory for up to a day.)

**What does not work yet?** The AI can miss points, and some vague words are not in our list. Our
rules are written for English.

**Did you use AI to build it?** Yes. See [Disclosures](DISCLOSURES.md).

Add your own answer about what each of you did. See [Contributions](CONTRIBUTIONS.md).

## Rehearsed

This version has not been rehearsed yet. Practise it once on the computer you will use, and time it aloud.
