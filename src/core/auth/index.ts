/**
 * The building blocks for a project's own auth UI: sign-in and sign-up forms,
 * password reset, an account page. Register the components in
 * `src/overrides/auth.tsx`.
 */
import { useSearchParams } from "react-router"

import { use } from "@/core/hooks/use"
import { refreshThunder } from "@/core/lib/thunder"
import { DEFAULT_AUTH_SCREEN } from "./registry"

export class AuthError extends Error {
  status: number
  /** Better Auth's machine-readable code, e.g. `INVALID_EMAIL_OR_PASSWORD`. */
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)

    this.name = "AuthError"
    this.status = status
    this.code = code
  }
}

/**
 * Calls a Better Auth endpoint under `/auth/api`, e.g. `sign-in/email`.
 *
 * Sends a POST when there is a `body` and a GET otherwise. Throws `AuthError`
 * with the server's message on failure, and never raises a toast: a form wants
 * to show "wrong password" beside its fields, so that is left to the caller.
 */
export async function authRequest<T = unknown>(
  endpoint: string,
  options: {
    body?: Record<string, unknown>
    query?: Record<string, string>
    /** E.g. `X-2FA-CODE`, which registering a passkey may ask for. */
    headers?: Record<string, string>
    signal?: AbortSignal
  } = {}
): Promise<T> {
  const url = new URL(
    `/auth/api/${endpoint.replace(/^\//, "")}`,
    import.meta.env.VITE_API_BASE_URL || window.location.origin
  )

  for (const [key, value] of Object.entries(options.query ?? {})) {
    url.searchParams.set(key, value)
  }

  const response = await fetch(url, {
    method: options.body ? "POST" : "GET",
    //! `fetch` drops cookies on cross-origin requests by default, so with
    //! `VITE_API_BASE_URL` on another origin the session cookie was neither
    //! stored nor sent. The SDK's axios instance already opts in.
    credentials: "include",
    headers: {
      ...(options.body && { "Content-Type": "application/json" }),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new AuthError(
      data?.message || response.statusText || `HTTP ${response.status}`,
      response.status,
      data?.code
    )
  }

  return data as T
}

const withoutAuthParams = (params: URLSearchParams) => {
  const next = new URLSearchParams(params)

  //! `token` and `error` belong to the auth screen only while one is named. On
  //! any other URL they are the app's own parameters.
  if (next.has("auth")) {
    for (const key of ["auth", "token", "error"]) next.delete(key)
  }

  return next
}

/**
 * The page the visitor is heading for, without the auth screen's parameters.
 *
 * Pass it as `callbackURL` wherever signing in finishes on another page: magic
 * links, social providers, email verification.
 */
export function getReturnUrl() {
  const url = new URL(window.location.href)

  url.search = withoutAuthParams(url.searchParams).toString()

  return url.toString()
}

/**
 * Call once a session exists, i.e. after a successful sign-in or sign-up.
 *
 * Reloads onto the page the visitor originally asked for. The reload is what
 * guarantees nothing cached for a previous user survives, and mirrors
 * `useLogout()`.
 */
export async function completeSignIn() {
  await refreshThunder()

  window.history.replaceState(null, "", getReturnUrl())
  window.location.reload()
}

/**
 * The current auth screen and a way to move to another registered one.
 *
 * The name lives in `?auth=`, so the URL behind it stays the page the visitor
 * was heading for, and the browser's back button works between screens.
 */
export function useAuthScreen() {
  const [params, setParams] = useSearchParams()

  const open = (name: string) =>
    setParams((current) => {
      const next = withoutAuthParams(current)

      if (name !== DEFAULT_AUTH_SCREEN) next.set("auth", name)

      return next
    })

  return { screen: params.get("auth") ?? DEFAULT_AUTH_SCREEN, params, open }
}

const fetchCapabilities = ({ signal }: { signal?: AbortSignal }) =>
  authRequest<{ capabilities: string[]; placeholderEmailDomain?: string }>(
    "capabilities",
    { signal }
  )

/**
 * Which auth features the backend has switched on, e.g. `can("signup")`.
 *
 * Signup is often off, with users created by an admin instead, so a form should
 * ask before offering it. Everything reads as off until the answer arrives, and
 * stays off if it never does: a missing link beats one the server will refuse.
 */
export function useAuthCapabilities() {
  const { data, isLoading } = use(fetchCapabilities)

  return {
    isLoading,
    can: (capability: string) =>
      data?.capabilities?.includes(capability) ?? false,
    /**
     * Whether the backend invented this address for an account that signed up by
     * phone. Nothing can be delivered to it, so do not show or verify it.
     */
    isPlaceholderEmail: (email?: string | null) =>
      !!data?.placeholderEmailDomain &&
      !!email
        ?.toLowerCase()
        .endsWith(`@${data.placeholderEmailDomain.toLowerCase()}`),
  }
}

/** An absolute URL to a screen, for links in emails (`redirectTo`, `callbackURL`). */
export function authScreenUrl(name: string) {
  const url = new URL(import.meta.env.BASE_URL, window.location.origin)

  url.searchParams.set("auth", name)

  return url.toString()
}
