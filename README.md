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
3. Run `npm start` and scan the QR code with your phone's camera (iPhone) or Expo Go (Android).

### For developers

- `npm run typecheck` and `npm test` must pass before merging.
- Screens live in `src/app/` (Expo Router: each file is a screen).
- The recipe format is in `src/recipes/types.ts`; saving and loading go through `src/recipes/storage.ts`.
