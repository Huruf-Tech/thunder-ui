import type { TAuthOverride } from "@/core/types"

//! A glob rather than an `import`, because `generate:app --forceSync` replaces
//! `src/core/` only. A project created before this extension point existed has
//! no `src/overrides/auth.tsx`, and a static import of it would break its build.
//! A glob that matches nothing is simply empty.
const modules = import.meta.glob<{ auth?: TAuthOverride }>(
  "/src/overrides/auth.{ts,tsx}",
  { eager: true }
)

/** The project's own auth UI, or an empty object when it registers none. */
export const authOverride: TAuthOverride = Object.values(modules)[0]?.auth ?? {}

/** The screen a signed-out visitor gets when the URL names no other. */
export const DEFAULT_AUTH_SCREEN = "sign-in"

export function getAuthScreen(name: string | null) {
  const { screens } = authOverride

  //! `name` comes from the URL, so only own keys count: a plain lookup would
  //! resolve `?auth=constructor` to `Object` and try to render it.
  if (!screens || !name || !Object.hasOwn(screens, name)) return

  return screens[name]
}
