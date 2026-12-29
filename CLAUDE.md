# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Thunder UI is a React 19 + Vite + Tailwind v4 dashboard boilerplate for Thunder Framework (a Deno backend). It reads backend schemas through a generated `thunder-sdk` and builds navigation, list pages and forms for every module at runtime. Capacitor builds the same code for Android and iOS.

[llms.txt](llms.txt) is the full reference (~1,800 lines: every override, the zod `.meta()` keys, JSON Schema support, layouts, env vars). Search it for the relevant section before working on one of those areas, and update it when you change documented behaviour.

## Commands

```bash
npm run dev           # dev server, exposed on the LAN (--host)
npm run build         # tsc -b + vite build with --base=/app, into www/
npm run build:mobile  # tsc -b + vite build --mode mobile + npx cap sync
npm run typecheck     # tsc -b
npm run lint          # eslint; 0 errors expected, warnings are a known backlog
npm run i18n:check    # fails on missing or untranslated en/ar keys
npm run format        # prettier over ALL ts/tsx, see Conventions
```

There is no test runner and there are no tests. Verify a change with `typecheck`, `lint` and `i18n:check`; they are independent, so run them in parallel.

## Ownership: `src/core/` vs everything else

This repository is the upstream source. Projects get a copy through `deno task generate:app`, and `--forceSync` later replaces their `src/core/` wholesale while leaving the rest alone. The README and llms.txt say "never edit `src/core/`"; that is addressed to those projects. Here, framework work does happen in `src/core/`. What follows from the split:

- A fix outside `src/core/` does not reach existing projects on sync. Put framework behaviour in core.
- `src/overrides/`, `src/App.tsx`, `src/index.css`, `src/locals/` and `src/components/` belong to the downstream developer. Leave the override registries empty here; defaults that ship go in core (e.g. `src/core/crud/builtins.ts`).
- Core gets synced onto projects with older files outside it and older SDKs. Do not make core depend on something new outside `src/core/`, and feature-detect newer SDK methods, as `useBranding` and `use()` (`iterate`) do. A new override file is read through `import.meta.glob`, as `src/core/auth/registry.ts` does, because older projects will not have it.
- The override contracts in `src/core/types.ts` are public API.

In a generated project (the app sits at `public/app/`) the opposite applies: never edit `src/core/`, build on `src/overrides/`.

## Architecture

**Boot order matters.** `src/main.tsx` awaits `initThunder()` before rendering. `App.tsx` imports `src/core/router.tsx` statically, but the SDK metadata it needs at module load comes from the installed package, not from a request. Changing a backend schema therefore has no effect until the SDK is regenerated (`deno task generate:sdk` in the backend project).

**Routes.** `src/core/router.tsx` turns SDK modules into `/:tenant/<group>/<module>` with `form`, `form/:id` and `:id` children, grouped by the backend router's `.group()` label. Entries in `src/overrides/routes.tsx` replace a generated route outright unless they set `merge: true`; the built-ins `overview`, `wallet` and `notifications` are always merged. Visibility combines `ThunderSDK.isPermitted` with `display`. All layouts render the same tree through `getNavRoutes()`.

**Auth and tenancy.** `src/core/protected.tsx` uses OIDC when `VITE_OAUTH_CLIENT_ID` is set and a cookie session otherwise. In session mode a signed-out visitor goes to the hosted `/auth` app, unless `src/overrides/auth.tsx` registers screens; those are picked by `?auth=<name>` and use the helpers in `src/core/auth`. The gate pushes `:tenant` into the SDK and loads permissions before rendering children. Auth callbacks must read the token through `userManager.getUser()`; a captured `auth.user` goes stale and logs users out.

**Schema to UI.** `fieldsFromModuleMetadata` (`src/core/crud/metadata.ts`) picks the insert, update or output schema, and `src/core/lib/jsonSchemaToFields.ts` converts it to `TField[]`. That one shape drives table columns, filters (`crud/filters/`, converted to and from Mongo queries) and form controls (`crud/form/`, on react-hook-form). Unknown schema keys pass through onto the field, which is how `fieldHint`, `group`, `ref` and `canFilter` work.

**Data fetching.** Use `use()` from `src/core/hooks/use.tsx` with a `ThunderSDK.useCaching(...)` handle: cached data renders first, then the fresh copy.
- `isLoading` means nothing to show yet; `isValidating` means cached data is showing while a refetch runs.
- Memoise the request passed in, or it refetches every render.
- The returned object is one stable, mutated reference. Depend on its fields, never on the object.

**List pages.** The table fetches the whole collection and pages client-side. Card views page server-side and fetch nothing until the card component calls `fetcher()`.

**Layouts.** `src/core/layouts/registry.ts` maps names to literal `() => import("...")` loaders so only the layout chosen by `VITE_APP_LAYOUT` is loaded. Project layouts of the same name win.

## Conventions

- **Toasts:** import `toast` from `@/core/lib/toast`, never the library. Only one toast shows at a time, so emit one per outcome and put detail in `description`. Server error messages are already toasted by the axios interceptor in `src/core/lib/thunder.ts`; do not toast them again.
- **Text:** wrap user-facing strings in `t("English text")` and add the key to both `src/core/locals/en` and `ar`. Keys used only through `t(variable)` also go in `DYNAMIC` in `scripts/i18n-check.mjs`.
- **RTL:** Arabic is fully supported, so use logical utilities (`ms-`, `pe-`, `border-e`, `start-`).
- **Styles:** colour tokens go in `src/index.css`, mechanics (keyframes, utilities, safe areas) in `src/core/styles/index.css`. Keep the `@source inline(...)` block in `src/index.css`: it generates grid classes that arrive from backend schemas at runtime.
- **Feature flags:** wallet, users and notifications sit behind `VITE_ENABLE_*` (`src/core/lib/features.ts`), all off by default. Lazy-load heavy optional pages; a flag alone does not keep them out of the bundle.
- **`//!` comments** record why non-obvious code is the way it is, often a past bug. Read them before changing the code beneath, and keep them accurate.
- **Formatting:** the style is Prettier's (no semicolons, double quotes, 2 spaces), but some files predate it. Format only the files you touch.
- **Committed on purpose:** `www/` (build output) and the `.env*` files are tracked. Do not gitignore or untrack them; llms.txt is out of date where it calls `www/` gitignored. Never edit `www/` by hand.
- `.agents/skills/` and `.claude/skills/` are identical copies; keep them in sync.
