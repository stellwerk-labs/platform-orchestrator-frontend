# Learnings

## 2026-11-12: qualification boundaries

- A paginated first page cannot prove version absence. Complete catalogue summaries require version-read permission, not just catalogue read access.
- `require` prevents plaintext fallback but does not generally authenticate server identity. CA verification uses existing driver settings; a private-key mount needs its own restrictive permissions.

## 2026-11-13: Infracost Administration

Mutation errors retain only safe status/message metadata. Clear fields on success, error and Reload; unchanged query data may be structurally shared, so an effect alone is insufficient.

## Managed deployment logs, 2026-11-13

Formattedlogsareusefulonlywithcoherentkeycustody. ReuseexistingVaultTransitmodel fornormaldeployments instead of exposing agekeyhandlinginGUI. ScopedpermissionneedsorgORexactenvchecks, backendauthorizestheactualdeploymentenv.

IAM resource identity is `env:<uuid>`, not `environment:<uuid>`. Build permission fixtures from the actual server contract; mirrored invented prefixes can let client tests pass while scoped users are denied.

## Candidate workflow execution

A local reusable workflow runs from the dispatcher's revision. Checking out candidate application files does not replace that workflow's job graph. Keep candidate browser suites in the dispatcher graph as well as the candidate source.

## Native pipeline source export

Keep the released application source and its public SDK contracts aligned; preserve existing compatibility exports.

## HTTP startup probes

A published container port may accept and close an HTTP connection before the service is ready. Python can raise RemoteDisconnected directly rather than wrapping it in URLError, so bounded readiness probes must handle that observed transition explicitly.

## 2026-11-25: Pipeline RC documentation

Put availability guidance at feature entry points and keep operational limits explicit.
Customer guidance must avoid internal experiment history and private environment details.
For generated documentation, preserve notices in the source templates while retaining
dynamic schemas, examples and imports.

## 2026-11-25: Providers search browser contract

A shared toolbar can change a field placeholder and broaden search to descriptions and types. Use its explicit accessible role/name and include a query that genuinely narrows the existing fixtures to the correct result.

## 2026-11-25: Forward Console pipeline candidate

When an ordinary source gate finds a stale browser expectation after tag creation, retain that public identity and qualify a forward candidate. Keep the correction scoped to the actual supported UI contract and its existing regression case.

### CSS image URL validation

Embedded images occur in both quoted markup and unquoted CSS URLs. Regression coverage must preserve surrounding-text and decoded-content refusal behavior for both forms.

### Scope candidate metadata to the corrected source

Keep the candidate header and documentation entry aligned with the corrected release controls. A documentation edit alone does not invalidate product qualification.

## 2026-12-02: Job Runner retirement card

- The app's QueryClient sets `refetchOnWindowFocus: false` and a 60 s `staleTime`, while card tests use `staleTime: Infinity`. A query that must follow changes made elsewhere needs its own `refetchInterval`.
- antd `message` toasts repeat card texts; assert alerts with their full text, not a prefix.
- `apps/main/scripts/platform-settings-live_test.mjs --build <dir>` bundles the Configuration page. Serving that bundle with fixture JSON from a small Playwright script gives a backend-free visual check.

## 2026-12-03: Job Runner Deployment list

- When the PUT answer is a different representation than the GET, `setQueryData` with it erases GET-only fields for every component sharing the query. React Query 5 waits for a promise returned from `onSuccess`, so `await invalidateQueries` keeps `mutateAsync` pending until the fresh GET; its default `cancelRefetch` also drops a poll already in flight.
- `server.listen()` in `setupTests.js` keeps msw's default `onUnhandledRequest: 'warn'`: an unhandled refetch goes to the network and, with React Query's retries, times the test out instead of failing clearly. Give every request a flow triggers a handler.
- vitest runs with `retry: 1`, so a deliberate break lists its failure twice; dedupe output by test name with care, or one break's line hides the next.
- `formatDate(..., DATE_MONTH_YEAR_HOUR_MINUTE)` renders `30 Nov 2026, 09:12 UTC` under `TZ=UTC`, so date cells can be asserted exactly; set `timezoneId: 'UTC'` in Playwright for matching screenshots.

## 2026-12-03: Administration pages

- antd `Tabs` is uncontrolled when `activeKey` is `undefined`: it selects the first tab, and a test that clicks a tab passes without URL-derived selection. Open a non-first tab's URL directly to prove it. A key that matches no tab keeps it controlled and selects none.
- `platform-settings-live_test.mjs` and `cost-settings-live_test.mjs` are not in CI and need the real IAM/Data Plane fixture; the maintenance `switch` in the first had been stale since 2026-11-12. Update them by hand with every UI change they touch.
- The hardcoded-colour lint rule matches any property key containing `color` with a literal value, also in test tables (`actionColor: 'ant-btn-...'`). Name such keys `...Class`.
- `testing-library/render-result-naming-convention` rejects helpers named `render*` that return something else, such as a router.
- Backend-free screenshots with the Console themes: an entry under the ignored `apps/main/test-reports/`, built in vite lib mode and served by Playwright `page.route` with fixture JSON. An entry outside the repo cannot resolve bare imports.

## 2026-12-04: Maintenance compatibility

- The enabled alias cannot distinguish drain from pause. Compare the explicit maintenance level as well as revision and enabled before claiming readiness or exposing drain.
- The old pause does not permit Rollout cancellation, although pipeline controls remain available. User-facing instructions must distinguish the two.

## 2026-12-04: Administration follow-ups

- Ant Design's danger Button uses the same error color for outlined text and solid fill. Hover and active use separate tokens. Browser contrast checks need the actual Console theme.
- Console's focused CI-equivalent Vitest invocation needs `TZ=UTC` and `VITE_BASE_URL=http://example.com`. Pass `--silent=true` before positional test paths.
- Chromium kept a zero-width, zero-opacity Ant Design loading icon in the button's accessible name after the request settled. Compare the accessibility tree with GET/PUT revision traces before diagnosing a stale UI cache.

## 2026-12-06: Pipeline RC

- A catalogue can list the same tool ID in multiple phases. Match both when building Designer and preview rows. A Chromium component fixture qualifies actual input behavior without a deployment service.

## 2026-12-23: Console 1.9.0

- Only `pnpm.overrides` in `package.json` takes effect. The `overrides` list in `pnpm-workspace.yaml` is ignored while the other exists; the lockfile header shows the active list. Merging the two is a separate change.
- `Roles.test.tsx` needs about one second alone and can exceed its five-second limit on a loaded machine.
- The old start script put a value with `&` into the page wrongly, because `awk` replaces `&` with the matched text. The server encodes the settings as JSON instead.
- On one CPU core the new server delivered the page 4 times and the main script 60 times as often as the old image. The second number comes from the prepared compressed copy.
- `e2e:ci` needs `serve` on `PATH` and a finished production build.
