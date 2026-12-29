import type { TAuthOverride } from "@/core/types"

/**
 * Your own login, signup and account UI, in place of the hosted `/auth` app.
 * Leave it empty to keep redirecting there.
 *
 * `screens` replaces the signed-out page when the app uses cookie sessions
 * (`VITE_OAUTH_CLIENT_ID` is empty). Once a `sign-in` screen is registered the
 * redirect is gone. Add as many others as you need under any name, and move
 * between them with `useAuthScreen().open("sign-up")`.
 *
 * Only `sign-in` is required: leave `sign-up` out when users are created by an
 * admin.
 *
 * `Account` is served at `/:tenant/account` and is what the "Account" menu item
 * opens.
 *
 * `Members` is served at `/:tenant/members` and is what "Members" in the tenant
 * picker opens.
 *
 * `@/core/auth` has the helpers these components need: `authRequest`,
 * `completeSignIn`, `useAuthScreen`, `useAuthCapabilities`, `authScreenUrl`,
 * `getReturnUrl`. See "Custom auth UI" in llms.txt for working examples.
 */
export const auth: TAuthOverride = {
  // screens: {
  //   "sign-in": SignIn,
  //   "sign-up": SignUp,
  //   "reset-password": ResetPassword,
  // },
  // Account: AccountPage,
  // Members: MembersPage,
}
