# nf-ports

`nfp` gives each git worktree its own ports and a `.localhost` name through
[portless](https://portless.sh), keeps end-to-end tests pointed at that worktree, and writes
[T3 Code](https://t3.codes) project scripts into `t3.json`.

On branch `feat/search`, `nfp up` serves the front at `https://feat-search.myapp.localhost` and
the API at `https://feat-search.api.myapp.localhost`, while `main` keeps `https://myapp.localhost`.
Several worktrees run side by side without port clashes, over HTTPS, without admin rights.

## Install

```sh
npm install --save-dev nf-ports      # or: bun add -d nf-ports / pnpm add -D nf-ports
npx nf-ports init                    # adds "postinstall": "nfp sync" and nfp.json
npx nf-ports setup                   # once per machine: starts the proxy, trusts its CA
```

The package installs two equivalent commands, `nfp` and `nf-ports`. Run them through your
package manager:

| Installed with | Run                                     |
| -------------- | --------------------------------------- |
| npm            | `npx nf-ports <command>` or `npx nfp …` |
| Bun            | `bunx nfp <command>`                    |
| pnpm           | `pnpm exec nfp <command>`               |
| yarn           | `yarn nfp <command>`                    |

`npx nfp` only works when npm installed the package: after `bun add`, npx does not see Bun's
launchers and looks for a registry package called `nfp`, which is not this one. `npx nf-ports`
always resolves to this package. Inside `package.json` scripts, plain `nfp` works with every
package manager.

`nfp sync` then runs on every install, including the first install of a new worktree. It merges
the nfp scripts into `t3.json` and tells you when `nfp setup` is still needed. It never prompts,
never fails the install and does nothing when `CI` is set. It runs from your project's own
`postinstall`, so it works with npm, pnpm and Bun without allow-listing dependency scripts.

portless comes as a dependency; no global install is needed. Node 22.15 or later.

nf-ports wraps the portless CLI. portless is a Vercel Labs project under the Apache-2.0
license; nf-ports is not affiliated with it.

## Commands

```sh
nfp up [--print]                 # start every app; the first line is the front's branch URL
nfp url [app]                    # branch URL of an app (default: the front)
nfp e2e [--headed | --ui] [-- runner args]
nfp e2e --hidden[=env|desktop]   # no window on screen (see below)
nfp detect [--json]              # what nfp found: apps, dev commands, ports, e2e config
nfp t3 scripts [--dry-run] [--bin <cmd>] [--preview-url <url>]
nfp setup [--quiet]
nfp sync [--quiet]
nfp init
```

### `nfp up`

Finds the apps from `package.json#workspaces`, `pnpm-workspace.yaml` and the `apps` of
`nfp.json`, picks each one's `dev`, `start:dev`, `serve` or `start` script, tells fronts from
backs by framework, and starts each one with `portless run`. The branch becomes the subdomain
prefix.

Packages without one of those scripts, Procfile entries and apps with `"skip": true` are not
started; `nfp up` and `nfp up --print` list them with the reason, and `nfp detect` shows where
each app came from (workspace, root, `nfp.json` or Procfile).

- API-URL keys in a front's `.env*` (`VITE_API_URL`, `NEXT_PUBLIC_API_URL`, `BACKEND_URL`, …) get
  the first back's URL.
- Origin keys in a back's `.env*` (`CORS_ORIGIN`, `FRONTEND_URL`, `APP_URL`, `WEB_URL`, …) get the
  front's URL.
- A back that listens on `<NAME>_PORT` instead of `PORT` gets a port chosen by nfp.
- Node apps can call each other by name: nfp preloads a resolver for `*.localhost`.

### `nfp e2e`

Runs Playwright or Cypress against the running front of this worktree (start `nfp up` first).
It sets the `baseURL` variable the config reads, or, when `baseURL` is a literal or `webServer`
always starts, runs through a temporary wrapper config that overrides `baseURL` and drops
`webServer`.

`--hidden` sets `NFP_E2E_HIDDEN=1` and the app's own variable from `e2e.hiddenEnv`, so an
Electron app can keep its window off screen. Without one, or with `--hidden=desktop`, the run
happens on a hidden Windows desktop and its output is streamed back.

## `nfp.json`

Optional, at the repository root, for what detection cannot guess. `nfp init` adds the schema
for editor completion.

```json
{
  "$schema": "./node_modules/nf-ports/nfp.schema.json",
  "apps": {
    "client": { "role": "front", "env": { "BACKEND_PORT": "{port:core}" } },
    "tools/cli": { "skip": true },
    "services/core": {
      "name": "api.harbor",
      "role": "back",
      "portEnv": "CORE_PORT",
      "env": { "AUTH_CALLBACK_URL": "{url:front}/auth/callback", "RELEASE_LABEL": "{branch}" }
    }
  },
  "e2e": {
    "config": "playwright.config.ts",
    "hiddenEnv": "APP_E2E_HIDDEN_WINDOW",
    "env": { "API_URL": "{url:core}" }
  }
}
```

Keys under `apps` are directories relative to the repository root (`.` for the root). A
directory that is not a workspace becomes an app as soon as it is listed, so fronts in plain
folders need no `pnpm-workspace.yaml`. `"skip": true` leaves a workspace package out of `nfp up`.

`env` values take three templates:

- `{url:<ref>}`: the branch URL of an app.
- `{port:<ref>}`: the port nfp picked for an app in this run, for a front that needs a backend
  port number. The referenced app is started with that port, so each worktree keeps its own.
- `{branch}`: the current branch.

`<ref>` is an app name, package name, directory, `front` or `back`. `{port:<ref>}` only works in
`apps` env, since `nfp e2e` runs outside `nfp up`.

## Development

```sh
bun install
bun src/bin.ts detect test/fixtures/lumen-notes
bun run verify    # lint, typecheck, build, tests
```

Design notes and measurements: `docs/spike.md`.
