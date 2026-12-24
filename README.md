# Menu AI

Type the ingredients you have at home and get a recipe you can follow, with quantities, steps, timers and a photo of the dish.

**[Open the live app](https://menu-ai-sand.vercel.app)** (sign-in required)

[![CI](https://github.com/alexarevalo9/menu-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/alexarevalo9/menu-ai/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## How it works

1. You sign in and write a list of ingredients.
2. [`/api/completion`](src/pages/api/completion.ts) asks `gpt-4o-mini` for a recipe in JSON.
3. The server extracts and parses the JSON. If it isn't valid, it returns an error and stops there.
4. It asks `gpt-image-1` for a photo, using the recipe's name and description.
5. The browser shows the recipe and saves it for the next visit.

## Design decisions and tradeoffs

- **A full sample recipe in the prompt.** The model copies its structure, so the interface always receives the same fields. It costs more tokens per request, and nothing enforces the format: the recipe is parsed, but not validated against a schema.
- **The server extracts the JSON.** Models sometimes wrap it in Markdown or add text around it. Reading from the first `{` to the last `}` handles those cases without a second request.
- **The photo comes after the recipe.** An invalid recipe never pays for an image. The downside is that you wait for both models before seeing anything.
- **Recipes stay in the browser.** They are kept in [local storage](src/utils/localStorage.ts) without their photos, which are too large for it. No database table is needed, but recipes don't follow you to another device.

## Known limits

- The onboarding saves your goal, weight and activity, but the recipe depends only on the ingredients.
- Saved recipes lose their photo when you reload the page.

## Stack

[T3 Stack](https://create.t3.gg/): Next.js, TypeScript, tRPC, Prisma with MySQL, and Tailwind CSS. Clerk handles sign-in, and Storybook documents the components.

## Run it locally

You need Node.js 24, a MySQL database, a [Clerk](https://clerk.com) application and an OpenAI API key.

```bash
git clone https://github.com/alexarevalo9/menu-ai.git
cd menu-ai
npm install
cp .env.example .env # then fill in your values
npx prisma db push
npm run dev
```

[`src/env.mjs`](src/env.mjs) checks the environment variables when the app starts and names the missing ones.

## Tests

```bash
npm test
```

The tests need no API keys, because both models are mocked. They cover the recipe endpoint (wrapped, broken and empty answers, and image failures) and the browser storage. GitHub Actions runs the linter, type check, tests and build on every pull request and every push to `main`.

## License

[MIT](LICENSE)
