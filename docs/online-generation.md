# Online Grok generation

The Vercel project `cotton-club-classic` serves the Expo web export and the
`/api/generate` Node function. Keep Vercel Authentication set to **All
Deployments**: it protects the paid endpoint as well as the game. Do not
publish this function without access control.

The server reads `XAI_API_KEY`, with `Codex` as a compatibility fallback for
the sensitive Production variable entered during restoration. Neither is
an `EXPO_PUBLIC_` variable. Never put provider keys in client configuration.

GET `/api/generate` checks model-list authentication without generating an
image. POST accepts the existing game's outfit prompt, optional base64
reference, and cheap/quality selection. It generates one 1K image, uses no
automatic retry or paid fallback, and returns base64 so saved photos do not
depend on expiring provider URLs. Quality uses the provider's existing
`grok-imagine-image-quality` alias.

There is no application-wide dollar cap; xAI account credit and spending
limits remain the billing controls. Signing in does not grant public access.

Validation: `node scripts/test-generation.cjs`, `npm test`,
`npm run typecheck`, `npm run build:web`.
