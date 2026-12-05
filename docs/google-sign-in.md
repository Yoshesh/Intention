# Turning on "Continue with Google"

The code is ready; Google needs to know about the app first. This takes about 15 minutes.

## 1. Create a Google Cloud project

1. Go to https://console.cloud.google.com and create a project (e.g. "Intention").
2. **APIs & Services → OAuth consent screen**: choose *External*, fill in the app name, a support
   email and your logo, and add the scopes `email`, `profile` and `openid`. While the app is in
   *Testing*, only the test users you list here can sign in; publish it when you launch.

## 2. Create three OAuth client IDs

In **APIs & Services → Credentials → Create credentials → OAuth client ID**:

| Type | Settings | Goes in |
| --- | --- | --- |
| **Web application** | Name it "Intention web". For the web version, add your site under *Authorized JavaScript origins* and *Authorized redirect URIs*. | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` |
| **iOS** | Bundle ID `app.intention.dating` | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` |
| **Android** | Package `app.intention.dating`, plus the **SHA-1** of the key that signs the app (see below) | nothing: Google matches it by package and certificate |

Android signs in against the **Web** client ID, so you need the Web one even for a phone-only app.

**Getting the Android SHA-1.** For EAS builds, run `npx eas-cli@latest credentials`, pick Android
and your build profile, and copy the SHA-1 it shows. If you publish on Google Play with Play App
Signing, also add a second Android client with the SHA-1 from Play Console → *App integrity*.
Each build profile with its own key (development, production) needs its SHA-1 registered.

## 3. Add the IDs to the app

Copy `.env.example` to `.env` and fill it in:

```
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=1234-abc.apps.googleusercontent.com
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=1234-xyz.apps.googleusercontent.com
```

For EAS builds, also add them to the build profile's `env` in `eas.json`, or as EAS environment
variables (`npx eas-cli@latest env:create`), since `.env` isn't uploaded if it's git-ignored.

## 4. Build

Google's sign-in is native code, so it does **not** run in Expo Go. Make a development build:

```
npx eas-cli@latest build --profile development --platform ios
npx eas-cli@latest build --profile development --platform android
```

Install it on your phone, start `npx expo start`, and tap **Continue with Google**.

## If it fails

- **Android: "DEVELOPER_ERROR" / code 10**: the SHA-1 of the build you're running isn't registered,
  or the Web client ID is wrong.
- **iOS crashes on tap**: the iOS client ID wasn't set when the app was built (the URL scheme is
  added at build time). Set it and rebuild.
- **"Access blocked: app not verified" / not a test user**: add yourself as a test user on the
  OAuth consent screen, or publish the app.

## Before launch

The app currently trusts the email Google returns on the device. A server should verify Google's
ID token before creating an account (see the `TODO(backend)` in `src/lib/googleAuth.native.ts`).
