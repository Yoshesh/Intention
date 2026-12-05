# Intention

A dating app for iPhone and Android, built only for serious relationships.

- **One match a day.** No swiping and no endless feed. Matches are made for you from your interests, lifestyle, looks and preferences.
- **Unmatch works right away**, and then you get no more matches until tomorrow.
- **A match stays until one of you unmatches**, so a conversation can keep going for days.
- **Matching works both ways.** You only meet someone who fits what you want *and* who wants someone like you.

![Screens](docs/screens.png)

## Screens

| Route | What it does |
|---|---|
| `sign-in` | Create an account or sign in |
| `onboarding/about` | Name, birthday (18+), gender, who you want to meet, and the serious-relationship pledge |
| `onboarding/photos` | 1–4 photos; each is checked to be a real photo (not a drawing, AI image or someone else) of one adult, face visible, appropriate |
| `onboarding/verify` | Live selfie in an in-app front-camera view (no picking a file) while doing a random gesture; checked against the photos. Changing photos clears it |
| `onboarding/location` | Your real location from the phone's GPS (no picking a city), plus maximum distance. Refreshed each time the app opens, rounded to ~1 km |
| `onboarding/age` | The age range you want |
| `onboarding/interests` | 3–10 interests in 7 groups |
| `onboarding/lifestyle` | Kids, faith, drinking, smoking, exercise, diet, daily rhythm, and deal-breakers |
| `onboarding/looks` | Your height and build, plus the height range and builds you're drawn to |
| **Matches** tab | Today's match (with a verified badge), **Say hi**, **Not for me**, and everyone you've matched with before |
| **Tips** tab | Coaching to make your profile more authentic: what's working, and specific fixes that open the right edit screen |
| **Profile** tab | Edit any of the above, verify, or start over; changes apply from your next match |
| `chat` | The conversation, with starter questions based on your shared interests |

## Location

Location only ever comes from the phone's GPS, so members are really where they say they are (`src/lib/locationTracker.ts`):

- Sign-up asks for location permission; there is no city list to pick from. If permission is off, the app explains how to turn it on.
- Every time the app comes to the foreground (at most every 30 minutes) it quietly re-reads the position without prompting, and moves the profile if the member has moved 5 km or more. Today's match stays; the new place applies from the next match.
- Foreground only: nothing tracks the member in the background. Positions are rounded to about 1 km, and other members only ever see the city and a rough distance.
- Demo only: sample members are placed around the member's real location if it's far from the 12 demo cities. The web preview can't read location inside the Claude viewer, so it offers a sample location there; the phone app never does.

## How matching works

The engine is in `src/lib/matching.ts`.

1. **Only three filters, checked both ways.** Each person must be the gender the other wants to meet, inside their age range, and within the distance they'd travel. Both must have taken the serious-relationship pledge. That's all members choose. Interests, lifestyle, faith, kids, height and build are never filters.

   **When nobody fits**, distance loosens step by step, and the age range stretches by **at most 3 years** either side (never under 18), only after everyone inside it has been tried at that distance. The other person's age range stretches by at most 5. A match card outside your ages says so.
2. **The AI picks who you'll get along with** (`src/lib/aiMatch.ts`, `server/src/pickMatch.ts`). The app shortlists up to 6 people who pass the filters (ranked by its own compatibility score and the hidden rating below), and Claude reads both profiles in words (bio, interests, lifestyle: no photos, looks or ratings) and picks the one you're most likely to get along with, plus one sentence on why, shown on the match card. In the phone app this is `POST /match/pick` on the server; in the preview, the page asks Claude. If the AI isn't available or names someone not on the shortlist, the top of the shortlist is used.

   The app's own compatibility score (0–100), used for the shortlist and as the fallback:
   - shared interests: 40%
   - lifestyle alignment: 35%
   - fit inside each other's age range: 15%
   - closeness: 10%

3. **Hidden looks rating** (`src/lib/rating.ts`): every member has a chess-style Elo rating that is never shown in the app. Matching prefers people with a similar rating: first within a close window, then a wider one, then anyone, so there is always a match.
   - **Starting rating:** when photo analysis is on, Claude scores each photo 1–10 (`server/`), and that sets the starting rating (1 → 1100, 5.5 → 1500, 10 → 1900). Without analysis it starts at 1500.
   - **Updates:** each match is a "game". The person who unmatches wins; a real conversation (20+ messages) is a draw. New members' ratings move faster (K=40 for the first 10 games, then 20), so behaviour soon outweighs the photo score.
   - **What the score may use:** the photo prompt bases it only on grooming, expression, styling and photo quality. It is told that race, ethnicity, skin tone, religion, disability and body size must never affect it.

The one-a-day rules are in `src/lib/dailyMatch.ts`. Both files are covered by tests in `__tests__/`.

## Run it

```bash
npm install
npx expo start        # scan the QR code with Expo Go on iPhone or Android
npm test              # unit tests
npm run typecheck
```

To build for the App Store and Google Play: `npx eas-cli@latest build --platform all`.

## AI server

`server/` is a small Node service for the AI features, so the Anthropic API key never ships inside the app:

| Endpoint | What it does |
|---|---|
| `POST /photos/analyze` | A real, personal photo of one person (not clearly a minor), face visible, appropriate, not already around the web, and the same person as the member's other photos; returns a hidden looks score |
| `POST /verify/selfie` | Live selfie + gesture + matches the profile photos → `verified`, `failed` (with what to fix) or `unavailable` |
| `POST /profile/tips` | Reads the bio, interests, lifestyle and photos and returns kind, specific tips for a more authentic profile |

```bash
cd server && npm install && npm run build
ant auth login        # or set ANTHROPIC_API_KEY
npm start             # http://localhost:8787
```

Then start the app with `EXPO_PUBLIC_API_URL=http://<your computer's IP>:8787 npx expo start`.

**Inside Claude (the preview link)** there is no server, so the page asks Claude directly, on the viewer's own Claude account after they allow it (`src/lib/claudeInPage.ts`, prompts in `src/lib/aiPrompts.ts`): photos are really checked, selfies really compared, and the Tips tab offers personal tips on a tap. `__tests__/ai.test.ts` checks these reach the same verdicts as the server. The viewer doesn't let pages use the camera or location, so in the preview the selfie step can be skipped (unverified) and a sample location used.

**With neither** (a phone build without `EXPO_PUBLIC_API_URL`):

- photos are accepted unchecked and ratings start at 1500,
- the selfie step only checks that a selfie was taken, and says so on screen,
- the Tips tab shows quick on-device tips instead of the AI coach.

- The model defaults to `claude-opus-5-5`. Set `INTENTION_MODEL` to use another.
- If the model declines, the API retries on a fallback model in the same call. If that also declines: the photo is accepted unscored, verification answers `unavailable` (the member can carry on and verify later from their profile), and tips fall back to the on-device ones.
- The selfie is sent once for the check and never stored or shown.
- **Reverse image search:** set `GOOGLE_VISION_API_KEY` (a Google Cloud key with the Cloud Vision API enabled) and every new photo is also looked up on the web with Vision's web detection. A photo found on 3 or more web pages (a celebrity, a model, a stock or press photo) is turned away; one or two matches are allowed, since people share their own photos on public profiles. Without the key, or if Google can't be reached, photos aren't searched. This sends members' photos to Google, so say so in the privacy policy. The preview link can't search the web: there, Claude only judges whether a photo looks professionally published (press, red carpet, stage, magazine, stock, watermarked).
- **Same person:** each new photo is compared with up to 3 photos already on the profile, and turned away if it's clearly someone else. The first photo has nothing to compare with, so the live selfie check (which compares the selfie with every photo) is what proves the set is really the member.
- For the web build, set `ALLOWED_ORIGINS`.

## Prototype status

This version runs entirely on the device, so you can try every screen now. Before launch it needs a backend:

- **Accounts:** sign-in checks the format of what you type but does not authenticate yet (`signIn` in `src/state/AppState.tsx`). Replace it with real auth, such as Sign in with Apple, Google, or email codes. Signing out currently clears the local profile.
- **Members:** matches come from a generated **demo pool** (`src/data/demoPool.ts`). Replace `getMemberPool()` with an API call.
- **Chat:** messages are stored on the device. Real-time delivery needs a server.
- **Reporting and blocking** are not built yet. A serious-relationship app should have a report button before launch.
- **Verification:** the selfie check uses Claude to compare images. Before launch, consider a dedicated liveness and face-match provider, which are built and audited for spoofing (masks, replayed video), and keep the verified flag on the server so it can't be set by editing the app.
- **Hidden ratings live on the device** in this prototype, and the server returns the photo score to the app. Anyone who inspects the app's storage or network traffic could see them. Before launch, store photos, scores and ratings on the server only, and require a signed-in member to call `/photos/analyze` (see the TODO in `server/src/index.ts`).
- **Legal:** scoring photos and ranking people with a hidden rating is automated profiling. Laws such as the EU's GDPR require you to disclose it in your privacy policy, and photo analysis and the selfie face match are likely to count as biometric processing under Illinois' BIPA and similar laws, which require written consent before the check and a retention policy. Get legal advice before launch, and test the scores for bias across groups.
- The daily match should be chosen **on the server**, so that two people get each other as their match on the same day.
