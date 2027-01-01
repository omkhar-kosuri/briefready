# User test

About 10 minutes for each tester. One of you leads, and one writes notes. We want to learn where
BriefReady confuses people, so a tester who gets stuck helps us more than one who is polite.

**Who to ask:** about 5 people outside the team, if possible some who do work for clients, such as
freelancers or design students. Each person tests alone and has not seen BriefReady before.

## Before you start

1. Open https://briefready-civ4.onrender.com a few minutes early. Press **Delete my data** if an old
   brief is there.
2. Let at least one or two people use their own phone. We have never tested real phones.
3. Send the client message below to the tester, so that they can copy it.

**Say:** "We are testing the website, not you. Please think aloud. I cannot help you during the task,
but you can stop at any time. We write down what you do and say, without your name. Our project is
public, so your words may be shown there. Is that okay?"

Only go on after a yes. Do not record sound, video or the screen.

## The task

Give the tester this text and nothing else. Do not show them around.

> You are a freelancer who makes websites. A new client sent you the message below. Use this website
> to find out what is clear and what you still need to ask. Then send the client your questions.
> You can send them to me, I am the client.

The client message:

```text
Hi! We are opening a small yoga studio and need a website. People must be able to see our class times and prices. Maybe they can also book online. It should look calm and modern. We do not need a shop. Can you start soon?
```

Everybody gets the same message, so that you can compare. Testers must not paste a real client's
message, because the text goes to an AI service.

**When the questions arrive,** answer as the client. Answer only the questions about the **number of
pages** and the **deadline**, both with B. If they are questions 2 and 5, send `S1: 2B 5B`. The numbers
can change, so read them. If one of the two is not there, answer only the other. Do not answer what
visitors must be able to do first, because question 2 below needs online booking to be still open.
Then say: "Here is my answer. What do you do with it?"

**Stop** when the brief is updated, when the tester wants to stop, or after 8 minutes. If they are stuck
for more than a minute, ask "What would you look for now?" If that does not help, give one hint and
write it down.

## Questions after the task

Ask them in this order and write down the exact words. Do not explain or defend anything until the end.

1. In your own words, what does this website do?
2. Look at online booking. Could you start building it now? Why, or why not?
3. Was there a moment when you were not sure what to do? Where?
4. Was anything on the page wrong, or did you not trust it?
5. How do you handle unclear client messages today? Would you use this instead? Why, or why not?
6. If we could change only one thing, what should it be?

Question 2 shows whether the labels work. A good answer is "no, I must ask first", because the client
wrote "maybe". Do not tell the tester before they answer.

## Note sheet

Copy this for each tester. Use T1, T2 and so on, never names, contacts or workplaces.

```text
Tester: T_    Date: ____-__-__    Phone or computer: ______
Works with clients: yes / no

1. Found the points                 alone / with a hint / no
2. Sent the questions to the client alone / with a hint / no
3. Entered the reply and applied it alone / with a hint / no
4. Knew that booking is not decided yes / no
Minutes for the task: ___
AI worked: yes / no (if no: what did the page say?)

Stuck at:
Hints we gave:
Exact words, questions 1 to 6:
1.
2.
3.
4.
5.
6.
```

## Afterwards

1. Write one row for each tester in the [feedback table](TESTING.md#user-feedback), on the same day. Under
   "Task" write "Yoga studio". Under "Sent the questions easily?" write alone, with a hint, or no.
2. Use the tester's own words, also when they are negative. Leave a row empty rather than guess.
3. Look for a problem that two or more people had. Fix the biggest one, test it, and write it under "What
   we changed". If you changed nothing, write "nothing yet".
4. Report numbers as they are, for example "3 of 5 sent the questions alone". Five people can show
   problems. They cannot prove that everybody likes it.

**If AI does not answer,** let the tester go on by hand and write it down. This is a real result too. All
visitors share the free daily limit, so do not plan many other AI tests on the same day.
