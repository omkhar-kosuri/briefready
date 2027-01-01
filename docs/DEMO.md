# Demo script

About 3 minutes. **Say** is what you say, **Do** is what you click. Use your own words if you like.

## 15 minutes before

1. Open https://briefready-civ4.onrender.com/brief and wait until the page shows. The first visit can take
   a minute, so keep the tab open and reload it just before you start.
2. **Prepare the second window.** It is your backup, and it shows the Mistake Checker. Open the same link in a *different browser*, for example Chrome if
   you present in Brave. Press **Bakery website**, then **Find points with AI**, and stop at
   **2 Review**. Two tabs of one browser share the same saved brief, so they are not a backup.
3. Check that both windows show "Bakery website" as Confirmed. If not, press **Find points with AI**
   again in step **1 Paste**.
4. **Prepare the warning in the second window.** Press **Remove** next to the menu page, then **Check for
   mistakes** below the points. If there is no warning about the menu page, press **Undo the last
   change** and do this step again. AI answers differ, so check this before every
   demo, and wait a minute if the app says that you were too fast. Do not reload this window afterwards.
5. In the main window, press **Delete my data**, so you start clean.
6. Make the text bigger with Ctrl and +. Close tabs and notifications that others should not see.

Each press uses a little of the free daily AI limit, so practise a few times, not fifty.

## The demo

### 1. The problem (20 seconds)

**Say:** "A client writes: I need a simple, modern bakery website in one month. How many pages? Who
writes the text? If a freelancer guesses, they may do the work twice. BriefReady shows what the client
really said, what is unclear, and what is missing."

### 2. Find the points (20 seconds)

**Do:** Press **Bakery website**, then **Find points with AI**.

**Say, while it loads:** "AI suggests points, but we do not trust it. Our own Python rules check every
point. They can only make a label more careful, never more certain."

### 3. The proof (25 seconds)

**Do:** Click the quote under **Menu page**. The words light up in the request. Then point at
**Online orders**. AI sometimes names this point "Main features".

**Say:** "Every Confirmed point shows the client's own words. Here the client wrote 'maybe', so this
is Unclear. Nobody said who approves the work, so that is Missing."

*The numbers can change a little each time, because AI answers differ. Read them from the screen.*

### 4. The Mistake Checker (30 seconds)

**Do:** Switch to the second window, where the warning is ready.

**Say:** "What if a point is missing? I prepared this window: I removed the menu page on purpose and
asked AI for a second look. It found the gap and shows the client's words."

**Do:** Press **Fix**. The words are filled in under **Add a point**.

**Say:** "It only warns, and I make the change. It does not find every gap, so a person still checks."

**Do:** Switch back to the main window.

### 5. Ask the client (45 seconds)

**Do:** Go to **3 Ask** and press **Make the next questions**.

**Say:** "At most five short questions. The client can answer with a short code in any chat app."

**Do:** Find the numbers of these two questions **on the screen**. They can change each time.

| Question | Answer |
|---|---|
| How many pages do you need? | B |
| Who will provide the text and photos? | B |

If they are questions 2 and 3, type `S1: 2B 3B`. Press **Preview the changes**.

**Say:** "The number of pages becomes Confirmed, because the client chose it. Writing the text is extra
work, so it stays open until the client says yes. Nothing changes before I approve."

**Do:** Press **Apply**.

### 6. The brief (15 seconds)

**Do:** Go to **4 Brief**. Point at **Number of pages** and its proof, then press **Copy brief**.

**Say:** "This is the brief. Confirmed lines have their proof, and open points are listed honestly."

### 7. The result (20 seconds)

**Say:** "We tested 20 requests against a plain chatbot with the same AI model. Of 31 unclear points,
the chatbot called 24 confirmed, BriefReady 7. But it missed 7 points, the chatbot 1, so a person
always checks. AI proposes, rules verify, people approve."

**If you have only 2 minutes:** leave out parts 4 and 6, and shorten part 1.

## If something goes wrong

| What you see | What to do |
|---|---|
| AI takes longer than 20 seconds | Switch to the second window. Show the warning first (part 4), press **Undo the last change**, then go on with part 3 |
| "AI is busy, or its free limit for today is used up" | The same |
| You could not get the warning before the demo | Leave out part 4 |
| AI missed a point | Say "this is why people check", and add it under **Add a point** |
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

Then continue with part 3, and click the quote "No online payment" instead. Leave out part 4,
because the Mistake Checker needs AI. Parts 5 and 6 are the same.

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
but not names. Our server does not store requests. The brief is saved only in the browser.

**What does not work yet?** The AI can miss points, and some vague words are not in our list. Our
rules are written for English.

**Did you use AI to build it?** Yes. See [Disclosures](DISCLOSURES.md).

Add your own answer about what each of you did. See [Contributions](CONTRIBUTIONS.md).

## Rehearsed

2027-01-01, by an automated browser on the live site with AI on: parts 2 to 6 of this version, in
pieces, and the second window with the Mistake Checker, **Fix** and **Undo**. The steps without AI and
the copy on our computer were rehearsed with the version before this one, and have not changed apart
from leaving out part 4. The times add up to just under 3 minutes, but nobody has timed it aloud yet.
