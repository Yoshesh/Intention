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
| `onboarding/photos` | 1–4 photos; each is checked (one adult, face visible, appropriate) |
| `onboarding/location` | Your current location (GPS) or a city, plus maximum distance |
| `onboarding/age` | The age range you want |
| `onboarding/interests` | 3–10 interests in 7 groups |
| `onboarding/lifestyle` | Kids, faith, drinking, smoking, exercise, diet, daily rhythm, and deal-breakers |
| `onboarding/looks` | Your height and build, plus the height range and builds you're drawn to |
| `match` | Today's match: compatibility, shared interests, key facts, **Start talking**, **Unmatch** |
| `chat` | The conversation, with starter questions based on your shared interests |
| `preferences` | Edit any of the above; changes apply from your next match |

## How matching works

The engine is in `src/lib/matching.ts`.

1. **Hard filters, checked both ways.** Each person must be the gender the other is seeking and inside their age range, distance, height range and preferred builds. Both must have taken the serious-relationship pledge. Deal-breakers apply too: smoking, disagreeing about kids, or a different faith.
2. **Compatibility score (0–100):**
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

## Photo analysis server

`server/` is a small Node service the app calls to check photos, so the Anthropic API key never ships inside the app.

```bash
cd server && npm install && npm run build
ant auth login        # or set ANTHROPIC_API_KEY
npm start             # http://localhost:8787
```

Then start the app with `EXPO_PUBLIC_API_URL=http://<your computer's IP>:8787 npx expo start`. Without that variable, photos are accepted unchecked and ratings start at 1500. That is how the preview link works.

- The model defaults to `claude-opus-5-5`. Set `INTENTION_PHOTO_MODEL` to use a cheaper model for photo checks.
- If the model declines, the API retries on a fallback model in the same call. If that also declines, the photo is accepted unscored.
- For the web build, set `ALLOWED_ORIGINS`.

## Prototype status

This version runs entirely on the device, so you can try every screen now. Before launch it needs a backend:

- **Accounts:** sign-in checks the format of what you type but does not authenticate yet (`signIn` in `src/state/AppState.tsx`). Replace it with real auth, such as Sign in with Apple, Google, or email codes. Signing out currently clears the local profile.
- **Members:** matches come from a generated **demo pool** (`src/data/demoPool.ts`). Replace `getMemberPool()` with an API call.
- **Chat:** messages are stored on the device. Real-time delivery needs a server.
- **Photos, verification, reporting and blocking** are not built yet. A serious-relationship app should have ID or selfie verification and a report button before launch.
- **Hidden ratings live on the device** in this prototype, and the server returns the photo score to the app. Anyone who inspects the app's storage or network traffic could see them. Before launch, store photos, scores and ratings on the server only, and require a signed-in member to call `/photos/analyze` (see the TODO in `server/src/index.ts`).
- **Legal:** scoring photos and ranking people with a hidden rating is automated profiling. Laws such as the EU's GDPR require you to disclose it in your privacy policy, and photo analysis may count as biometric processing under Illinois' BIPA and similar laws. Get legal advice before launch, and test the scores for bias across groups.
- The daily match should be chosen **on the server**, so that two people get each other as their match on the same day.
