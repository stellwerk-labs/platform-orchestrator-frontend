# Worklog

## 2026-11-12: Console maintenance state and catalogue filters

- Implemented the requested local change with targeted tests and documentation. Independent planning, green and final clean-code reviews passed after correcting partial-summary availability and removing an unsupported mTLS mount example.
- TLS configuration was exercised against real PostgreSQL; UI and complete-history/permission boundaries were tested. Hosted release qualification and immutable public schema/image pins remain pending. No public publication or live deployment is established by this local checkpoint.

## 2026-11-13: Infracost Administration

Replaced obsolete online-feed controls with Infracost enablement/customer key, defaults off. Focused11tests, TypeScript, full lint, independent reviews and actual IAM/DP/CP/PG/Vault browser cycle passed. No publication or deployment.

## Managed deployment logs, 2026-11-13

ReplacedmanualkeyUIwithautomaticmanagedreads;18actualHTTP/DOMtestspass, fullTypeScript+ESLint passedbeforecuratedgeneration, generatedcontractfromactualDPsource; no new dependencies.

## Logs toolbar layout, 2026-11-13

Layout-only: removed duplicate Runner logs card title; composed Reload/Clear/raw toggle and right-aligned nowrap hint in one toolbar. Scoped Prettier, ESLint and TypeScript passed. User explicitly requested no full test-suite rerun; no API/auth/key/log state behavior changed.

## Candidate browser workflow bootstrap

Prepared the existing controls and phase-logs browser matrix for the main dispatcher with a candidate-only event condition. Existing candidate, workflow and Console release contracts pass all29 tests. actionlint was unavailable and was not executed. Application files, dependencies and candidate workflow bytes are unchanged. Hosted matrix results, public dormancy/readback and protected publication approval remain separate requirements. See DECISIONS.md and LEARNINGS.md.

## Native pipeline source export

Prepared the Native pipeline application source export. Public artifact publication and hosted qualification are separate release steps.

## 2026-11-24: Pipeline runtime flag

Added the existing pipeline feature flag to normal runtime environment injection. The existing release contracts now exercise actual startup generation with the flag enabled, disabled and unset; the image smoke checks the served flag.
All 11 release contracts and shell checks passed, followed by independent source reviews. Actual image smoke qualification and public publication remain separate steps.

## 2026-11-24: Console image readiness

The image smoke now retries an initial HTTP remote disconnect within its existing bounded readiness loop. Real startup observation reproduced the disconnect followed by a successful response; runtime files and all feature/configuration, SPA, asset and notice assertions are unchanged. The whole corrected image smoke, all 11 release contracts, shell checks and diff checks passed.

## 2026-11-25: Pipeline RC documentation

Prepared customer-facing RC availability and deployment-default guidance without
runtime, schema, dependency or version changes. Focused documentation checks cover
text, links, file hashes and applicable generator templates; the full functional
suite was not rerun because the qualified application code is unchanged.
See DECISIONS.md and LEARNINGS.md for scope and documentation maintenance guidance.

## 2026-11-25: Providers search browser contract

Aligned the existing Providers browser case with the accessible search control and broad search semantics. Retained its inputs, added a narrowing check with the expected provider source, and kept the clear-search check. No application, dependency or configuration change; focused browser verification and normal full hosted qualification are separate.

## 2026-11-25: Forward Console pipeline candidate

Prepared the rc2 README entry and new release note after the reviewed, signed Providers search regression update. The old rc1 note and application runtime remain unchanged. Normal hosted tests, reproducibility and original-public artifact verification remain required before distribution completion.

### CSS image URL validation

Corrected the CSS image URL delimiter and extended the existing image-scanning regression to both forms. Application code, dependencies, image construction and release identities are unchanged. The same regression fails with the old parser and passes with the correction. All 29 release-content tests and the complete retained two-platform payload check passed with the pinned secret scanner.

### Prepare Console RC3 metadata

Prepared the forward candidate header and README link for the reviewed embedded-image parser correction. Existing RC2 notes and product runtime, build inputs and dependencies are unchanged.

## 2026-12-02: Job Runner retirement card

- Base `v1.8.0-rc.3`. 2 refactor commits renamed the deployments resource, made its PUT partial (pinned by a new maintenance-card test that passes before and after) and moved its query and save into `useDeploymentSettings`. The feature commit adds `JobRunnerRetirementCard`, `RemainingJobRunners`, the API fields and 7 tests; each test failed against a deliberate break of the component.
- Clean-code reviews ran at planning, at green and before the feature commit; their changes: preview in its own file, shared hook, 30 s preview refresh, accurate consequence copy, dialog checked while open, and a hand-over hint that points to the checks in `octl environments hand-over-runner --help`.
- Format, ESLint, TypeScript and the Settings tests pass; a backend-free browser check showed both states and the confirmation. The Data Plane, Control Plane and chart parts are built in parallel, so there was no live run. See DECISIONS.md and LEARNINGS.md.

## 2026-12-03: Job Runner Deployment list

- `50e48b4` relabels the count "may still run"; `d341e43` adds `JobRunnerDeployments` (organization, project, Environment, Deployment, Runner, mode, why it counts, created; how an entry clears; truncated hint; empty state), the optional `job_runner_deployment_list` type, the re-read after saving, and 5 tests plus a re-read assertion in the retire test. Each failed against its own deliberate break (7 breaks, restore verified byte-identical).
- Clean-code reviews at planning, at green and before the commit; their changes: `mode` as `string`, blank repeated organization instead of `rowSpan`, a retirement-gate test, header-based absence checks, Maintenance-card wording for the reason, "Created" for the date column, clearer test names.
- Platform tests 52/52, TypeScript, ESLint, Prettier and jscpd (79 clones, unchanged) pass. Backend-free browser screenshots of 2 entries and of a truncated list are outside the repo. No live Data Plane run. See DECISIONS.md and LEARNINGS.md.

## 2026-12-03: One Administration page per setting, maintenance status and action

- `a344849` splits Administration > Configuration into 4 tabs and pages (Sessions, Cost estimates, Maintenance, Job Runners) under `/platform/settings/<page>`; the old URL opens Maintenance. `48688de` keeps the tabs controlled when no tab matches. Tests: Administration 6, new PlatformSettings 7; 11 deliberate breaks, each failed.
- `b0890bf` makes the Alert the maintenance status ("Maintenance mode is off/on.") and the button an action: "Enable maintenance mode" as a danger with a danger OK, "Disable maintenance mode" primary, no `aria-pressed`. `fa5dd3c` names the target once and asserts danger for both actions. Maintenance tests 7; 12 deliberate breaks, each failed.
- The live browser scripts open the tab they test and use the new button names (not run: they need the real IAM/Data Plane fixture).
- Clean-code reviews at planning and before concluding; their changes: Alert instead of an extra Tag, primary instead of green for Disable, controlled tabs on a URL without a tab, one name for the target, a danger assertion for both actions, an honest redirect comment.
- Platform and NavigationBar tests 68/68, TypeScript, full ESLint, Prettier and jscpd pass; jscpd finds 80 clones (79 before): the button and save-error tail of the Maintenance and job Runner cards, whose retry block 3 cards repeat (extracting it is its own PR). Backend-free screenshots of every page and both maintenance states, light and dark, are outside the repo. Open: guides still say "Administration → Configuration" and describe the old button. See DECISIONS.md and LEARNINGS.md.

## 2026-12-04: Final RC maintenance controls and prepared test timeout

- Isolated worktree `console-final-rc-20261204`, based on immutable `v1.8.0-rc.4` (`63026d2`). No publication, tag changes, repository-variable changes, Docker stacks or train-worktree writes.
- Added `off | drain | pause` controls, per-level explanations and confirmations, matching-revision capability gating, level-specific readiness and per-plugin open-operation counts. Legacy Data Planes retain enabled-only writes. See `DECISIONS.md` and `docs/maintenance-levels.md`.
- Included prepared timeout change `52eaeec3182838b5c725a43e711a87c5f41d4681` as an equivalent diff; its Pipelines test assertions are unchanged.
- Fresh first-green review by the maintenance reviewer found no blockers (5 concepts). Acted on its minor finding: unavailable plugin reports now say state unknown and do not display default zero counts or running state; regression test included.
- Verification: frozen-lockfile install reused 1233 cached packages with no lockfile change; `pnpm --filter main-app exec tsc --noEmit`, full `pnpm run lint`, touched-file Prettier check and `git diff --check` passed. With `TZ=UTC VITE_BASE_URL=http://example.com`, the combined maintenance/JobRunnerRetirementCard/PlatformSettings/Pipelines run passed 51 tests. After the diagnostic-row review fix, the maintenance file passed all 21 tests and changed-file ESLint passed. The other 31 test cases were unchanged after their green run.
- Initial verification mistakes were environmental: omitted UTC affected an existing date assertion, and absent/wrong `VITE_BASE_URL` did not match generated permission handlers hardcoded to `http://example.com`. Corrected invocation, no product workaround or unrelated test edits.
- Remaining evidence boundary: no hosted CI, real browser screenshot, backend final-set upgrade or full cluster E2E is claimed here. Parent coordinates final fresh review and integration/publication.

Final fresh review by an independent reviewer approved the corrected Console diff,5 concepts,no blockers. Prepared timeout committed separately as4e4ca48; maintenance behavior/docs remain the feature commit.

## 2026-12-04: Administration follow-ups

- Paginated the job Runner Deployment listing and kept organization and unknown reason readable. Kept the installation UUID beside its copy control and set higher-contrast light-theme danger colors. See `DECISIONS.md` and `LEARNINGS.md`.
- Focused CI-equivalent Vitest passed 55 tests, and repository ESLint, TypeScript and touched-file Prettier passed. The optional browser fixture now uses the Light theme and drives drain, pause, resume and stale confirmation using the running API. Its real backend qualification is recorded separately.
- Chromium reproduced a stale loading icon in an enabled maintenance action's accessible name while the actual settings and readiness both held the current revision. Added stable names and `aria-busy`, exercised the name with a held real HTTP response and after settlement, and kept the browser selectors exact. Focused Vitest passed 56 tests with the regression. See `DECISIONS.md` and `LEARNINGS.md`.

## 2026-12-06: Pipeline RC

- Regenerated only the pipeline Orval project, added curl editing and outcome display, and checked TypeScript, focused formatting/lint, 60 Vitest cases and Chromium component fixtures. Two DeploymentOrigin failures reproduce on the original base. See `DECISIONS.md` and `LEARNINGS.md`.

## 2026-12-23: Console 1.9.0

- Replaced NGINX, bash, jq and Alpine with `apps/main/server`, and removed the APK pins, notices and their checks.
- Node 22.24.0, Axios 1.22.0, React Router 7.18.8, Vite 8.3.8 and overrides for cross-spawn, ws and es-toolkit. See DECISIONS.md and LEARNINGS.md.
- TypeScript, ESLint, jscpd, Orval, licence and notice checks, the Go tests, the Python release contracts, 822 unit tests, 20 browser tests (1 skipped by the suite) and both native browser suites pass. One unit test timed out once under parallel load and passed in the repeated shard.
- `pnpm audit --prod`: 3 high before, 0 after. All dependencies: 2 critical before, 0 after; 3 high remain in build and test tools.
