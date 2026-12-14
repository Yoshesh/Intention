# Intention

A dating app for iPhone and Android, for people here for real connections.

- **One match a day.** No swiping and no endless feed. Matches are made for you from your interests, lifestyle and preferences.
- **Unmatch works right away**, and then you get no more matches until tomorrow.
- **A match stays until one of you unmatches**, so a conversation can keep going for days.
- **Matching works both ways.** You only meet someone who fits what you want *and* who wants someone like you.

![Screens](docs/screens.png)

## Screens

| Route | What it does |
|---|---|
| `sign-in` | Create an account or sign in: email or phone number with a password, Google, or Apple |
| `onboarding/about` | Name, birthday (18+), gender, who you want to meet, and the "I'm here for real connections" pledge |
| `onboarding/photos` | Consent to the photo and selfie checks first, then 1–4 photos; each is checked to be a real photo (not a drawing, AI image or someone else) of one adult, face visible, appropriate |
| `onboarding/verify` | Live selfie in an in-app front-camera view (no picking a file) while doing a random gesture; checked against the photos. Changing photos clears it |
| `onboarding/location` | Your real location from the phone's GPS (no picking a city), plus maximum distance. Refreshed each time the app opens, rounded to ~1 km |
| `onboarding/age` | The age range you want |
| `onboarding/interests` | 3–10 interests in 7 groups |
| `onboarding/lifestyle` | Kids, faith, drinking, smoking, exercise, diet, daily rhythm, and deal-breakers |
| `onboarding/personality` | A 20-question Big Five (OCEAN) test, the Mini-IPIP (`src/lib/personality.ts`). Used only for matching: neither the member nor their match sees scores |
| `onboarding/looks` | Your height and build, shown to your match (never a filter) |
| **Matches** tab | Today's match (with a verified badge), **Not for me**, report or block (shield icon), and everyone you've matched with before. With few members nearby it says the app is still growing there |
| **Tips** tab | Coaching to make your profile more authentic: what's working, and specific fixes that open the right edit screen |
| **Profile** tab | Edit any of the above, verify, sign out, delete your account, Terms and Privacy Policy |
| **Chat** tab | The conversation, with starter questions, a gentle nudge when it goes quiet, and report or block |
| `legal/terms`, `legal/privacy` | Terms of Use and Privacy Policy (`src/content/legal.ts`) |

## Location

Location only ever comes from the phone's GPS, so members are really where they say they are (`src/lib/locationTracker.ts`):

- Sign-up asks for location permission; there is no city list to pick from. If permission is off, the app explains how to turn it on.
- Every time the app comes to the foreground (at most every 30 minutes) it quietly re-reads the position without prompting, and moves the profile if the member has moved 5 km or more. Today's match stays; the new place applies from the next match.
- Foreground only: nothing tracks the member in the background. Positions are rounded to about 1 km, and other members only ever see the city and a rough distance.
- Demo only: sample members are placed around the member's real location if it's far from the 12 demo cities. The web preview can't read location inside the Claude viewer, so it offers a sample location there; the phone app never does.

## How matching works

The engine is in `src/lib/matching.ts`.

1. **Only three filters, checked both ways.** Each person must be the gender the other wants to meet, inside their age range, and within the distance they'd travel. Both must have taken the real-connections pledge. That's all members choose. Interests, lifestyle, faith, kids, height and build are never filters.

   **When nobody fits**, distance loosens step by step, and the age range stretches by **at most 3 years** either side (never under 18), only after everyone inside it has been tried at that distance. The other person's age range stretches by at most 5. A match card outside your ages says so.
2. **The AI picks who you'll get along with** (`src/lib/aiMatch.ts`, `server/src/pickMatch.ts`). The app shortlists up to 6 people who pass the filters (ranked by its own compatibility score), and Claude reads both profiles in words (bio, interests, lifestyle: no photos or looks) and picks the one you're most likely to get along with, plus one sentence on why, shown on the match card. With a server, the server does this for both people at once (`server/src/matchmaker.ts`); in the preview, the page asks Claude. If the AI isn't available or names someone not on the shortlist, the top of the shortlist is used.

   The app's own compatibility score (0–100), used for the shortlist and as the fallback:
   - shared interests: 40%
   - lifestyle alignment: 35%
   - fit inside each other's age range: 15%
   - closeness: 10%

**Personality.** When both people took the OCEAN test, it counts for 12% of the compatibility score (taken from interests and lifestyle): being alike in openness and extraversion, and both being warm, reliable and emotionally steady. The AI matchmaker reads the scores too. The server works the scores out from the answers itself, and never shows the scores or answers to anyone.

There is no looks score or hidden rating: nobody is ranked by appearance.

The one-a-day rules are in `src/lib/dailyMatch.ts`. Both files are covered by tests in `__tests__/`.

## Run it

```bash
npm install
npx expo start        # the on-device demo, with sample members
npm test              # unit tests
npx tsc --noEmit      # typecheck
```

Without `EXPO_PUBLIC_API_URL` the app is a demo that runs entirely on the device with generated sample members (`src/data/demoPool.ts`). With it, everything real happens on the server below.

Sign in with Google, Sign in with Apple and push notifications use native code, so they need a development build rather than Expo Go: `npx eas-cli@latest build --profile development`. Google setup is in `docs/google-sign-in.md`.

## Server

`server/` is the backend: a Node service with a SQLite database (Node's built-in `node:sqlite`). It shares the matching code with the app (`src/lib/`), and the Anthropic API key never ships inside the app.

```bash
cd server && npm install && npm run build
ant auth login        # or set ANTHROPIC_API_KEY
npm start             # http://localhost:8787
npm test              # end-to-end tests through the real routes, AI stubbed
```

Then start the app with `EXPO_PUBLIC_API_URL=http://<your computer's IP>:8787 npx expo start`. Settings and every route are listed at the top of `server/src/index.ts`.

What the server is in charge of:

- **Accounts:** email or phone with a password (scrypt-hashed), Google (ID or access token checked with Google), Apple (identity token checked against Apple's keys). Sessions are random tokens, stored hashed, kept in the phone's Keychain/Keystore. Deleting an account deletes everything in it straight away.
- **Profiles:** checked on save (18+, pledge, photo count and size, interests, allowed answers). A photo is only accepted if the server's own check passed it, and "verified" is only set by the server's selfie check against those exact photos, so neither can be faked by editing the app. Other members see a profile without the exact birthday, exact location or preferences.
- **Face-check consent:** the photo and selfie checks use facial analysis, so they only run after `POST /me/face-consent`, which the app sends when the member agrees on the photos step. The time is recorded. The selfie isn't stored, and no faceprint is kept.
- **Matching runs on the server, even with the app closed:** symmetric (when you're matched with someone, they're matched with you), in each member's own time zone. Every minute a background job (`server/src/jobs.ts`) matches anyone free: new members, people whose match moved on, and people whose "until tomorrow" wait ended at midnight. Each new match gets a "Someone new to meet" notification, sent only between 8am and 10pm local time, so overnight matches are announced at 8am.
- **Chat:** messages are stored on the server; the app fetches new ones every few seconds while the chat is open, and sends a push for each new message.
- **Safety:** report (fake, inappropriate, harassment, under 18, scam, other) or block. Either one ends the match at once without costing the day, and the two are never matched again. Reports are kept for review.
- **No gaming "Not for me":** saying "Not for me" costs you a day, but being let go doesn't, so someone could push their match into ending it to meet someone new sooner. When a match ends and the person let go had written something, they're held back for a moment while an AI reads the conversation (`server/src/endings.ts`, `judgeEnding.ts`). If it clearly shows they pushed for the ending, it counts as their own "Not for me" and the app tells them so. Anything less certain, or no answer within 10 minutes, and they get someone new as usual. Every verdict is stored in `ending_reviews` for moderators.
- **Push notifications** through Expo's push service: today's match, new messages, and a nudge when a match has been quiet for a day.

### The AI checks

| Endpoint | What it does |
|---|---|
| `POST /photos/analyze` | A real, personal photo of one person (not clearly a minor), face visible, appropriate, not already around the web, and the same person as the member's other photos |
| `POST /verify/selfie` | Live selfie + gesture + matches the profile photos → `verified`, `failed` (with what to fix) or `unavailable` |
| `POST /profile/tips` | Reads the bio, interests, lifestyle and photos and returns kind, specific tips for a more authentic profile |

- The model defaults to `claude-opus-5-5`. Set `INTENTION_MODEL` to use another.
- If the model declines, the API retries on a fallback model in the same call. If that also declines: verification answers `unavailable` (the member can carry on and verify later from their profile), and tips fall back to the on-device ones.
- **Reverse image search:** set `GOOGLE_VISION_API_KEY` (a Google Cloud key with the Cloud Vision API enabled) and every new photo is also looked up on the web. A photo found on 3 or more web pages (a celebrity, a model, a stock or press photo) is turned away. This sends members' photos to Google, which the privacy policy mentions.
- **Same person:** each new photo is compared with up to 3 photos already on the profile, and turned away if it's clearly someone else. The live selfie check compares the selfie with every photo.

**Inside Claude (the preview link)** there is no server, so the page asks Claude directly, on the viewer's own Claude account after they allow it (`src/lib/claudeInPage.ts`, prompts in `src/lib/aiPrompts.ts`). The viewer doesn't let pages use the camera or location, so in the preview the selfie step can be skipped (unverified) and a sample location used. Google and Apple sign-in show stand-in sheets there.

## Before launch

- **Host the server** somewhere that keeps the SQLite file on a persistent disk (or move it to Postgres as you grow), behind HTTPS, and set `EXPO_PUBLIC_API_URL` in the EAS build.
- **Sign-in setup:** Google client IDs (`docs/google-sign-in.md`), the Sign in with Apple capability on the App ID, and an EAS project ID for push notifications.
- **Legal review:** `src/content/legal.ts` is a plain-language draft that matches what the app does. Have a lawyer check it for where you launch (biometric laws such as Illinois' BIPA, GDPR, PIPEDA and Quebec's Law 25), and fill in the company name and contact address.
- **Verification:** the selfie check uses Claude to compare images. Consider a dedicated liveness and face-match provider, built and audited against spoofing (masks, replayed video).
- **Moderation:** reports are stored, but there is no admin screen yet to review them and suspend accounts.
- **Phone numbers** are taken on trust: add an SMS code before relying on them.
