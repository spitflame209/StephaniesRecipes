# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Stephanie's Recipes is an Expo (SDK 58) / React Native + TypeScript phone app for iPhone and Android. It stores recipes, plans a week of meals, builds a merged grocery list from the plan, and keeps a pantry. All data lives on the phone for now. There is no server or account. `AGENTS.md` has the Expo-specific rules, and they apply here too.

## Expo: check the docs, not memory

Expo ships breaking changes every SDK release. Before touching any Expo, EAS or React Native API, read the versioned docs at https://docs.expo.dev/versions/v58.0.0/ (match the `expo` major in `package.json`) or the index at https://docs.expo.dev/llms.txt.

- Add packages with `npx expo install <pkg>`, never `npm install <pkg>`, so versions stay SDK-compatible.
- `ios/` and `android/` are generated (Continuous Native Generation) and gitignored. Never create or edit them. Configure native behavior through `app.json` and its config plugins.
- Expo Go only has its bundled native modules. Anything with native code (such as `expo-text-extractor`) needs a dev build: `npx expo run:ios|android` or `npx eas-cli@latest build --profile development`.

## Commands

```bash
npm install
npx expo start --go          # run in Expo Go (no photo text recognition)
npx expo start               # run against a dev-client build
npm run typecheck            # tsc --noEmit
npm run lint                 # expo lint
npm test                     # node's built-in test runner over src/*/*.test.ts
npx expo-doctor              # diagnose dependency/config problems

# single test file / single test
node --experimental-strip-types --test src/grocery/buildGroceryList.test.ts
node --experimental-strip-types --test --test-name-pattern="merges" src/grocery/buildGroceryList.test.ts
```

CI (`.github/workflows/blank.yml`, Node 22) runs `npm ci`, `npm run typecheck` and `npm test` on pushes and PRs to `main`. Run lint and typecheck yourself before calling a task done.

EAS profiles are in `eas.json`. `preview` makes an installable Android `.apk` or an internal iOS build, `development` makes a dev client, and `production` auto-increments the version.

## Architecture

**Screens vs. logic.** `src/app/` holds Expo Router screens only: each file is a route, and `_layout.tsx` is a single `Stack` that sets every screen's title. All logic lives in feature folders (`recipes/`, `plan/`, `grocery/`, `pantry/`, `scan/`) as pure functions that take data and return new data without mutating it. Screens load data from storage in `useFocusEffect`, call the pure functions, then save.

**Tests run in plain Node, without Jest or Metro.** `npm test` uses `node --experimental-strip-types`, so modules covered by tests must:
- import their siblings with explicit `.ts` extensions (`tsconfig` has `allowImportingTsExtensions`)
- not import React Native, AsyncStorage or Expo, directly or through another import

Keep that code pure, and keep AsyncStorage access in each feature's `storage.ts`. Tests use `node:test` and `node:assert`. `buildGroceryList.test.ts` defines a small jest-style `expect` helper.

**Persistence.** Each `storage.ts` reads and writes one JSON blob per versioned AsyncStorage key: `recipes:v1`, `mealplan:v1`, `grocery:v1` and `pantry:v1`. Screens should go through these functions so the backend can be swapped for a cloud database later. If you change a stored shape, bump the key or handle the old shape.

**Data flow:**
- `recipes/types.ts` defines the canonical `Recipe` and `Ingredient` types used by the whole app, so change them with care. `recipes/quantity.ts` parses and formats amounts (fractions and similar).
- `plan/mealPlan.ts` holds a week of entries (date + slot + recipeId + optional servings). The week starts on Sunday, and `loadPlan` replaces a plan once its week is over (there is no history yet).
- `grocery/buildGroceryList.ts` merges every planned recipe's ingredients. It scales by servings, normalizes names (`names.ts`) and units (`units.ts`), and sums units in the same family (volume→ml, weight→g, count). Incompatible units, such as volume plus weight of the same item, stay as separate lines with a note. `rebuildKeepingChecks` keeps checked/bought state when the plan changes. `grocery/types.ts` copies a structural subset of the recipe types on purpose, so that folder stands alone.
- `pantry/` subtracts what's on hand from the grocery list (`subtractPantry`), takes ingredients out of the pantry when a recipe is cooked (`cookRecipe`), adds bought groceries to it (`addGroceriesToPantry`), and suggests recipes you can make (`suggestRecipes`, which treats `DEFAULT_STAPLES` as always on hand). It reuses `grocery/units.ts` for conversions.
- `scan/`: `recognizeText.ts` does on-device OCR through `expo-text-extractor`, looked up with `requireOptionalNativeModule` so the app still runs in Expo Go and on the web. When OCR isn't available, the scan screen falls back to pasted text. `parseRecipeText.ts` turns the text into a recipe. `pendingScan.ts` passes the result to `edit/[id]` in memory instead of through URL params.

**UI.** Shared colors and styles are in `src/components/theme.ts` (`colors`, `shared`). The app is light mode only and portrait.

## Planned (from README, not built yet)

Importing recipes from websites or other apps, a history of menus and grocery lists, and Walmart or Dillons pickup integrations.
