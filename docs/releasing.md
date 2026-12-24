# Releasing

How a version of `@umriss-ui/core`, `@umriss-ui/charts`, `@umriss-ui/table`,
`@umriss-ui/alarms`, `@umriss-ui/schedule`, `@umriss-ui/calculation` or `@umriss-ui/dashboard`
reaches npm, and that the demos are not hosted (ADR-0065). What a version *means* for a
caller stands in the package's own `CHANGELOG.md`; this page is only the
mechanics.

## Where things live

| What | Where |
|---|---|
| Source | <https://github.com/romanhaendler/umriss-ui> |
| Packages | the npm org <https://www.npmjs.com/org/umriss-ui> |
| Checks | `.github/workflows/ci.yml` — lint, types, `check:site`, unit tests, build, `check:dist`, Semgrep, layout checks, for what the change affects (`scripts/affected.ts`); the site's gates and the unit tests that read documents on every change. A pull request runs it; on a push `publish.yml` does. Started by hand it checks everything. The screenshot suite stays local (its baselines are darwin's) |
| Publishing | `.github/workflows/publish.yml` — on every push to `main`, every version not on npm yet |

## Tags on npm

* **`latest`** is what `pnpm add @umriss-ui/<package>` installs. Only a released
  version goes there.
* **`next`** carries release candidates (`0.3.0-rc.1`); at the moment it
  carries nothing, because every package is released. A candidate is published
  with `--tag next` written out — the workflow does so for every version with
  a hyphen. `publishConfig.tag` in a manifest is not relied on: the tag is written out where npm publishes. The very first version of a package gets `latest` as
  well, because a package without `latest` does not exist, and it stays there
  when the next candidate goes to `next` — so as long as no released version
  exists, `latest` is moved to each new candidate by hand (step 5), or a plain
  `pnpm add` keeps installing the first one.

Every manifest has `publishConfig.access: "public"` — a scoped package is
otherwise published as private, and the org would refuse it.

## Publishing a version

A version is released by raising it. On every push to `main`,
`.github/workflows/publish.yml` asks npm for each package whether the version
in its `package.json` stands there already; whatever is missing is published,
in dependency order (`core` and `charts` before what depends on them). Every
push is checked (`ci.yml`), whether it releases or not. Behind green checks the
`pack` job, without the token, builds and runs `check:dist`, which packs each
package and checks that very tarball;
the `publish` job, the only one with the token, installs nothing, runs no package
script, waits for the approval and hands the tarballs to npm. A version waiting
for approval does not hold up the checks of later pushes. A later push that
finds it still unpublished packs it anew, and approving that push's `publish`
job publishes the version as the later commit has it. A version with a hyphen
(`0.3.0-rc.1`) goes to `next`, every other to `latest`. A push that raises no
version publishes nothing, and the same version is never published twice.
The seven packages move together under one number, and what a version promises
callers is in [ADR-0066](adr/0066-one-number-peers-over-the-minor-a-rename-lives-one-minor.md).

After each package the workflow sets its tag, `<dir>-v<version>` — one per
package, though from `0.34.0` all carry the same number. The tag only
marks the commit; it triggers nothing. A tag push that GitHub refuses (main has
moved on with other workflow files) holds up no package: the run publishes the
rest and then fails, naming the tags, which are set by hand on the commit the
run published.

No token is involved: each package on npm trusts that workflow through Trusted
Publishing (package settings → *Trusted Publisher*: owner `romanhaendler`,
repository `umriss-ui`, workflow `publish.yml`, environment `npm`, *Allow npm
publish* ticked), and npm attaches the provenance itself. Whether npm still
trusts it - after the repository or a package's settings changed - is checked
without publishing: *Actions → Publish → Run workflow* with `check` offers npm
the versions it already has. npm refuses each, and it reaches the refusal only
with a token, so a missing trust fails the run; a package whose version is not
on npm fails it too, and a check sets no tag. It runs none of the checks. Under *Publishing
access* every package requires two-factor authentication and refuses tokens
that bypass it. `check:dist` packs with pnpm — only pnpm rewrites the
`workspace:` ranges (`@umriss-ui/table` takes `@umriss-ui/core` as
`workspace:^0.<minor>.0`) — and the `publish` job uploads the tarball with npm: npm
publishes the tarball, and the job that holds the token has no pnpm at all
(`.github/workflows/publish.yml`).

### A small fix: the short path

A fix is **small** when it changes the source of one package that is neither
`core` nor the demo shell, adds no export, prop or wording key, and needs no ADR.

1. A test that fails without the fix.
2. `pnpm check:affected`: lint, types and unit tests of what the fix affects,
   and its quick layout checks in Chromium.
3. One review of the diff. What it finds is fixed without a second round, unless
   a fix changes the approach.
4. The release commit - a patch version and the changelogs, step 1 below - and
   the push to `main`.
5. The approval, once the checks are green.

What is found beside the fix becomes a ticket for the next version and holds
nothing up.

### Everything else: the long path

The change is reviewed until nothing is found, and every changed picture is
looked at before its baseline is renewed.

1. **One number for all packages.** From `0.34.0` on, `core`, `charts`,
   `table`, `schedule` and `calculation` - from `0.40.0` `dashboard` and from `0.47.0` `alarms` - are
   released together under one number, even where a package has no change of its own. The peer ranges
   between them are `workspace:^0.<minor>.0` of that number, which pnpm packs
   as `^0.<minor>.0`: a patch release leaves them, a minor release moves them
   in the release commit, and `check:dist` holds both rules (one version for
   all, and the form of every umriss peer) - so there is no table of
   which version needs which. At the release, in one commit: the `version` of
   every `packages/*/package.json` moves to the new number, and each
   `CHANGELOG.md` gets a heading of it.
   The changelog is written at the release, from a draft: run `pnpm changelog`
   (the subjects of the commits since the last `Release:` commit, per package),
   keep what changes something for a caller, merge what belongs together, and
   put it under the new heading. Every top-level entry under `### Changed`
   carries a nested item that begins `Migration:`: what a caller changes, or
   that nothing changes and what to look at. A rename's line names the old
   name, the new one and the release that removes the old one; a removal stands
   under `### Changed` with its own line. `check:dist` reads the packed
   `CHANGELOG.md` and fails without a heading of the package's version or with
   an entry that lacks its line (earlier sections are not checked). A changelog has no `## Unreleased` section:
   nothing is written to it during development.
2. The package's `README.md` read against what it now claims. Every roadmap
   line against the open work (`.scratch/release-1-0/map.md`) — work that
   is done leaves the roadmap; a figure only by a link to the record that
   holds it (the charts' benchmark stands once, in `docs/capabilities.md`); a
   "cannot" against ADR-0032. No test holds this: a README is prose, and a lint
   over prose would check the wording, not the truth.
3. `pnpm test:visual`, the one check GitHub does not run, with the machine kept
   awake (`caffeinate`). The others - lint, types, unit tests, build,
   `check:dist`, Semgrep, and the `@quick` layout checks in Chromium, Firefox and
   WebKit - run on the push, and nothing reaches npm before they are green;
   `pnpm check:affected` runs the quick ones first.
   Wait for parallel suites to end, and free ports 4173-4179 first. A test that
   times out on a busy machine is rerun alone.
   When the table's XLSX writer changed since the last release, the maintainer
   also opens one file from the table demo's "An Excel file" example in Excel
   (desktop), Numbers, LibreOffice and Google Sheets, after looking at the demo
   by hand and before publishing: no repair prompt, and a date, a boolean, a
   leading-zero text and an umlaut intact. No test can do this.
   A layout check that fails there in one engine is run here with
   `ENGINES=firefox,webkit pnpm test:visual:quick <package>` (Firefox in the
   Playwright Linux container where it does not start on the machine).
4. Push to `main`. The run is under *Actions → Publish*; if one publish fails,
   the rest of that run stops, and the next push — or *Run workflow* on the
   same page — publishes what is still missing.
5. For a release candidate of a package that has no released version yet, move
   `latest` along:
   ```bash
   npm dist-tag add @umriss-ui/charts@0.3.0-rc.1 latest
   ```

### A package's first version

A package that does not stand on npm yet cannot be given a Trusted Publisher,
so its first version is published by hand before it reaches `main`, the
publisher is set up, and the package is added to the list in `publish.yml`;
its first tag is set by hand as well:

```bash
pnpm --filter @umriss-ui/<package> publish
git tag <dir>-v<version> && git push origin <dir>-v<version>
```

Promoting a release candidate that already stands on the registry to `latest`
without publishing again:

```bash
npm dist-tag add @umriss-ui/charts@0.3.0 latest
```

A version that went out wrong is deprecated, not unpublished — a published
number can never be used again:

```bash
npm deprecate @umriss-ui/core@0.2.0 "Broken build, use 0.2.1"
```
