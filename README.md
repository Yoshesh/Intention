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

The one-a-day rules are in `src/lib/dailyMatch.ts`. Both files are covered by tests in `__tests__/`.

## Run it

```bash
npm install
npx expo start        # scan the QR code with Expo Go on iPhone or Android
npm test              # unit tests
npm run typecheck
```

To build for the App Store and Google Play: `npx eas-cli@latest build --platform all`.

## Prototype status

This version runs entirely on the device, so you can try every screen now. Before launch it needs a backend:

- **Accounts:** sign-in checks the format of what you type but does not authenticate yet (`signIn` in `src/state/AppState.tsx`). Replace it with real auth, such as Sign in with Apple, Google, or email codes. Signing out currently clears the local profile.
- **Members:** matches come from a generated **demo pool** (`src/data/demoPool.ts`). Replace `getMemberPool()` with an API call.
- **Chat:** messages are stored on the device. Real-time delivery needs a server.
- **Photos, verification, reporting and blocking** are not built yet. A serious-relationship app should have ID or selfie verification and a report button before launch.
- The daily match should be chosen **on the server**, so that two people get each other as their match on the same day.
