# Umbraco 19 flavour — design

## Intent

Umbraco 19.0.0 is released. Ship a third package flavour, `19.x.y`, from the same commit as the
`17.x.y` and `18.x.y` flavours. All three majors stay supported: every fix and feature keeps
reaching every one of them.

## What is different about 19

Umbraco 19 targets **`net11.0`**; 17 and 18 target `net10.0`. The shared
`Our.Umbraco.GMaps.props` hard-codes `<TargetFramework>net10.0</TargetFramework>`, so the target
framework has to become per-flavour.

Recon (scratch build, not in the repo):

* The package's C# builds against `Umbraco.Cms.Api.Management` `[19.0.0,20.0.0)` on `net11.0`
  with no source changes. The existing `#if !UMBRACO_17` branch in `Composing/Composer.cs` (the
  `Microsoft.AspNetCore.OpenApi` registration) already applies to 19.
* Every `@umbraco-cms/backoffice/*` entry point the client imports exists in 19.0.0. Individual
  symbols are not verified; the demo site click-through covers that.
* uSync 19.0.1 is available for the demo site.

## Goals

* A `19.x.y` package depending on `Umbraco.Cms.Api.Management [19.0.0,20.0.0)`, built for
  `net11.0`, starting at `19.0.0`.
* The `17.x.y` and `18.x.y` packages unchanged in content, target framework and dependency range.
* CI builds and packs all three; the release workflow publishes and tags all three.
* Unit tests run against both 18 (`net10.0`) and 19 (`net11.0`).
* A demo site for 19.

## Non-goals

* Releasing 19.0.0. That is a separate release PR to `master`, after this merges to `develop`.
* Forking the client bundle, or bumping its `@umbraco-cms/backoffice` dev dependency (stays `^18.0.1`).
* Running the unit tests against 17 (they do not today either).
* Adding a `global.json`.

## Anti-goals

* A `#if UMBRACO_19`. The code compiles unchanged; if something turns up that needs one, stop and
  find an approach that works on every major, as `multi-version-support.md` asks.
* Any change to what the 17 or 18 nupkg contains.

## Approaches

* **A. The documented recipe (chosen).** `Our.Umbraco.GMaps.csproj` becomes the 19 flavour; the
  current 18 flavour moves to `Our.Umbraco.GMaps.V18.csproj` beside `V17`. Smallest change,
  matches the convention already written down. Costs a file move each time a major is added.
* **B. Suffix every major** (`V17`/`V18`/`V19`, no unsuffixed project). Adding a major only adds a
  file afterwards, but a larger diff now and a rewrite of the documented convention. Not chosen.
* **Multi-targeting 18 and 19 in one project — ruled out.** One project packs one version, which
  would collapse the per-major version streams (`18.x.y` / `19.x.y`) and per-flavour release tags.

## The design

**Package projects** (`Our.Umbraco.GMaps/`)

* `Our.Umbraco.GMaps.V18.csproj` — new; today's `Our.Umbraco.GMaps.csproj` content verbatim
  (`[18.0.1,19.0.0)`, current 18 version, `UMBRACO_18`, `InterceptorsNamespaces`), plus
  `<TargetFramework>net10.0</TargetFramework>`.
* `Our.Umbraco.GMaps.csproj` — becomes 19: `[19.0.0,20.0.0)`, `<Version>19.0.0</Version>`,
  description "…for Umbraco 19", `UMBRACO_19`, `net11.0`, keeps `InterceptorsNamespaces`.
* `Our.Umbraco.GMaps.V17.csproj` — gains `<TargetFramework>net10.0</TargetFramework>`.
* `Our.Umbraco.GMaps.props` — loses `TargetFramework`. `Directory.Build.props` is unchanged: it
  already splits `obj/` and `bin/` by project name.

**Build** — `build.proj` `PackageFlavour`: 17 → `V17` + V17 site, 18 → `V18` + V18 site,
19 → `Our.Umbraco.GMaps.csproj` + V19 site.

**Solutions** — `Our.Umbraco.GMaps.slnx` and `Our.Umbraco.GMaps.Release.slnx` add `V18.csproj`;
the dev solution adds the V19 demo site.

**Tests** — `Our.Umbraco.GMaps.Tests` multi-targets `net10.0;net11.0`, with a conditional
`ProjectReference`: `net10.0` → `V18.csproj`, `net11.0` → `Our.Umbraco.GMaps.csproj`.

**CI** — both workflows: `umbraco-major: ['17', '18', '19']`; `setup-dotnet` installs `10.x` and
`11.x` on every job (the test project needs both, and it keeps the matrix uniform).

**Demo sites**

* `Our.Umbraco.GMaps.UmbracoV18` — its `ProjectReference` moves to `V18.csproj`.
* `Our.Umbraco.GMaps.UmbracoV19` — new, copied from V18: `net11.0`, `Umbraco.Cms` and
  `Umbraco.Cms.DevelopmentMode.Backoffice` `19.0.0`, uSync `19.0.1`, references
  `Our.Umbraco.GMaps.csproj`. Same `UserSecretsId` as V17/V18 so the Maps API key carries over.
  Ports `17894` / `44327`. uSync config copied from `uSync/v18` to `uSync/v19`.

**Docs** — `multi-version-support.md` (title, version tables, a per-project target framework
line, and the "Adding the next major" recipe gains "set its `TargetFramework`"); `README.md`
(Umbraco 19 badge column, version table, wording); `README.nuget.md`; `CONTRIBUTING.md`;
`Docs/Change-Log.md` gets a `19.0.0 — unreleased` entry. The wiki mirror is updated when 19.0.0
is released.

## Done when

* `./build.sh` produces three nupkgs; each nuspec shows the expected target framework and
  Umbraco range (17: `net10.0` `[17.0.0,18.0.0)`; 18: `net10.0` `[18.0.1,19.0.0)`;
  19: `net11.0` `[19.0.0,20.0.0)`), and the 17 and 18 packages list the same files as before.
* `dotnet test` passes on both `net10.0` and `net11.0`.
* `npm test` in the client passes.
* The V19 demo site runs; the Single Marker and Multi Marker editors and the data type
  configuration (including the default-location picker) load and save without console errors.

## Left to the builder

* Exact wording of the doc and README edits.
* Whether the client test job in CI stays on the 18 matrix leg (default: leave it).

## Environment note

The .NET 11 SDK is installed under `/usr/local/share/dotnet`; Homebrew's `dotnet` (10.0.401
only) is first on `PATH`. Use `/usr/local/share/dotnet/dotnet` (or fix `PATH`) when building.
