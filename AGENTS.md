# AGENTS.md

Readthrough is one Expo (React Native) app that reads GitHub pull requests on iOS and the web.
Read `README.md` for what it does.

## Public repo

This repo is public (or will be).

- Keep personal config, details and data out of everything, including mocks, designs, fixtures
  and sample data. Use made-up examples.
- Never commit secrets or personal or sensitive information.
- Design secrets handling, CI workflows and automation to resist attack, including from
  untrusted pull requests and input.

## Checks

- `npm ci`, then `npm run typecheck`, `npm test`, `npm run export:web` and `npm run test:e2e`.
  The e2e run needs `npx playwright install --with-deps chromium` first. `.github/workflows/build.yml`
  runs the same steps.
