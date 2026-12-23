# Decisions

## 2026-11-12: Console maintenance state and catalogue filters

- Preserve existing permissions, confirmation and default behavior. PostgreSQL TLS is opt-in through `DATABASE_SSLMODE`; use existing driver and certificate mechanisms.
- Catalogue filters use complete optional summaries, omit version data for core-only readers, and keep unavailable distinct from false. Verification remains unimplemented; its filter is intentionally present with an explicit limitation.

## 2026-11-13: Infracost Administration

Use a write-only password field plus presence-only readback. Omitted key preserves; explicit removal requires estimates off. Enablement is captured for new executions; key rotation affects fresh dispatches.

## Managed deployment logs, 2026-11-13

Use automatic native-cookie log reads with dedicated org/environment deployment_logs_read, preserving explicitlegacyclientmode only inCLI. No browser keyinput/cache/replay; managedplaintextqueryneverfallsbacktociphertext.

## Logs toolbar layout, 2026-11-13

Use an optional shared viewer toolbar render slot to arrange its existing raw toggle on the native page, keeping plugin viewer layout and raw state unchanged.

## Candidate browser test bootstrap

Add the controls and phase-logs browser matrix to the reusable test workflow. During the main-only bootstrap, run that added matrix on workflow_dispatch, using the exact candidate SHA, while retaining the existing main and pull-request unit/E2E jobs. The full feature source keeps the matrix unconditional; landing that source replaces the temporary bootstrap condition. Existing publication dormancy, review and source-identity controls remain unchanged.

## Native pipeline source export

Prepare Native pipeline application changes as a source export with all product code, tests, documentation and release controls retained.

## Console image startup readiness

Treat an initial remote disconnect as a transient only while waiting for HTTP startup. Keep the existing retry count, request timeout and all semantic image assertions. This test-only correction requires no runtime image rebuild.

## 2026-11-25: Pipeline RC documentation

Mark Deployment Pipelines as an RC feature, separate from the current stable release.
Preserve direct Apply as the built-in default; publishing a recipe alone changes no default.
This documentation correction changes no runtime, schema, dependency or RC version
and does not invalidate the existing functional qualification.

## 2026-11-25: Providers search browser contract

Use the existing accessible name for the Providers search field in its browser regression. Preserve provider fixtures and verify description-aware matches, narrowing to a provider type and clearing search; application behavior is unchanged.

## 2026-11-25: Forward Console pipeline candidate

Preserve the earlier public candidate tag and note. Use the forward rc2 identity after the reviewed browser-test correction while retaining application, dependency and configuration bytes. Documentation availability maintenance retains product qualification.

### CSS image URL validation

Recognize the closing parenthesis of an unquoted CSS image URL as a delimiter, while preserving strict Base64 validation and all raw and decoded content checks.

### Preserve immutable candidate versions

A release-control correction after a reserved candidate gets a forward candidate version. Previously reserved source, tags and release notes remain unchanged.

## 2026-12-02: Job Runner retirement card

- One card in Administration > Configuration, after Maintenance mode. The owner decided that retiring is an operator action, one-way and without precondition, so the Retire button never waits for the preview (loading, failed or truncated); only missing write permission or a pending save disables it.
- Both cards read and save the Data Plane resource through `useDeploymentSettings`, one query, so they never show different revisions. The resource is named `DeploymentSettings` now that it carries more than maintenance mode; writes send a partial change and `job_runners_retired` is typed `true` only.
- The confirmation uses the Console's existing pattern for irreversible actions (`modal.confirm` with a danger OK button, as for retiring a pipeline version); no typed confirmation.
- The preview polls every 30 s: the app disables refetch on window focus, and operators hand Environments over in a terminal.
- The hand-over command shows `--org <organization>`, because octl needs an organization and the list spans all of them.
- Request assertions use msw, as `react-query.md` prescribes for mutations.

## 2026-12-03: Job Runner Deployment list

- The product owner decided that Administration lists the job Runner Deployments behind `job_runner_deployments`. The card shows `job_runner_deployment_list` only once retired, between the number it explains and the preview, because before retirement the card shows no number either.
- Rows per Deployment in Data Plane order; the organization is named on its first row only. The preview groups by having one row per organization, which cannot hold 8 attributes per Deployment. A merged `rowSpan` cell was the first draft; the reviews preferred the blank cell as one concept fewer.
- `mode` is shown raw (like the preview's Runner type); `reason` is text. `runner_job_reserved` reads "Failed, Runner job awaiting stop evidence", the Maintenance card's words for the same state. The date column is "Created" because it is `created_at`, not the time of failure.
- An empty list mirrors the preview's empty state. A missing field (older Data Plane) adds nothing, so the card looks as before.
- The count's label says "may still run" instead of "still running": the Data Plane counts failed Deployments whose Runner job is still reserved, because a watchdog failure is no proof that the Runner stopped. Separate `fix` commit.
- Saving deployment settings re-reads the GET (`await invalidateQueries`) instead of caching the PUT answer, for both cards: the PUT answer lacks the list, and a poll sent before the PUT must not bring back the old revision. The mutation stays pending until the GET lands, so the card changes once.
- The re-read is asserted in the existing retire test, which needs a GET handler anyway.

## 2026-12-03: One Administration page per installation setting

- The owner asked for own navigation entries and pages for cards that do not belong together. 4 topics, 4 tabs under `/platform/settings/<page>`: Sessions, Cost estimates, Maintenance, Job Runners, in the old card order. No 2 cards share a page: Maintenance and Job Runner retirement read the same Data Plane resource, but one is a recurring pause for upgrades and the other a one-time migration whose page can go once it is done. A card's own parts (drain status, Runner preview, Deployment list) stay with it.
- Tab labels name the topic, card titles the setting. Each page keeps the h2 and the "apply to every organization" line of the old Configuration page.
- `/platform/settings` is the gate's index and redirects to Maintenance: operators came to the old page mostly to turn maintenance on before an upgrade, which the chart's upgrade guide tells them to do. The guides name the tab, not the URL, so they need their own update. `/platform` still opens the first tab the user may see; a URL without a tab selects none.
- Tabs and routes come from one `settingsPages` list.

## 2026-12-03: Maintenance status and action

- The owner: the button showed the state (green "OFF") while a click turned maintenance on. The existing Alert is the status and names it ("Maintenance mode is off." / "is on."). No extra Tag: the planning review found it would show the same fact twice next to the Alert, with a second colour rule.
- The button names the action. Enabling is the disruptive one: `danger` button and a danger OK in its confirmation, as for retiring job Runners. Disabling is a primary button, like the cards' Save buttons. A green button (the owner's "other styling" read literally) was dropped: no other Console button is green, and its text has about 2.2:1 contrast on the light theme's card background. The danger red misses WCAG AA too (3.1:1, AA needs 4.5:1), for every danger control in the Console; that is a theme fix (`colorError` in `lightHighContrastTheme`) for its own PR.
- `aria-pressed` is gone: an action whose label changes with the state is not a toggle.
- Levels are not built. The status and the action are ternaries on `enabled` and on the target `enable`; a level turns them into lookups and renders one button per target.

## 2026-12-04: Maintenance levels for the final RC

- One `off | drain | pause` lookup supplies status, explanation, target action and confirmation. Each state offers the other supported states; only resume uses the primary style, and transitions into maintenance use danger styling.
- Drain requires the DP's explicit `maintenance` field and Core's positive `drain_supported` at the matching revision, level and enabled alias. Missing or stale evidence hides the action. Older APIs retain enabled-only writes.
- The card owns the shared status query and passes its result to the readiness readout, so availability and readiness use one observation. Readiness also compares level, because a level-only mirror correction can retain the revision.
- Real local HTTP requests exercise maintenance writes and read-after-write behavior. The existing prepared Pipelines timeout fix is included forward without altering its assertions.

## 2026-12-04: Administration follow-ups

- Paginate the bounded job Runner Deployment result locally. Repeat each organization so page boundaries never hide it, retain the Data Plane truncation warning and show unrecognized reasons verbatim.
- Keep each abbreviated installation UUID next to its copy control. Set the destructive Button colors in the light theme, including hover and active, at component scope.
- Use the visible maintenance action text as its accessible name throughout the save. Announce pending state with `aria-busy` so the decorative loading icon cannot rename the action.

## 2026-12-06: Pipeline RC

- Use the existing Designer and Approval control, with phase-specific curl fields and Code for query mappings. Keep the existing approval stage, show curl warnings in amber, and match the canonical signed pipeline schema.

## 2026-12-23: Console 1.9.0

- Take only updates that close a published finding. Major versions (Ant Design 6, React Router 8, ESLint 10, TypeScript 7 and others) stay out of a patch.
- Pin Vite with `~8.3.8`. `^8.3.8` resolved to 8.4.1, a larger step than the fix needs.
- Leave parse5 and domutils. Both fixes need a major version of the tool that uses them, and the inputs are files of this repository.
- The owner decided to replace NGINX. It only served files, sent unknown paths to `index.html`, set cache headers and compressed. A Go program with the standard library does the same in about 130 lines, needs no package updates and no notices except the Go licence. A maintained static server was not chosen because the settings from the environment would still need a separate start script.
- The base is `scratch`: the server makes no outgoing connection and needs neither certificates nor time zones.
- The image build compresses scripts, styles and images. Compressing at startup would delay the first health check on small CPU limits.
- No access log: Envoy Gateway writes one by default, and the health checks would fill it.
- No `http.ServeMux`: it redirects paths with `//` and encodes `%20` in them twice.
- The image test runs in the pull request checks. It built and started the image nowhere before, and a failure after the merge would leave a tag without an image.
- The scan compares every compressed copy with its original, because it does not look into `.gz` files.
- Go has one version: `go.mod` names it, and the build image and the SBOM must match. Dependabot now watches the base images.
- Minor version, because the image has no shell any more and a mounted NGINX configuration stops working.
