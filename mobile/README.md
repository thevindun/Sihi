# Sihi for your phone

Opens Instagram, YouTube, X, Reddit and nine more sites without their feeds. Where the feed would be, it asks what you came for. You can also give 25, 50 or 90 minutes to something that matters.

## Try it in two minutes

You need [Node](https://nodejs.org) on your computer and **Expo Go** on your phone, both on the same Wi-Fi.

```sh
cd mobile
npm install
npx expo start
```

Scan the code with your camera (iPhone) or with Expo Go (Android). If it doesn't connect, run `npx expo start --tunnel`. This way needs your computer running.

## Keep it on your phone

**Android:** this makes an app file you can install for good. It needs a free Expo account.

```sh
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile personal
```

Open the link it gives you on your phone and install it.

**iPhone:** Apple only allows this with a paid Apple Developer account. With one, run the same commands with `--platform ios`. Without one, use Expo Go.

## Make it count

Sihi can't close the real Instagram or YouTube apps, because phones don't let one app control another this way. Delete them, or limit them with Screen Time (iPhone) or Digital Wellbeing (Android), and open Sihi instead.

## Known limits

- Google blocks its sign-in inside other apps. YouTube works for searching and watching, without your subscriptions. On other sites, sign in with a password instead of "Continue with Google".
- Some sites keep features for their own apps, such as Facebook messages.
- There are no notifications.
