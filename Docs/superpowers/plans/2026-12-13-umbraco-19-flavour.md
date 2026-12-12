# Umbraco 19 Flavour Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a third package flavour, `19.x.y` for Umbraco 19 on `net11.0`, beside the unchanged `17.x.y` and `18.x.y` flavours.

**Architecture:** One project file per Umbraco major, sharing `Our.Umbraco.GMaps.props` from the same directory. `Our.Umbraco.GMaps.csproj` becomes the 19 flavour; today's 18 flavour moves verbatim to `Our.Umbraco.GMaps.V18.csproj`. `TargetFramework` moves from the shared props into each project file. `build.proj`'s `PackageFlavour` list stays the single major → project/site mapping.

**Tech Stack:** .NET 10 + .NET 11 SDKs, MSBuild, Umbraco CMS 17/18/19, xUnit, GitHub Actions, uSync.

**Spec:** `Docs/superpowers/specs/2026-12-13-umbraco-19-flavour-design.md`

## Global Constraints

- Umbraco 19 flavour: `Umbraco.Cms.Api.Management` `[19.0.0,20.0.0)`, `net11.0`, `<Version>19.0.0</Version>`, symbol `UMBRACO_19`, description `Google Maps with autocomplete property editor for Umbraco 19`.
- Umbraco 18 flavour: `[18.0.1,19.0.0)`, `net10.0`, version unchanged from the current `Our.Umbraco.GMaps.csproj`, `UMBRACO_18`.
- Umbraco 17 flavour: `[17.0.0,18.0.0)`, `net10.0`, version unchanged, `UMBRACO_17`.
- No `#if UMBRACO_19` anywhere. If one seems necessary, stop and raise it.
- The 17 and 18 nupkgs must contain the same file list as before this branch.
- Client bundle untouched; `@umbraco-cms/backoffice` dev dependency stays `^18.0.1`.
- No `global.json`.
- Local SDK: Homebrew's `dotnet` (10 only) is first on `PATH`. Prefix every command with `export PATH=/usr/local/share/dotnet:$PATH DOTNET_ROOT=/usr/local/share/dotnet;` and confirm `dotnet --list-sdks` shows `11.0.101`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **The 18 package silently changing** when its csproj moves (lost `InterceptorsNamespaces`, wrong TFM, wrong version) — Task 1 diffs the 17/18 nuspecs and file lists against a pre-change baseline.
2. **`obj/` collisions** between three projects in one directory — a stale `obj/Our.Umbraco.GMaps/project.assets.json` restored for `net10.0` would now belong to the `net11.0` project. Task 1 builds from a clean tree (`--clean`, plus deleting `Our.Umbraco.GMaps/obj` and `bin`).
3. **The V18 demo site still pointing at `Our.Umbraco.GMaps.csproj`** (now `net11.0`) from a `net10.0` site — NU1201 at restore. Task 1 repoints it and builds it with `--sites`.
4. **Tests passing on one TFM only** — Task 2 asserts both `net10.0` and `net11.0` test runs appear in the output.
5. **The client bundle hitting a symbol that moved in the 19 backoffice** — entry points exist, symbols are unverified. Task 3's click-through with the browser console open is the only check.

---

### Task 1: Split the 18 flavour out and make the default project 19

**Files:**
- Create: `Our.Umbraco.GMaps/Our.Umbraco.GMaps.V18.csproj`
- Modify: `Our.Umbraco.GMaps/Our.Umbraco.GMaps.csproj`, `Our.Umbraco.GMaps/Our.Umbraco.GMaps.V17.csproj`, `Our.Umbraco.GMaps/Our.Umbraco.GMaps.props`
- Modify: `build.proj` (`PackageFlavour` items), `build.sh` (`--major <17|18|19|all>` in usage), `build.ps1` (`-Major` help: `17, 18, 19, or all`)
- Modify: `Our.Umbraco.GMaps.slnx`, `Our.Umbraco.GMaps.Release.slnx` (add `Our.Umbraco.GMaps/Our.Umbraco.GMaps.V18.csproj` under `/Package/`)
- Modify: `Our.Umbraco.GMaps.UmbracoV18/Our.Umbraco.GMaps.UmbracoV18.csproj` (`ProjectReference` → `..\Our.Umbraco.GMaps\Our.Umbraco.GMaps.V18.csproj`)

**Interfaces:**
- Produces: `PackageFlavour` rows `17` → `Our.Umbraco.GMaps.V17.csproj` + `Our.Umbraco.GMaps.UmbracoV17/…csproj`; `18` → `Our.Umbraco.GMaps.V18.csproj` + `Our.Umbraco.GMaps.UmbracoV18/…csproj`; `19` → `Our.Umbraco.GMaps.csproj` + `Our.Umbraco.GMaps.UmbracoV19/Our.Umbraco.GMaps.UmbracoV19.csproj` (site created in Task 3). `PrintVersion -p:UmbracoMajors=19` → `19.0.0`.

- [ ] **Step 1: Capture the baseline** (before any edit, on this branch)

```bash
./build.sh --clean --output /private/tmp/claude-501/s/799295461562/scratchpad/baseline
for f in /private/tmp/claude-501/s/799295461562/scratchpad/baseline/*.nupkg; do unzip -Z1 "$f" | sort > "$f.files"; unzip -p "$f" '*.nuspec' > "$f.nuspec"; done
```
Expected: `Our.Umbraco.GMaps.17.*.nupkg` and `Our.Umbraco.GMaps.18.*.nupkg`, each with `.files` and `.nuspec` beside it.

- [ ] **Step 2: Make the edits listed under Files.** `V18.csproj` is today's `Our.Umbraco.GMaps.csproj` content verbatim plus `<TargetFramework>net10.0</TargetFramework>`, with its header comment saying it is the Umbraco 18 flavour (mirror `V17.csproj`'s comment). `Our.Umbraco.GMaps.csproj` takes the 19 values from Global Constraints plus `net11.0`, and keeps the `InterceptorsNamespaces` block. `V17.csproj` gains `<TargetFramework>net10.0</TargetFramework>`. `Our.Umbraco.GMaps.props` loses its `TargetFramework` line.

- [ ] **Step 3: Clean build all three flavours and the 17/18 sites**

```bash
rm -rf Our.Umbraco.GMaps/obj Our.Umbraco.GMaps/bin
./build.sh --clean --major 17 --major 18 --sites --output ./build-out
./build.sh --major 19 --no-client --output ./build-out
for m in 17 18 19; do dotnet msbuild build.proj -t:PrintVersion -p:UmbracoMajors=$m -nologo -v:m; done
```
Expected: three nupkgs in `build-out/` (17.x, 18.x, 19.0.0); `PrintVersion` prints the 17 version, the 18 version, `19.0.0`. (The 19 site does not exist yet, so `--sites` is not used for 19 here.)

- [ ] **Step 4: Compare against the baseline**

For the 17 and 18 nupkgs: `diff` the sorted file list with the baseline `.files` (expected: identical) and `diff` the nuspec with the baseline `.nuspec` (expected: identical — same version, same `net10.0` group, same range). For 19: the nuspec has `<group targetFramework="net11.0">` and `Umbraco.Cms.Api.Management` `version="[19.0.0, 20.0.0)"`, and the file list matches 18's with `lib/net10.0/` replaced by `lib/net11.0/`.

- [ ] **Step 5: Commit**

```bash
git add Our.Umbraco.GMaps/*.csproj Our.Umbraco.GMaps/Our.Umbraco.GMaps.props build.proj build.sh build.ps1 *.slnx Our.Umbraco.GMaps.UmbracoV18/Our.Umbraco.GMaps.UmbracoV18.csproj
git commit -m "feat(build): add the Umbraco 19 flavour on net11.0; move 18 to V18.csproj"
```

### Task 2: Run the unit tests against 18 and 19

**Files:**
- Modify: `Our.Umbraco.GMaps.Tests/Our.Umbraco.GMaps.Tests.csproj`

**Interfaces:**
- Consumes: `Our.Umbraco.GMaps.V18.csproj` (`net10.0`), `Our.Umbraco.GMaps.csproj` (`net11.0`) from Task 1.

- [ ] **Step 1: Change the test project** to `<TargetFrameworks>net10.0;net11.0</TargetFrameworks>`, replacing the single `ProjectReference` with two conditioned on `'$(TargetFramework)'`: `net10.0` → `..\Our.Umbraco.GMaps\Our.Umbraco.GMaps.V18.csproj`, `net11.0` → `..\Our.Umbraco.GMaps\Our.Umbraco.GMaps.csproj`.

- [ ] **Step 2: Run the tests**

Run: `dotnet test Our.Umbraco.GMaps.Tests`
Expected: two `Passed!` lines, one `(net10.0)` and one `(net11.0)`, each with the same total (83 at time of writing) and `Failed: 0`. If a test package does not support `net11.0`, bump that package only and note it in the commit.

- [ ] **Step 3: Commit**

```bash
git add Our.Umbraco.GMaps.Tests/Our.Umbraco.GMaps.Tests.csproj
git commit -m "test: run the unit tests against Umbraco 18 and 19"
```

### Task 3: Umbraco 19 demo site

**Files:**
- Create: `Our.Umbraco.GMaps.UmbracoV19/` — copy the tracked files of `Our.Umbraco.GMaps.UmbracoV18/` (`git ls-files`), renaming the csproj to `Our.Umbraco.GMaps.UmbracoV19.csproj` and `uSync/v18` to `uSync/v19`.
- Modify: `Our.Umbraco.GMaps.slnx` (add the site under `/Demo Sites/`), `.gitignore` (add the three V19 lines matching the V18 block: `umbraco/Data`, `appsettings-schema.*`, `umbraco-package-schema.json`)

**Interfaces:**
- Consumes: `Our.Umbraco.GMaps.csproj` (19) from Task 1; the `PackageFlavour` 19 row already points at this site's path.

- [ ] **Step 1: Create the site.** In the csproj: `net11.0`; `Umbraco.Cms` and `Umbraco.Cms.DevelopmentMode.Backoffice` `19.0.0`; `uSync` `19.0.1`; `ProjectReference` → `..\Our.Umbraco.GMaps\Our.Umbraco.GMaps.csproj`; keep the same `UserSecretsId` (`e6499993-aa6e-4c3d-a1a8-148370a80325`). In `Properties/launchSettings.json`: `http://localhost:17894` and `https://localhost:44327;http://localhost:17894`. In `appsettings.json`: a new `Umbraco:CMS:Global:Id` GUID. Fix any `UmbracoV18` namespace or text left in `Program.cs`, `Controllers/`, `Views/_ViewImports.cshtml`. If uSync 19 reads a folder other than `uSync/v19` (check `usync.config` / uSync's default), follow uSync.

- [ ] **Step 2: Build every flavour with its site**

Run: `./build.sh --sites --output ./build-out`, then `cd Our.Umbraco.GMaps/Client && npm test`
Expected: build succeeds with three nupkgs and three sites; client tests pass (320 at time of writing).

- [ ] **Step 3: Run the site and click through** (see the run-demo-sites memory: use the launch profile, not `--no-launch-profile`, so user secrets and the Maps API key load)

Run: `dotnet run --project Our.Umbraco.GMaps.UmbracoV19 --launch-profile <the https profile name in launchSettings.json>`
Expected: unattended install completes, uSync imports, backoffice loads at `https://localhost:44327/umbraco`. With the browser console open: a Single Marker property and a Multi Marker property load, a pin can be placed, the document saves and reloads with the same value and **no "discard changes" prompt** on navigate-away; the GMaps data type configuration opens and the default-location picker map loads. No console errors from `App_Plugins/Our.Umbraco.GMaps`. The front-end `Test` and `MultiMapTests` views render maps.

- [ ] **Step 4: Commit**

```bash
git add Our.Umbraco.GMaps.UmbracoV19 Our.Umbraco.GMaps.slnx .gitignore
git commit -m "feat(demo): add the Umbraco 19 demo site"
```

### Task 4: CI builds, tests and releases all three

**Files:**
- Modify: `.github/workflows/build.yml`, `.github/workflows/release.yml`

- [ ] **Step 1: Edit both workflows.** `umbraco-major: ['17', '18', '19']`. Replace the `dotnet-version` matrix dimension with a fixed multi-line `dotnet-version` input to `actions/setup-dotnet@v6`:
```yaml
        dotnet-version: |
          10.x
          11.x
```
and drop `${{ matrix.dotnet-version }}` from the step name. Leave the client test step on the `'18'` leg. In `build.yml`, add a step after "Test backoffice client", on the `'19'` leg only: `dotnet test Our.Umbraco.GMaps.Tests -c Release` (runs both TFMs once).

- [ ] **Step 2: Validate**

Run: `python3 -c "import yaml,sys;[yaml.safe_load(open(f)) for f in sys.argv[1:]]" .github/workflows/build.yml .github/workflows/release.yml` (expected: no output), then after pushing the branch, the PR's CI run shows three green `build` legs (17, 18, 19), and the 19 leg's log shows both `Passed!` test lines.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/build.yml .github/workflows/release.yml
git commit -m "ci: build, test and release the Umbraco 19 flavour"
```

### Task 5: Documentation and change log

**Files:**
- Modify: `Docs/multi-version-support.md`, `README.md`, `README.nuget.md`, `CONTRIBUTING.md`, `Docs/Change-Log.md`

- [ ] **Step 1: Edit the docs.**
  - `multi-version-support.md`: title "Supporting Umbraco 17, 18 and 19 from one codebase"; add 19 to the version table (`19.x.y`, `[19.0.0,20.0.0)`); replace "Umbraco 17 and 18 both run on `net10.0`…" with the 17/18 `net10.0`, 19 `net11.0` reality — still one project per major because one project packs one version stream; file table gets three project rows and notes the props no longer holds `TargetFramework`; demo-site table gets V19; "The only version-conditional code" and "client bundle" sections say "17, 18 and 19"; "Adding the next major" step 1 adds "and set its `TargetFramework`", and step 3 adds "and the new major's SDK to `setup-dotnet`" plus "and the test project's `TargetFrameworks` / conditional reference".
  - `README.md`: an `Umbraco 19` badge column first (`filter=v19.*`, `label=Umbraco%2019`), `19 | 19.x` row on top of the version table, prose "Umbraco 17, 18 and 19 … all three package flavours", link text "Supporting Umbraco 17, 18 and 19" (both occurrences).
  - `README.nuget.md`: `19 | 19.x` row; "Umbraco 17, 18 and 19 are maintained in parallel, so fixes and features reach all three."
  - `CONTRIBUTING.md`: list `Our.Umbraco.GMaps.UmbracoV19/` with the other sites; examples may stay on 18.
  - `Change-Log.md`: a new top entry `## 19.0.0 — unreleased` — "Supports Umbraco 19 (`net11.0`). Same features and fixes as 17.3.2 / 18.2.2; install `19.x` on Umbraco 19 sites."

- [ ] **Step 2: Check links and leftovers**

Run: `grep -rn "17 and 18\|17 and Umbraco 18\|both flavours\|both majors" README.md README.nuget.md CONTRIBUTING.md Docs/multi-version-support.md`
Expected: no hits that should now say three (remaining ones must be deliberately about 17/18 only, e.g. the `net10.0` sentence).

- [ ] **Step 3: Commit**

```bash
git add Docs/multi-version-support.md README.md README.nuget.md CONTRIBUTING.md Docs/Change-Log.md
git commit -m "docs: document the Umbraco 19 flavour"
```
