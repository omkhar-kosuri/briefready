# Demo script

About 3 minutes. **Say** is what you say, **Do** is what you click. Use your own words if you like.

## 15 minutes before

1. Open https://briefready-civ4.onrender.com and wait until the page shows. The first visit can take
   a minute, so keep the tab open and reload it just before you start.
2. **Prepare the backup window.** Open the same link in a *different browser*, for example Chrome if
   you present in Brave. Press **Bakery website**, then **Find points with AI**, and stop at
   **2 Review**. Two tabs of one browser share the same saved brief, so they are not a backup.
3. Check that both windows show "Bakery website" as Confirmed. If not, press **Find points with AI**
   again in step **1 Paste**.
4. In the main window, press **Delete my data**, so you start clean.
5. Make the text bigger with Ctrl and +. Close tabs and notifications that others should not see.

Each press uses a little of the free daily AI limit, so practise a few times, not fifty.

## The demo

### 1. The problem (25 seconds)

**Say:** "A client writes: I need a simple, modern bakery website in one month. How many pages? Who
writes the text? One month from when? A freelancer who guesses may do the work twice. BriefReady
shows what the client really said, what is unclear, and what is missing."

### 2. Find the points (30 seconds)

**Do:** Press **Bakery website**, then **Find points with AI**.

**Say, while it loads:** "AI reads the request and suggests points. But we do not trust it. Our own
Python rules check every point, and they can only make a label more careful, never more certain."

### 3. The proof (35 seconds)

**Do:** Click the quote under **Menu page**. The words light up in the request. Then point at
**Online orders**.

**Say:** "Every Confirmed point shows the client's own words. Here the client wrote 'maybe', so this
is Unclear, not a fact. And nobody mentioned who approves the work, so that is Missing. The brief
says it is not ready to quote."

*The numbers can change a little each time, because AI answers differ. Read them from the screen.*

### 4. Ask the client (50 seconds)

**Do:** Go to **3 Ask** and press **Make the next questions**.

**Say:** "At most five short questions. The client can answer with a short code in any chat app."

**Do:** Find the numbers of these two questions **on the screen**. They can change each time.

| Question | Answer |
|---|---|
| How many pages do you need? | B |
| Who will provide the text and photos? | B |

If they are questions 2 and 3, type `S1: 2B 3B`. Press **Preview the changes**.

**Say:** "The number of pages becomes Confirmed, because the client chose it. But the client also
wants us to write the text. That is extra work, so it stays open until the client says yes to it.
Nothing changes before I approve."

**Do:** Press **Apply**.

### 5. The brief (20 seconds)

**Do:** Go to **4 Brief**. Point at **Number of pages** and its proof, then press **Copy brief**.

**Say:** "This is the brief. Each confirmed line has its proof, and the open points are listed
honestly. I can edit any line, but editing never makes it Confirmed."

### 6. The result (20 seconds)

**Say:** "We tested 20 requests against a plain chatbot with the same AI model. Of 31 unclear points,
the chatbot called 24 confirmed. BriefReady called 7. It also missed more points than the chatbot,
7 against 1, so a person always checks. AI proposes, rules verify, people approve."

**If you have only 2 minutes:** leave out part 5 and shorten part 1.

## If something goes wrong

| What you see | What to do |
|---|---|
| AI takes longer than 20 seconds | Switch to the backup window and continue from part 3 |
| "AI is busy, or its free limit for today is used up" | The same |
| AI missed a point | Say "this is why people check", and add it under **Add a point** |
| The site does not open, but the internet works | Use the backup window only to show what is on the screen. Then use the copy on your computer |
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

Then continue with part 3, and click the quote "No online payment" instead. Parts 4 and 5 are the same.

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

**What about privacy?** We hide the emails and phone numbers we recognise before AI reads the text,
but not names. Our server does not store requests. The brief is saved only in the browser.

**What does not work yet?** The AI can miss points, and some vague words are not in our list. Our
rules are written for English.

**Did you use AI to build it?** Yes. See [Disclosures](DISCLOSURES.md).

Add your own answer about what each of you did. See [Contributions](CONTRIBUTIONS.md).

## Rehearsed

2027-01-01, by an automated browser: the whole demo with AI on the live site, the same with AI
switched off in the middle, and the copy on our computer without AI. Nobody has timed it aloud yet.
