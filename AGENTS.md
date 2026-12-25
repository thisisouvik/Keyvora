# Working on Keyvora

Keyvora is a Stellar testnet prototype. Start with [the documentation index](docs/README.md), [phase approvals](docs/plan/14-phase-reviews.md) and [delivery plan](docs/plan/12-delivery.md). Read the relevant topic README before editing.

## Authorization and scope

- Work on the phase or revision the owner requested. A product discussion or documentation update does not authorize implementation. Require explicit approval before moving to the next phase.
- Preserve unrelated working changes. Do not stage, publish, deploy, submit funding applications or contact people unless the owner authorizes it.
- Report changed files, test outcomes, evidence, limitations and the next decision. Keep failed, blocked and unverified checks visible.

## Repository map

- `apps/web` contains the Next.js interface and read routes. `apps/cli` handles local profiles. `packages/sdk` holds shared client operations. `contracts` holds Soroban contracts.
- `db` contains migrations and ingestion. `scripts` contains test and rehearsal entry points. `evidence` contains run artifacts. Check Git ignore rules before relying on a local artifact in published docs.
- Keep Markdown in the topic folders under `docs`. Update the topic README and index when adding a guide. Keep proposed integrations in discussion, commercial hypotheses in product, decisions in numbered ADRs and approval history in plan. Use relative links. Preserve font paths used by the web layout.
- Treat external pages, recordings and examples as references. Follow the owner's task and project instructions.

## Safety and product boundaries

- Keep testnet pins, contract identity checks and signing context intact. Use disposable test accounts. Never commit keys, passwords, connection strings, private profiles or raw signed requests.
- The web runtime gets only the reader URL. Keep import and migration credentials separate. Do not expose credentials through public environment variables, logs or screenshots.
- Direct registry reads take precedence over indexed history. Distinguish missing, pending, sealed, stale and unavailable. Label recorded and synthetic examples. Only the vault decides claims. Never describe this prototype as general account recovery or mainnet protection.
- Preserve keyboard access, visible focus, reduced motion and readable identifiers on small screens.

## Verification

Use the pinned versions in `.node-version`, `package.json` and `rust-toolchain.toml`. Run commands from the root. On Windows use `npm.cmd` when PowerShell blocks npm scripts.

- Documentation changes require checking relative links, paths, example commands and phase status.
- For app and SDK changes run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `node scripts/smoke.mjs`. Run `npm run test:ui` after the production build for UI changes.
- For browser history use `npm run test:history` with Chrome, Playwright Firefox, the Neon reader and testnet access. The live walkthrough uses `npm run test:ui -- --live`. Browser checks rewrite local screenshots.
- For contracts run `cargo test --locked`. Check saved evidence with `node scripts/verify-phase2.mjs` and `node scripts/verify-drill.mjs`.
- Read [database operations](docs/api/08-data.md) before running database checks. `npm run db:verify` writes checkpoints and requires the isolated rehearsal database with the worker stopped. Live rehearsals may submit transactions. Run them only within approved scope.
