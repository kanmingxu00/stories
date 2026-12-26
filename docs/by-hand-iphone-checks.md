# Checks only a real iPhone can do

The automated tests and the Simulator can't show these. Do them before anyone keeps a real family's stories in the app, and again after a big change.

**Before you start**
- Set the phone up as in the README, "On your iPhone". Checks marked *(installed app)* need a build of the app on the phone; Expo Go is not enough.
- You need two accounts, called A and B here, and for some checks a second phone or the Simulator for B.
- Use invented people and your own test pictures. Don't use real family stories.
- Write down for each check: passed, or what happened instead, with the phone's model and iOS version.

If something doesn't do what it should, stop there and report it. Don't work around it.

## Writing

### 1. Dictating a story
1. Open Write and tap in the story.
2. Tap the microphone on the keyboard and speak three sentences without stopping. Say the name of somebody you look after.
3. Tap that person under "Who is it about?", then Save.

**Should happen:** dictation runs on without a break. No word is missing, doubled or moved. The cursor stays at the end. The story is linked to the person without "@".
**Do it again** in "Add your memory" and in Edit.

### 2. The app is closed in the middle
1. Dictate or type two sentences in Write.
2. Within a second of the last word, swipe the app away in the app switcher.
3. Open it again and go to Write.

**Should happen:** the story is there, with the people and date you chose. At most the last word or two is missing. It says that it is kept on this phone.
**Do it again** with a memory and with an edit; they are under "Not finished yet" in Write. Once more, leave the app for some hours, use heavy apps such as the camera, then come back.

### 3. The phone fills up
1. On a phone with almost no free space, write in Write.

**Should happen:** if the phone can't keep a copy, it says "This phone couldn't keep a copy. Save your story before you leave." The words stay on the screen.

### 4. No signal while saving
1. Write a story. Turn on airplane mode. Tap Save.
2. Read what it says. Turn airplane mode off. Tap Save again.
3. Do it once more, but turn airplane mode on just after tapping Save.

**Should happen:** it says it can't reach the server, within about 20 seconds, and the words stay. Afterwards there is exactly **one** story on Home, each time.

### 5. The keyboard
1. In Write, go through Title, the story and Year (under "Add when it happened").
2. Do the same with the largest text size (Settings, Accessibility, Display & Text Size, Larger Text).

**Should happen:** "Done" is above the keyboard in every field and puts it away. The line you are typing is never hidden.
**Look closely at** "Add your memory" and at Write after "Add a person": the keyboard is up at once, with "Done" already there. Seen in the Simulator on 2026-12-26, not on a phone.

## Signing in, and no signal

### 6. The code from Mail
1. Sign out. Enter an email address that arrives on this phone, or read the code on another screen if codes only reach the Mac.
2. Go to Mail for the code and come back.

**Should happen:** the app is still on the code step. The keyboard offers the code if the mail is on this phone. The sixth digit signs in without another tap. A wrong code says so and can be corrected.

### 7. Opening the app without a signal
1. While signed in, close the app and leave it for more than an hour.
2. Turn on airplane mode and open it.
3. Turn airplane mode off and tap "Try again".

**Should happen:** it says it can't load, within a few seconds, and never shows the sign-in screen. After "Try again" you are still signed in.

### 8. Signing out without a signal
1. Start a story and leave it unfinished. Turn on airplane mode. You, Sign out.
2. Turn airplane mode off and sign in as B, then as A again.

**Do it again** with a photo chosen and nothing written, and with only a person chosen.

**Should happen:** it asks first and says what goes: that the unfinished story will be deleted from this phone, that photos that aren't saved will be lost, or that your choice of people won't be kept. You are signed out at once or within a few seconds. B sees nothing of A's. For A the unfinished story is gone.

## Photos

### 9. Place and time are taken out
1. Take a picture with the Camera app, with location allowed for the camera. In Photos, swipe up on it: the place is shown.
2. Add it to a story and save.
3. As B, who can see the story, open the photo and take a copy the only way there is, a screenshot. Then, on the Mac, download the saved file from the local Storage page in Studio and open it in Preview: Tools, Show Inspector.

**Should happen:** the file has no GPS tab, no date taken and no camera model. The picture is the right way up.
**Do it again** with a portrait picture, a Live Photo, a screenshot and an edited picture.

### 10. A picture that is only in iCloud
1. With "Optimise iPhone Storage" on, pick an old picture that isn't on the phone. Do it once with a weak signal, and once in airplane mode.

**Should happen:** it says "Getting your photos…", and "Stop waiting" works. If it can't get the picture it says so, and your words are untouched.

### 11. Access ends at once
1. A shares a story with a photo with B. B opens the photo full screen and goes back.
2. A stops sharing.
3. B pulls down on Home, then opens the app again from the app switcher, and once more after closing it.

**Should happen:** after the first pull B can't open the story or its photo. After a restart nothing of it is left on B's phone.

### 12. Big pictures
1. Add the four largest pictures you have (48 megapixels if the phone makes them), with words on each, and save on mobile data.

**Should happen:** the app doesn't close. It says what it is sending. The story opens with all four in the order you chose.

## Books and copies

### 13. A book with many photos
1. Make 25 stories about one person with 4 photos each. (The server takes 60 photos an hour, so this takes two sittings.)
2. On their page tap "Make a book". Measure the time.
3. Open the PDF, and print a page if you can.

**Should happen:** it finishes and the app doesn't close. All photos are there with their words, none cut in half between pages. If it fails, it says so and offers "Make it without photos". Write down the time, and the size of the file.

### 14. Save a copy
1. You, "Save a copy of your stories", "Make my copy", then "Save to Files".
2. Open the file in Files. Send it to a computer and open it in a browser there.
3. Turn on airplane mode and try to make another.

**Should happen:** it opens and reads well on both, with every story you can read and the people you look after. It says what isn't in it. Nobody's email is in it. Without a signal it says that it couldn't be made, and no half file is left.

## Invitations

### 15. A link and a code from Messages *(installed app for the link)*
1. A opens a story, "Send a link…", and sends it in Messages to B's phone, where B has no account yet.
2. B taps the link. Then B uses the code instead: "Someone sent me a code" on the first screen.
3. B signs up.

**Should happen:** either way B ends in the story after signing up, and nothing about the story is said before. The link or code doesn't work a second time for someone else.

### 16. The share sheet
1. On Home, on the question of the week, tap "Ask this question", choose who you ask, and send it in Messages.
2. Do it again and close the sheet without sending.

**Should happen:** the message is plain words with no link. After closing, the question is still there and nothing claims it was sent.

## Seeing and hearing

### 17. VoiceOver
1. Turn on VoiceOver (Settings, Accessibility). Sign in, write a story about someone with a photo and words on it, save it, open "who can see this", add a memory, go through Waiting for you, and hand a page over as far as the last question.
2. In a story's History, use the rotor to go by headings.

**Should happen:** everything can be done without looking. Each button says what it does and to whom. A photo is read as "Photo:" and its words. After a sheet closes, VoiceOver goes on from a sensible place. What changes on the screen by itself, such as an error, is read out.

### 18. The largest text
1. Set the largest accessibility text size, then go through Home, Search, Write, You, a person's page, their settings, a story, its share screen and its History. Once light, once dark.

**Should happen:** nothing is cut off, no words lie on top of others, and every button can be reached. The cursor and the text sit in the middle of one-line fields.

### 19. Someone who is new to it
1. Give the phone to a person over 65 who hasn't seen the app. Ask them to write down a memory of a friend. Say nothing.

**Should happen:** they save one story. Write down where they stopped, and what they said.

## Leaving

### 20. Closing an account
1. As B, start a story in Write, with a photo. Then You, "Close my account". Read it. Save a copy from there. Close it.
2. Close and open the app, then choose "Keep my account".

**Should happen:** it says what stays, what goes, and how long you have. The last question says that photos that aren't saved are lost right away. After keeping it, your stories, your pages and the words of the unfinished story are back; opened again, the story says to add its photos again. Offers and requests that were waiting, and invite links nobody had used, have ended and must be made again.
