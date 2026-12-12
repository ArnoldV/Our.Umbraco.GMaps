# Supporting Umbraco 17, 18 and 19 from one codebase

`Our.Umbraco.GMaps` ships one NuGet flavour per supported Umbraco major, all built from the same
commit on the same branch. There is no `dev/v17` branch to cherry-pick into: every fix and feature
reaches every major as soon as it is merged.

| Umbraco | Package versions | Umbraco dependency | Target framework |
| ------- | ---------------- | ------------------ | ---------------- |
| 17      | `17.x.y`         | `[17.0.0,18.0.0)`  | `net10.0`        |
| 18      | `18.x.y`         | `[18.0.1,19.0.0)`  | `net10.0`        |
| 19      | `19.x.y`         | `[19.0.0,20.0.0)`  | `net11.0`        |

The bounded upper bound matters: it stops NuGet offering an `18.x` package to an Umbraco 17 site
and vice versa.

## How the flavours are selected

Each major has its own version stream (`18.x.y` beside `19.x.y`) and its own release tag, and one
project packs one version. So this cannot be a `TargetFrameworks` dimension — not even for 18 and
19, which do differ by target framework — because a multi-targeted project would force them to
share a version. It also cannot be an MSBuild property on a single project, because **a project
path has exactly one `obj/project.assets.json`** — one project cannot restore two different
dependency graphs. NuGet honours only `SetTargetFramework` among the per-`ProjectReference`
dimensions; both `AdditionalProperties` and `SetPlatform` are ignored during restore.

So each major gets its own project file, and everything they share lives in a props file:

| File | Contents |
| ---- | -------- |
| `Our.Umbraco.GMaps/Our.Umbraco.GMaps.props` | everything common: assembly and package identity, package metadata, item groups |
| `Our.Umbraco.GMaps/Our.Umbraco.GMaps.csproj` | Umbraco 19: target framework, dependency range, version, description, `UMBRACO_19` |
| `Our.Umbraco.GMaps/Our.Umbraco.GMaps.V18.csproj` | Umbraco 18: target framework, dependency range, version, description, `UMBRACO_18` |
| `Our.Umbraco.GMaps/Our.Umbraco.GMaps.V17.csproj` | Umbraco 17: target framework, dependency range, version, description, `UMBRACO_17` |

The target framework is set per project rather than in the props file because Umbraco 19 moved to
.NET 11 while 17 and 18 stay on .NET 10. Building needs both the .NET 10 and .NET 11 SDKs.

All three project files sit in the **same directory**, and that is not a matter of taste. Static web
asset discovery is hardcoded to `ContentRoot="$(MSBuildProjectDirectory)\wwwroot\"` with
`RelativePathPattern="wwwroot/**"`, so a project in its own folder with linked source would ship no
`App_Plugins` assets. Sharing the directory means every project globs the real source and the real
`wwwroot` naturally.

The cost of sharing a directory is that `obj/` and `bin/` would collide, so
`Our.Umbraco.GMaps/Directory.Build.props` gives each project its own — set there rather than in the
project files because the SDK defaults those paths before the project body is evaluated — and
excludes `obj/**;bin/**` from the default globs so no project picks up another's generated
sources.

All three projects produce the same `AssemblyName` and `PackageId`; only the version stream differs.

## Building

[`build.proj`](../build.proj) holds the build logic — client bundle, then build and pack each
flavour into `build-out/`. [`build.sh`](../build.sh) and [`build.ps1`](../build.ps1) are thin
wrappers that translate friendly flags into its properties, so there is one implementation to
change rather than one per platform. CI calls `build.sh`.

```bash
./build.sh                      # client + every supported major
./build.sh --major 17           # one flavour
./build.sh --sites              # also build the demo site for each major
./build.sh --help               # all options
```

```powershell
./build.ps1                     # the same, on Windows
./build.ps1 -Major 17 -Sites
```

Either wrapper passes unrecognised arguments through to MSBuild, and `build.proj` can be driven
directly:

```bash
dotnet msbuild build.proj -p:UmbracoMajors=17 -p:BuildSites=true
dotnet msbuild build.proj -t:Help          # the full property list
```

`build.proj`'s `PackageFlavour` item list is the single place that maps a major to its project file
and demo site. Building a flavour by hand is just its project file:

```bash
dotnet pack Our.Umbraco.GMaps/Our.Umbraco.GMaps.V17.csproj -c Release
```

The node and npm versions the client needs are declared once, in `Client/package.json`'s `engines`
block, and enforced by npm itself via `Client/.npmrc` (`engine-strict=true`) — not re-checked in
the build scripts.

## Testing

The unit tests run against Umbraco 19 and Umbraco 18, one test project each:

| Test project | Target framework | References |
| ------------ | ---------------- | ---------- |
| `Our.Umbraco.GMaps.Tests` | `net11.0` | `Our.Umbraco.GMaps.csproj` (19) |
| `Our.Umbraco.GMaps.Tests.V18` | `net10.0` | `Our.Umbraco.GMaps.V18.csproj` (18) |

A single multi-targeted test project cannot do both: NuGet keys project references by `PackageId`,
and every flavour is `Our.Umbraco.GMaps`, so restore keeps only one of them. The test sources live
in `Our.Umbraco.GMaps.Tests`; `Our.Umbraco.GMaps.Tests.V18` compiles the same files by link, so a
new test goes in `Our.Umbraco.GMaps.Tests` and runs against both. Shared settings and package
references live in `Our.Umbraco.GMaps.Tests/Our.Umbraco.GMaps.Tests.props`. Umbraco 17 shares
`net10.0` and every line of code with 18, so it is not tested separately.

```bash
dotnet test Our.Umbraco.GMaps.Tests        # Umbraco 19
dotnet test Our.Umbraco.GMaps.Tests.V18    # Umbraco 18
```

## The only version-conditional code

`Composing/Composer.cs` — registering the package's Management API OpenAPI document is the single
place the majors diverge. Umbraco 17 describes the Management API with Swashbuckle
(`IConfigureOptions<SwaggerGenOptions>`); Umbraco 18 replaced it with `Microsoft.AspNetCore.OpenApi`
and `builder.AddBackOfficeOpenApiDocument(...)`, and 19 keeps that. The code tests `UMBRACO_17`
only, so 18 and 19 share the newer path. The two Swashbuckle support classes in `Configuration/`
are wrapped whole in `#if UMBRACO_17`.

Everything else — property editor, value converter, migrations, controller, configuration — compiles
unchanged against all three. **Keep it that way**: if a change needs a second `#if`, prefer an
approach that works on every major.

## The client bundle is built once

The backoffice bundle serves every major. Every `@umbraco-cms/backoffice/*` entry point it imports
exists in 17, 18 and 19, and `@umbraco/*` is externalised in `vite.config.ts`, so the bundle
resolves against whichever backoffice it is installed into. Do not fork the client. If a change
needs an API that only exists in a newer major, feature-detect at runtime rather than shipping two
bundles.

## Demo sites

Three demo sites, one per major, all in `Our.Umbraco.GMaps.slnx`. Each references the package
project file for its own Umbraco version, so it needs no properties and no separate solution —
open the solution and run any of them. They share one user-secrets ID, so a Google Maps API key set
once with `dotnet user-secrets` serves all three:

| Demo site | References | URLs |
| --------- | ---------- | ---- |
| `Our.Umbraco.GMaps.UmbracoV17` | `Our.Umbraco.GMaps.V17.csproj` | `https://localhost:44325` |
| `Our.Umbraco.GMaps.UmbracoV18` | `Our.Umbraco.GMaps.V18.csproj` | `https://localhost:44326` |
| `Our.Umbraco.GMaps.UmbracoV19` | `Our.Umbraco.GMaps.csproj` | `https://localhost:44327` |

If the key is restricted by HTTP referrer, it needs each site's URL allowed.

```bash
dotnet run --project Our.Umbraco.GMaps.UmbracoV17
dotnet run --project Our.Umbraco.GMaps.UmbracoV18
dotnet run --project Our.Umbraco.GMaps.UmbracoV19
```

## Adding the next major

1. Copy `Our.Umbraco.GMaps.csproj` to `Our.Umbraco.GMaps.V<old>.csproj` if the current default is
   becoming the older flavour, then point the default project at the new major's target framework,
   dependency range, version, description and `UMBRACO_<n>` symbol.
2. Add a `PackageFlavour` row to `build.proj` mapping the major to its project file and demo site,
   and add any new project file to both solutions.
3. Add the major to the `umbraco-major` matrix in both workflows, and its .NET SDK to `setup-dotnet`
   if it is a new one.
4. Point the tests at it: `Our.Umbraco.GMaps.Tests` follows the default project; if the old default
   has its own target framework, give it a `Our.Umbraco.GMaps.Tests.V<old>` project modelled on
   `Our.Umbraco.GMaps.Tests.V18`, and run it in the `Test package` step of `build.yml`.
5. Add a demo site for it, referencing the matching project file, on its own ports.

Dropping a major is the same list in reverse: remove its project file, its `PackageFlavour` row,
its matrix entry, any test project of its own and its demo site. Neither wrapper script needs
touching either way.
