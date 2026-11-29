# StephaniesRecipes

Recipe app with automatic grocery list.

Simple recipe writer to add your own recipes manually.

Simple recipe grabber tool that adds recipes from other websites or apps to your personal cookbook.

Integrated weekly menu selector that produces an automatic grocery list.

Interactive grocery list with simple checkmark ui.

History of menus and grocery lists.

Connect APIs for integration into Walmart or Dillons grocery pick up apps

## The app

A phone app for iPhone and Android, built with [Expo](https://expo.dev) (React Native + TypeScript).
Recipes are saved on the phone for now.

### Try it on your phone

1. Install **Node.js 22** on your computer, then in this folder run `npm install`.
2. Install the **Expo Go** app on your phone (App Store or Google Play).
3. Run `npx expo start --go` and scan the QR code with your phone's camera (iPhone) or Expo Go (Android).

Expo Go can't run photo scanning (it needs on-device text recognition), so Scan a recipe takes pasted text there.

### Install the full app

Builds run in the cloud with [EAS](https://docs.expo.dev/build/introduction/); `eas.json` holds the profiles.

1. `npm install --global eas-cli`, then `eas login` and `eas init` (once).
2. Android (free): `eas build --platform android --profile preview`, then open the link on the phone to install the `.apk`.
3. iPhone (needs a $99/year Apple Developer account): `eas device:create` for each iPhone, then `eas build --platform ios --profile preview`. Turn on Developer Mode on the phone (Settings > Privacy & Security).

The `development` profile builds a dev client for working on the app with `npx expo start`.

### For developers

- `npm run typecheck` and `npm test` must pass before merging.
- Screens live in `src/app/` (Expo Router: each file is a screen).
- The recipe format is in `src/recipes/types.ts`; saving and loading go through `src/recipes/storage.ts`.
