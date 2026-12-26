# Changelog

**Last updated:** 2026-12-26

All notable changes to **LuckySeva** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Sections are headed by the date they were written (`## YYYY-MM-DD`), newest first. The
`Last updated` line is bumped by hand when a new dated section is added.

## 2026-12-26

### Changed

- Make high and critical npm, Python, and Deno dependency audit findings fail CI instead of being silently ignored.

## 2026-12-25

### Changed

- Give service and professional details a two-column laptop layout and keep booking actions within reach on phones.
- Show full professional names, fee breakdowns and a selectable automatic match during booking.
- Compact the Customer and Partner home screens and move mobile Admin navigation into a menu.

### Fixed

- Block booking acceptance and rescheduling when the Partner already has an active job at the same date and time. Treat equivalent 12-hour and 24-hour times as the same slot.
- Keep a declined request unassigned if the same Partner tries to accept it concurrently.
- Normalize appointment times on booking and rescheduling so equivalent time labels cannot bypass slot conflicts.
- Prevent declines from reopening a booking once the Partner is on the way or has started work.
- Hide customer phone numbers until the Partner accepts a request, including direct invitations. Keep numbers hidden on cancelled bookings.
- Renew the acceptance window when a customer reschedules an expired request, even before the system marks it as expired.
- Clear the old map pin when a customer changes a saved address without providing new coordinates.

### Deployment

- Resolve existing [appointment conflicts](docs/DATABASE.md#provider-appointment-conflicts) and apply `20261225120000_booking_slot_and_decline.sql` followed by `20261225143000_atomic_provider_accept.sql` before deploying the API.

## 2026-12-21

### Fixed

- Clear persisted admin authentication and the shared API token when logging out from the Admin sidebar, even if push unregistration fails.

- Keep Partner dashboard keyboard navigation in the same order as the stacked sections.
- Align Partner pages with Customer laptop margins, highlight request payouts, show booking progress and group profile settings.
- Align customer laptop pages, headers and booking actions with the home page margins.
- Show Hindi action and progress labels on Partner booking details when Hindi is selected.
- Add a retry action when a temporary failure prevents an invoice from loading.
- Reduced excess side margins on laptop screens and aligned the customer landing page, home screen and navigation. (#330)
- Let customers retry failed nearby-professional searches and distinguish outages from empty results.
- Keep keyboard focus on visible controls when opening or closing the support chat.
- Clarify when a Partner booking request is awaiting the Partner’s response.

## 2026-12-20

### Added
- Add shared Customer and Partner design tokens, loading skeletons and Storybook examples with language and theme controls.
- Add illustrations for all 15 home service categories and a seven-day earnings chart to the Partner dashboard.
- Add Playwright coverage for English and Hindi layouts, navigation, loading failures, category images and booking actions across phone, tablet and laptop widths.

### Changed
- Refresh Customer Home, service discovery, booking, tracking and profile layouts. Show upcoming bookings alongside the catalog on larger screens.
- Bring Partner availability, active jobs, incoming requests and earnings into a responsive dashboard.
- Extend Hindi labels and date formatting across notifications, invoices, job offers and the assistant.

### Fixed
- Use the current mobile web login layout in both Customer and Partner apps, keeping the back button and language switch together with the form.
- Report failed Render keepalive checks in GitHub Actions instead of marking the workflow successful.
- Keep long service names and booking actions readable by wrapping titles and arranging actions in two columns.
- Prevent the assistant launcher from covering controls on small screens and keep Partner application forms within narrow viewports.
- Make admin booking status filters accessible by keyboard, screen reader and touch.
- Remove duplicate search field outlines while retaining keyboard focus indicators.
- Offer booking support when customer live tracking is unavailable.
- Respect the left and right display cutouts on Customer and Partner sign-in screens.
- Keep unsaved admin profile edits available for retry and show which update failed.
- Show a retryable error when marking all Customer or Partner notifications as read fails.
- Keep the Admin Add Provider form open when creation fails so admins can retry without re-entering details.

## 2026-12-19

### Fixed
- Prevent customer and admin theme providers from crashing when browser storage is unavailable, while keeping theme switching functional.

### Changed
- Update FastAPI, OpenTelemetry, Supabase, and Ruff while keeping HTTPX compatible with Supabase.
- Document 20-minute JWT sessions, admin password handling and proxy-aware sign-in limits, and phone OTP verification without SMS.
- Upgrade the mobile apps to Capacitor 9, use Node 24 in CI, and raise the iOS minimum version to 16.
- Improve the Customer and Partner layouts on laptop screens, including navigation, sign-in, and the main workspaces.
- Add a saved English and Hindi language preference for the Customer and Partner apps.
- Add a dedicated Search tab to Customer navigation on desktop and mobile, and align search controls across screen sizes.

## 2026-12-17

### Fixed
- Keep customer booking details and status updates available when live location is slow or unavailable.
- Keep all partner booking filters visible and show only the bookings matching the selected status.
- Show an error and keep address actions available when removing a saved address or setting it as default fails.
- Let customers open saved professional profiles with the keyboard.
- Show paid booking value in the admin dashboard and bookings table without counting cash due or refunded amounts.

### Changed
- Document human commit attribution for Codex and Copilot in this repository.
- Group historical Codex and Copilot commits under the repository owner in contributor reports that support mailmap. Preserve individual human contributor credit.

## 2026-12-16

### Fixed
- Keep keyboard focus inside the partner withdrawal dialog and return it to Withdraw when closing.
- Preserve paise in the partner withdrawal form and the amount sent for transfer.
- Announce partner verification errors and associate them with the OTP fields.
- Show Retry when Favourite Professionals cannot load without showing a false empty list.
- Let admins retry a failed Notifications load and keep results matched to the selected filter.

### Security
- Restrict booking records, provider declines and live tracking to backend access.
- Restrict support messages, notifications, and push delivery tables to backend access.
- Restrict direct database access to customer profiles and saved addresses to the backend service role.
- Restrict direct database access to payment, refund, and payout records to the backend service role.

## 2026-12-14

### Fixed
- Quote priority fees from the service address and ask for confirmation again if booking prices change.
- Refresh the checkout total after a provider or coupon change before enabling confirmation.
- Show an empty-state message for partner earnings periods without earnings.
- Let customers retry when Saved Addresses cannot load without showing a false empty state.
- Let admins retry a failed Services & Categories load without showing a false empty catalog.
- Show a retry when the partner balance and withdrawals cannot load.

## 2026-12-13

### Security
- Restrict assistant feedback writes to the backend so notes pass through redaction.

### Fixed
- Keep assistant booking selection on its dated card and hide those actions when cards are collapsed.
- Announce new LuckySeva AI replies and errors to screen readers, preserve keyboard focus after quick actions, and improve chat bubble contrast.
- Keep customer profile edits open and retryable when saving fails.
- Improve keyboard and touch access to the customer booking review form.
- Show loading and retry states when customer support ticket history is unavailable.
- Keep all checkout steps visible on narrow screens and announce the current step to assistive technology.
- Reuse a pending booking request after a refreshed quote when the booking details are unchanged.
- Show retry when the admin coupon list cannot load.
- Show a retryable error when a partner location update fails.
- Keep users signed in when the assistant service rejects an otherwise valid app session.
- Preserve unsent assistant messages after request failures and prompt users to verify bookings before retrying a confirmation.
- Show a retry action when admin account settings fail to load.
- Announce booking load failures and make the Retry button easier to tap on customer home.
- Restore customer search navigation and category results, and improve home banner readability across screen sizes.
- Retry Android CI dependency downloads when Maven Central returns HTTP 429.
- Respect native screen insets in the AI chat and prevent iOS composer focus zoom.
- Let admins retry loading the Customers list without showing false zero totals.
- Let customers retry loading saved addresses during booking without losing a manual address.
- Let partners retry loading Bank Details in their profile before editing or saving a payout destination.
- Restore the retry and error state for failed partner request feeds.
- Show recovery steps when service details or booking cannot load.
- Show failed admin notification saves and rely on the server to audit confirmed changes.
- Show Retry when customer category services fail to load.
- Label unpaid and refunded booking documents as invoices and reserve payment receipts for paid bookings.

### Changed
- Update the deployment workflow's Supabase CLI setup action while retaining CLI 2.79.0.
- Update Lucide, Vite, the Vite React plugin and TypeScript ESLint.

## 2026-12-12

### Changed
- Route Ask AI through the dedicated LuckySeva Assistant and remove external chat and voice transcription integration.

### Added
- Let customers and providers rate assistant replies and store feedback in Supabase.
- Let the existing Ask AI panel use the LuckySeva Assistant workflow service when configured.
- Add the Ask AI panel to Admin Console with a read-only overview of platform totals.

## 2026-12-05

### Fixed
- Keep address drafts when saving fails and allow customers to save another address without leaving the screen.
- Keep the last confirmed partner service radius visible and allow retries when a radius update fails.
- Let partners retry loading booking details after a temporary error.
- Show a retry action when customer refund history fails to load.
- Show a retry message when a customer cannot remove a favourite professional.
- Show Retry when customer or partner notifications fail to load.
- Let customers retry loading a professional profile after a temporary error.
- Let admins retry loading All Bookings after an error without showing false zero totals.
## 2026-12-06

### Fixed
- Let partners pause new booking requests and keep availability unchanged when updating their service location.
- Show cancellation errors in the partner withdrawal statement and refresh withdrawals that can no longer be cancelled.
- Keep keyboard focus inside confirmation dialogs and restore it after dismissal.
- Let admins retry loading the disputes queue after an error.
- Remove the guaranteed refund amount from the customer booking cancellation dialog.
- Keep admin dashboard actions and notifications visible on narrow screens.
- Show Retry when customer search cannot load the service catalog.
- Let partners retry failed earnings history requests and distinguish unavailable history from zero earnings.
- Preserve a customer's booking address while saved addresses load or when returning from review.
- Keep the customer tracking map and arrival estimate aligned with the latest provider position when road directions are unavailable.
- Show a retry action when the admin dashboard cannot load its figures.
- Update the backend OpenTelemetry API to 1.45.3 while keeping a single FastAPI-compatible pin.
- Keep the customer tracking screen visible when the live map opens.
- Show the verified booking status after checkout and let customers retry a failed confirmation lookup.

## 2026-12-04

### Changed
- Document production Supabase session pooler credentials, automatic migration and Render deployment ordering, and safe migration history troubleshooting in the setup guide.
- Apply pending Supabase migrations using tracked migration history after successful master CI and before Render deployment. Block deployment when database credentials are missing or migration checks fail.

### Fixed
- Preserve historical Supabase migration versions, restore the missing provider support tickets migration, and allow older pending migrations to be included in deployment migration checks.
- Keep refunds already submitted to the payment gateway from being rejected and avoid duplicate rejection notices.
- Put partner sign-in in the mobile header.
- Show the cash due, platform fee and partner earnings before a job is accepted.
- Keep customer support drafts after a failed send and return a ticket reference on success.
- Show the recorded booking stage and reserve live tracking for a recent location fix.
- Show Retry when the admin payouts queue fails to load.
- Show Retry when the partner withdrawal form cannot load saved payout details.
- Show a retry action when customer or partner bookings fail to load.
- Keep overdue visits in active booking history with rescheduling and support.
- Keep the selected checkout payment method readable in dark mode.
- Improve admin sign-in labels and touch targets and prevent repeated submissions.
- Let customers check service coverage by PIN code before sign-in and resume the selected booking after sign-in.

## 2026-12-03

### Fixed
- Label the shared back button for screen readers and enlarge its touch target.
- Reserve partner withdrawal balances before starting a transfer.
- Refund a late payment capture even when an earlier refund request was rejected.
- Clarify checkout and refund feedback, improve partner onboarding and withdrawal controls, and make admin layouts easier to use on mobile.
- Keep the payment method selected at booking when checkout opens.
- Keep a payment marked partially refunded until its full amount has been refunded.
- Ask partners to check withdrawal history after an unconfirmed request.
- Show a retry when the admin refund queue cannot load and release refund row actions after settlement requests. Prevent the queue from offering rejection once a refund has a gateway reference.

## 2026-11-30

### Fixed
- Public provider profiles and favourites only show approved professionals and omit private contact and location fields.
- Restrict direct Supabase access to provider profiles to the backend service role.
- Backend startup verifies that public database roles cannot access provider profile data.
- Checkout retries reuse the same booking request after a tab refresh.
- Delayed GPS updates are discarded after the partner arrives.
- Only completed, paid online bookings contribute to the partner’s withdrawable balance.
- Process auto-refunds before marking them complete.
- Match payouts to the currently saved UPI or bank account.
- Confirm online payments only after capture.
- Stop withdrawals when the payout gateway is unavailable.
- Keep pending bank transfers on hold until the gateway confirms settlement.
- Refresh the service location after address edits.
- Include nearby professionals beyond the first catalog page.
- Reject checkout outside verified provider coverage and deduplicate repeated booking requests.
- Require completed bookings for reviews and commit provider status transitions with their side effects.

## 2026-11-25

### Fixed
- Apply admin sign-in limits per client network and cap concurrent password verification across API workers.
- Accept partner prices in rupees and paise without stripping pasted decimals.
- Keep cancelled bookings and pending refunds intact when a payment confirmation is replayed, and retain the captured amount in gross collections.
- Match the booking quote’s cent rounding when validating invoice totals.

## 2026-11-24

### Fixed
- Show the backend retry guidance when admin login is rate limited.
- Block Render startup when the database lacks the admin login limiter or its required columns.
- Commit each KYC decision and its audit event together before notifying the provider.
- Commit the platform commission and its audit event together so a failed save leaves the previous rate active.
- Verify the payment method and settled status independently on both staging invoices.
- Preserve decimal commission input and reject invalid percentages before saving.
- Reconcile concurrent checkout and webhook confirmations, and show refund status for delayed checkout callbacks.
- Count webhook-first online settlements even for older bookings that still show cash as their original payment method.
- Exclude settled cash bookings from online collections in the admin revenue report.

## 2026-11-23

### Fixed
- Reject oversized admin passwords before verification.
- Check booking decline table columns before a Render instance starts serving requests.
- Keep pasted partner prices intact and validate the complete amount before saving.
- Show the saved commission in admin settings after cancelling or dismissing a failed edit.
- Reset customer review drafts when switching bookings and ignore results from a closed review.
- Read all booking pages when calculating admin revenue totals.
- Fail invoice QA when either role is missing a required pricing component.

## 2026-11-22

### Added
- Expanded release QA for Android upgrades, OTP, location matching, push and sandbox checkout. Added a cross-role invoice verification script.

### Fixed
- Move admin credentials into restricted salted hash storage, scrub historical password-setting audits and require the current password to rotate.
- Allow Render deployments with pre-applied migrations after verifying database readiness at startup.
- Keep failed KYC decisions and review notes open for retry.
- Show failed commission updates and record successful changes through the backend audit trail.
- Keep partner pricing edits available after a failed save.
- Include booking payment status and refund amounts when reporting gross collections and refunds.
- Show a retry action when the customer's review booking cannot load.
- Ignore late unauthorized responses from an older session and make booking decline retries safe.
- Update frontend transitive packages flagged by npm audit within existing dependency ranges.
- Apply required Supabase schema changes before triggering the Render deployment.

## 2026-11-21

### Fixed
- Customer and Partner logout clears the local session immediately, including when push cleanup fails.
- Failed Partner declines keep the request visible and offer retry. Customer checkout explains booking-load failures and can retry without starting a payment.
- Open the Customer and Partner landing pages when their Android apps launch signed out. Added a back button on the native phone login screens.
- Disconnect device push registration when Customer or Partner logs out while preserving the saved notification preference.

### Changed
- Configure Firebase Cloud Messaging for both Android APKs when the Firebase client config is set in GitHub Actions.
- Document Firebase app registration, Render sender credentials, GitHub Actions configuration, and Android delivery testing.

### Changed
- Updated backend Google Gen AI SDK to 3.4.0 and Ruff to 0.17.5.

## 2026-11-19

### Added
- Added native Firebase push support for Customer and Partner Android APKs. Push defaults to on and can be turned off in profile settings on Android and web.
- Added public privacy policy and account deletion pages for both Play Store listings, plus a direct account deletion request link in profile settings.
- Added a clickable Privacy Notice in English and Hindi to the customer and partner landing and signup screens.
- Added **Privacy & Your Data** to both profile settings. Users can open an email draft for data access, correction, erasure, consent withdrawal, nomination, or a privacy complaint.
- Documented privacy request handling, retention review, and breach response in [LuckySeva privacy operations](docs/DPDP_PRIVACY_OPERATIONS.md).

### Changed
- Publish signed Customer and Partner APKs to the same `android-latest` release after successful CI on the current `master` commit, including when the app version stays the same.
- Updated the README, publishing guide, deployment guide, and release guide to explain the single release, signing requirements, and artifact fallback.

### Fixed
- Corrected Firebase multicast delivery and outbox status when every device delivery fails.
- Matched bookings and alerts to partner service radii across India. Direct bookings validate coverage before creation.
- Enforced partner eligibility when accepting bookings and prevented simultaneous accepts from overwriting the winning assignment.
- Restricted partner booking details for jobs assigned to someone else or no longer open, and clarified the booking data visible to eligible partners in the public privacy policy.

## 2026-11-18

### Changed
- **Automatic Android APK releases:** successful `master` CI runs now publish signed customer and provider APKs under unique app-version-plus-commit release tags, avoiding skips when `versionName` is unchanged. Without signing, debug APKs remain workflow artifacts.

### Changed
- Redesigned the customer authentication screen for a cleaner, responsive sign-in experience while preserving the existing authentication flow.
- Added shared native login branding and updated the provider authentication screen to keep customer and provider mobile experiences visually consistent.
- Refined provider landing styling and updated `docs/UI_THEME.md` to document the shared design direction.

## 2026-11-17

### Added
- Added `CONTRIBUTING.md` with the branch and pull request workflow, local checks, and guidance for verifying changes across roles.
- Added UI theme, cross-role QA and integration guides and linked them from the agent guide and README.

### Changed
- Refined the customer landing page with the partner site’s layout, responsive navigation, live catalog photo cards, a cleaner mobile sign-in card and a service availability panel.
- Updated the Supabase, Windows and macOS/Linux setup instructions, Android development build steps, Render deploy hook, and CI documentation.
- Documented Razorpay payment routes and clarified OTP delivery, CORS settings, and provider booking access.
- **Provider landing page redesign** (`frontend/src/screens/provider/ProviderLandingScreen.tsx`): simplified the page into a clean, responsive partner experience with a clear hero, orange primary actions, OTP sign-in card, benefit highlights, onboarding steps, service categories, FAQs and a focused footer.
- Aligned the public partner landing with the customer page’s slate hero, photo cards and footer while keeping orange partner actions.
- Preserved the existing provider-auth navigation and mobile-number OTP entry flow. Added a responsive mobile navigation menu and removed unverified marketing statistics and testimonial claims from the landing page.

### Fixed
- Restored the provider earnings estimator, partner support contact, registration preparation checklist and the Other trade option on the provider landing page.
- Disabled OTP continuation until a valid 10-digit Indian mobile number is entered.
- Improved the partner landing page’s text contrast, tablet navigation, mobile menu accessibility and light theme isolation.
- Fixed broken links and aligned deployment and publishing instructions with the tested-commit release workflows.
- Aligned frontend CI and Vercel with the Node 22 runtime required by the locked frontend dependencies.
- Gated signed Android builds on successful master CI and tied each release tag to the commit that produced its APKs.
- Made the Render workflow verify the deployed commit and a database-backed catalog response.

## 2026-11-11

### Changed
- **Provider landing page light theme** (`frontend/src/screens/provider/ProviderLandingScreen.tsx`): updated the hero, navigation, trade cards, earnings, benefits, how-it-works, requirements, final CTA and footer to use a white/light background with slate text and emerald accents, aligning the provider experience with the customer site's light design.

## 2026-11-08

### Fixed
- Restored the `couponError` and payment-method state declarations in `BookingFlowScreen`, fixing the missing state references introduced during the booking and coupon flow updates.

## 2026-11-07

### Added
- **Instant automated payouts — the admin approval step is gone** (`backend/app/ledger.py`, `backend/app/payouts.py`, `backend/app/routers/provider.py`, `backend/app/config.py`): confirming a withdrawal now transfers and settles in the same request. With RazorpayX credentials the money actually moves through the Payouts API (UPI for VPA destinations, IMPS for bank accounts) and the gateway id/UTR becomes the settlement reference; without credentials the payout settles instantly with an internal `INST-…` reference instead of waiting in a review queue. Failed transfers settle as `failed`, release the hold and notify the provider that the amount is back (`new migration 20261107000000_payout_instant_transfer.sql` adds `professionals.bank_ifsc` plus `payouts.transfer_mode` / `payouts.via_gateway`).
- **Withdraw flow UI** (`frontend/src/screens/provider/ProviderEarningsScreen.tsx`, `frontend/src/screens/provider/ProviderProfileScreen.tsx`, `frontend/src/services/api.ts`): the one-tap silently-full withdraw is replaced by a withdraw sheet that shows the payout destination saved on the profile (UPI or bank account with IFSC, masked, with a Change link), an editable amount that defaults to the full balance, an instant-transfer explainer, an error recovery banner and a receipt screen with the transfer reference. The statement list now shows each payout's transfer mode and reference.

### Changed
- `PUT /provider/payout-account` now persists the IFSC alongside the account number and validates its shape; ADR-014 in `docs/REFERENCE/DECISIONS.md` is updated from Manual Payouts to Instant Automated Payouts.

### Fixed
- Real coupon backend wiring: `create_booking` now reads professional's offered price from `professional_services` join; `POST /quote` mirrors it; frontend fetches live coupons from `api.customer.coupons()` and sends `coupon_code` so unusable codes get 400 instead of quiet full price.
- Admin Refunds: per-row Approve/Reject buttons with busy state, inline errors, joined `booking.service_name` display; `api.admin.settleRefund(id, action, note)` correct payload.
- Admin Coupons/Services/Providers: Edit/Delete per row — backend routes were wired but UI had no buttons; added save/toggles/delete for all three.
- Provider Profile: removed duplicate `localStorage`-only bank form (650–661); single real API form remains.
- Provider earnings statement: `IFSC undefined` → `IFSC pending`; added Cancel button on `requested` payout rows → `api.provider.cancelPayout(id)`.
- Customer PaymentScreen: initial state now reads `localStorage.getItem('luckyseva.paymentMethod') || 'upi'` so profile preference is honoured.
- Backend price quoting: added `_base_for()` helper that checks `professional_services.starting_price` first; both `create_booking` and `quote` now use it — invoice total matches approved review.
- Admin Payouts screen (PR #130): Approve/Reject errors surface, reference enforced, terminal rows hide actions + show transfer info, provider name/phone shown instead of UUID.
- Admin Refunds (PR #132): replaced read-only table with actionable rows; enforce `action: 'approve'|'reject'` payload.
- Admin Coupons (PR #132): Add Active/Disable toggle + Delete per row; Services/Providers get Edit/Delete modals.
- Provider withdraw sheet `IFSC undefined` → `IFSC pending` (PR #131).

## 2026-11-06

### Changed
- Provider landing page layout refined in `frontend/src/screens/provider/ProviderLandingScreen.tsx` — simplified the structure introduced by the redesign (28 additions, 117 removals).

## 2026-11-05

### Changed
- **Partner landing page redesigned to a light theme matching the customer site** (`frontend/src/screens/provider/ProviderLandingScreen.tsx`): the dark graphite/lime theme is replaced with the customer site's light canvas — white background, emerald accents and slate borders.
- Floating glass badges (weekly payout, partner rating) added around the login card, plus a smooth-scroll helper for section navigation.
- Service icon set expanded and section labels updated to a monospace light-theme style.
- Live job feed is now wired into the login card with a loading state.

## 2026-11-02

### Added
- **Landing home page screens** (`frontend/src/screens/customer/LandingScreen.tsx`, `frontend/src/screens/provider/ProviderLandingScreen.tsx`, `frontend/src/config/site-links.ts`) — new landing/home page screens for both customer and provider roles with modern UI, service discovery, and navigation integration.

### Changed
- Updated `frontend/index.html`, `frontend/src/App.tsx`, `frontend/src/context/app-context.tsx`, `frontend/src/components/BottomNav.tsx`, `frontend/src/components/WebTopNav.tsx`, and `frontend/src/index.css` to support the new landing home page routing and theming.

## 2026-11-04

### Added
- **kr branch**: Landing screen, provider landing screen, API service updates, and 14 service category asset images (`frontend/src/assets/services/`).

### Changed
- Provider landing page now fetches real bookings from the backend with dynamic service icons and a loading state (`frontend/src/screens/provider/ProviderLandingScreen.tsx`).

### Fixed
- Corrected the provider landing page `navItems` array placement, resolving the `VITE:oxc` transform error.

## 2026-10-31

### Fixed
- AI assistant removed from the web top navigation bar; it now appears only as a floating right-side bot bubble (AssistantLauncher) on both mobile and desktop web.
- AI assistant screen now opens as a floating right-side chat panel instead of a full page, so customers can keep using the app while chatting.
- Notification bell badge now shows the real unread count (1, 2, … 10, 11…) instead of being capped at "9+", and the badge widens so two- and three-digit counts fit. The badge still hides when there are no unread notifications.
- Customer professional list now filters by distance so a customer only sees professionals near their location (default 30 km), respecting each professional's own `service_radius_km`. Professionals from other cities (e.g. Ahmedabad shown to a Faridabad customer) are no longer returned, and customers without a saved address are prompted to add one instead of seeing an unfiltered list.
- Gemini assistant requests no longer send the unsupported temperature setting to Gemini 3.8 Flash.
- Assistant chat now sends generation settings in the Interactions API format and logs upstream status/code for failures.
- Assistant back navigation now returns to the screen it was opened from.
- AI assistant no longer crashes on render: the close button reads `back` from app context instead of an undefined reference, and background-screen tracking uses state plus `useEffect` instead of reading/writing a ref during render (fixes the `react-hooks/refs` lint error).
- AI assistant screen now has proper dark-mode support (backgrounds and text colors), plus global dark-mode overrides for screens without explicit `dark:` variants.

### Changed
- Customer My Bookings status tabs now fit in a two-by-two grid on phones and a single row on wider screens, removing horizontal scrolling.
- iOS CI dependency caching in the main CI workflow now uses `actions/cache@v6` instead of `v4`.
- AI Assistant heading and welcome suggestions are more compact, without the “Ask Lucky” label.
- Frontend JavaScript dependencies received minor/patch updates, including `lucide-react` 1.60.0 → 1.62.0 (lockfile refreshed).

## 2026-10-30

### Fixed
- Admin notification read state is stored separately from customer/provider read state, preventing admin mark-read actions from changing another user's unread notifications.
- Admin notification actions now report API failures and only update the UI after the backend confirms the change.

## 2026-10-28

### Fixed

- Customer `/notifications/read-all` now declared before `/notifications/{notification_id}/read` so the literal `read-all` route is never shadowed by the path parameter (route order is load-bearing, invariant 3.5). Matches `provider.py`, which already had this correct.
- **Customer All Services screen** now has a service search, clearer category filters, and roomier service cards with easier-to-scan duration and starting-price details.
- **Customer My Bookings screen** now has cleaner tabs with icon labels, roomier booking cards, and clearer action buttons (Cancel / Reschedule / Track / Invoice) laid out horizontally.

## 2026-10-25

### Fixed
- **Assistant voice transcription accepts browser audio MIME types** by removing
  codec parameters and mapping MP4 recordings to Gemini's supported M4A type.
  Unsupported audio types are rejected before calling Gemini.

## 2026-10-24

### Added
- **Customer and provider AI assistant** (`frontend/src/screens/shared/AssistantScreen.tsx`,
  `backend/app/routers/assistant.py`) adds authenticated, role-aware chat, voice
  recording/transcription, and read-aloud responses via Google's Gemini
  Interactions API. The Gemini API key stays on the backend (`AI_API_KEY`); without
  it, the app shows a setup message. Chat cannot read or change live account
  data, bookings, or payments. Missing chatbot backend routes show a deployment
  hint instead of a generic API 404.
- **Stronger pull request CI** now runs for documentation-only changes too, builds
  both customer and provider Android debug APKs plus the iOS Simulator app, and
  requires the frontend, backend, migrations, edge-functions, changelog, Android,
  and iOS checks before merge. A shared Xcode scheme makes the iOS build
  reproducible on CI runners.

### Changed
- **Customer and provider screens** now share polished, accessible UI primitives,
  clearer navigation states, and more consistent mobile/desktop styling.
- **Session token validity is 20 minutes** for customer, provider, and admin
  logins. Tokens include an issued-at claim, and legacy tokens without it are
  rejected so old 30-day sessions cannot bypass the new limit. An expired-token
  401 now clears the saved session and returns the app to login.

## 2026-10-23

### Changed
- **Customer booking screens** (`frontend/src/screens/customer/TrackingScreen.tsx`,
  `frontend/src/screens/customer/BookingSuccessScreen.tsx`) now have a more polished,
  responsive look: laptop users get a side-by-side live map and booking-details
  rail, while phones retain the floating map status and bottom sheet. Tracking
  banners and the booking confirmation’s success state, summary card, and actions
  have clearer hierarchy and a more premium feel. Tracking now loads booking
  details independently of live GPS, so a location-service failure no longer
  blanks the page; booking-load failures show a retry action instead.
- **Desktop customer and provider layouts** now use the full browser viewport
  instead of a floating app frame. The customer home uses a dedicated
  `DesktopHomeScreen` with a light editorial hero, service search, all service
  categories and popular-service discovery, plus booking/professional side
  panels. Desktop navigation spans the site and moves to the desktop breakpoint;
  tablets retain app-style bottom navigation. Desktop pages now use 25px side
  gutters and breakpoint-aware grids. Customer and provider auth pages
  now use the full browser viewport for the split-screen brand/form layout,
  instead of being clipped to the content max width. Native/mobile layouts remain
  unchanged. Desktop home scrolling remains available without displaying a
  scrollbar.
- **Provider desktop workspace** now presents requests as the primary work feed,
  active jobs and service coverage in a side rail, plus a dedicated workspace
  heading and availability indicator. Provider bookings use a responsive card
  grid, and the web navigation now includes role-aware active states and an
  account identity control without a duplicate Profile tab. Navigation links
  align with the account controls on the right. Page backgrounds span the
  viewport, while card grids add columns at wider breakpoints to keep the layout
  balanced.
- **Login sessions survive refreshes** for customer, provider, and admin builds:
  a stored profile plus token now restores the correct start screen. Temporary
  API/network failures during session validation no longer erase the token;
  explicit 401/403 auth failures still return the user to login.

## 2026-10-19

### Added
- **Journey-scoped live tracking ("Provider is on the way")**
  (`backend/supabase/migrations/20261019000000_provider_tracking.sql`,
  `backend/app/routers/provider.py`, `backend/app/routers/customer.py`,
  `frontend/src/screens/customer/TrackingScreen.tsx`,
  `frontend/src/screens/provider/ProviderDetailScreen.tsx`,
  `frontend/src/components/ProviderLocationPublisher.tsx`,
  `frontend/src/services/providerTracking.ts`) — the customer's map now turns on
  exactly when the provider taps **Start Journey** (`assigned` → `on_the_way`)
  and stops the moment the job leaves that status (Start Service / complete /
  cancel / decline re-queues it). Live fixes go to a new booking-scoped
  `provider_tracking` table through `POST /provider/bookings/{id}/location`,
  which refuses coordinates unless the caller is the provider assigned to a
  booking that is genuinely `on_the_way` (404 for someone else's job, 409
  `tracking_not_active` otherwise); the customer reads it through
  `GET /customer/bookings/{id}/tracking`, polled every 8 s. A fix older than
  150 s is treated as lost, so the pin is dropped instead of being drawn stale.
  The green header now carries a real ETA — OSRM road-route minutes when the
  route resolves, otherwise a straight-line estimate floored at 2 min — and the
  floating pill shows live distance. On the provider side "Start Journey" asks
  for the location permission in context and publishes the first fix
  immediately, and a new **Location Sharing** card on the job screen surfaces
  permission-denied / no-GPS / server-unreachable states with a **Retry
  Sharing** button. GPS problems never blank the screen: the booking details,
  provider card (call button included) and timeline stay visible with an
  explanatory notice. Tracking data no longer comes from
  `professionals.latitude` — that column is the provider's *base* location used
  by radius matching, so live travel coordinates no longer risk overwriting it.
- **`provider_tracking` table with ownership-scoped RLS**
  (`backend/supabase/migrations/20261019000000_provider_tracking.sql`) — one row
  per live journey, deleted when it ends. Deliberate exception to the
  `USING (true)` house style: only the booking's customer may SELECT the row and
  only the assigned provider may INSERT/UPDATE/DELETE it, read through a new
  `luckyseva_jwt_claim()` helper so the migration still applies to the plain
  `postgres:15` CI runs. The service-role backend remains the real boundary.
- **Tracking endpoint tests**
  (`backend/tests/test_provider_tracking.py`) — ownership and status gating for
  both new routes, coordinate validation, upsert-replaces-the-previous-fix, and
  the lifecycle rules (leaving `on_the_way` clears the position; `on_the_way`
  keeps it).

### Fixed
- **"Could not reach the server to share your location" now reports what actually
  failed** (`frontend/src/services/providerTracking.ts`,
  `ProviderLocationPublisher.tsx`,
  `frontend/src/screens/provider/ProviderDetailScreen.tsx`) — every failed
  position publish used one generic line, which hid the case it hit in practice:
  an app build that knows the tracking route talking to a backend that has not
  been deployed with it yet (the publish 404s, and now says so). A booking the
  server no longer treats as on-the-way, one it does not recognise for this
  provider, an expired session and a genuine network failure are each named
  separately. Sharing keeps retrying on the 20 s job poll, so it recovers on its
  own once the backend catches up — no app restart needed.

## 2026-10-18

### Added
- **Live provider tracking on the customer's Track screen**
  (`frontend/src/components/LiveMap.tsx`, `ProviderLocationPublisher.tsx`,
  `frontend/src/screens/customer/TrackingScreen.tsx`,
  `backend/app/routers/provider.py`) — while a job is assigned, on the way or
  in progress, the customer now sees an OpenStreetMap (Leaflet, free — no API
  key/billing) with the service address, a pulsing marker for the
  professional's live position, road distance and an ETA estimate (~20 km/h
  city average). The customer screen polls every 15 s. When both the service
  address and the professional's position are known the tracking screen
  renders the map full-bleed, Blinkit-style: floating status card and a
  pulsing "live" distance/ETA pill on top, professional, progress timeline and
  booking details docked in a rounded bottom sheet; otherwise the classic
  stacked layout is kept. The map stack is fully free — OpenStreetMap tiles
  on Leaflet, a pulsing provider marker, a solid green OSRM road-route line
  (with a dashed straight-line fallback) and an OSRM-miss ETA floor; no API
  key or billing account is involved anywhere. A "Navigate to Customer"
  button on the provider's job screen hands off to the Google Maps app for
  real turn-by-turn directions (a plain deep link, not the Maps API). On the
  provider side an
  invisible publisher (mounted for the provider role) watches GPS via
  `watchPosition` and posts coordinates with the 30 s heartbeat whenever an
  active job exists — `POST /provider/heartbeat` now accepts an optional
  `latitude`/`longitude` pair and stores them on the professional row.
  Tracking reflects the provider's position only while the provider app is
  open (foreground), the same v1 limitation most of the category ships with.

### Fixed
- **Past-dated bookings no longer linger under Upcoming**
  (`frontend/src/hooks/useBookings.ts`) — the Upcoming tab previously filtered
  only by status (`confirmed`/`assigned`) and ignored the schedule, so bookings
  whose service date had already passed stayed there indefinitely. A
  confirmed/assigned booking whose `scheduled_date` is before today is now
  shown as completed (Completed tab, "Completed" badge, Rate/Invoice/Refund
  actions), the Upcoming tab only lists bookings from today onward, and the
  Upcoming list is sorted soonest-first.
- **Booking card action buttons fit inside the card**
  (`frontend/src/screens/customer/MyBookingsScreen.tsx`) — the
  Cancel / Reschedule / Track (and Rate Service / Invoice / Refund) rows used
  the default button size whose `px-4` padding pushed the Track button past
  the card edge on narrow screens. Buttons now use the `sm` size, `min-w-0`
  and truncating labels, so the rows always stay inside the card.

## 2026-10-17

### Added
- **Proper referral system**
  (`backend/app/routers/customer.py`, `20261017010000_add_referrals.sql`,
  `frontend/src/screens/customer/ProfileScreen.tsx`) — the profile card's
  placeholder is now a real program: every customer gets a permanent `LS…`
  referral code (assigned lazily, stored on `profiles.referral_code`),
  claiming a friend's code issues the referee a Rs 100 first-booking coupon
  and the referrer a Rs 100 general coupon through the existing coupons
  machinery, subject to no-self-referral and one-claim-per-account
  (`UNIQUE(referrals.referee_phone)`). Sharing uses the Web Share API with a
  clipboard fallback; an admin `/admin/referrals` listing exists.

### Fixed
- **Security & invoice correctness hardening** (deep audit) — `verify_token`
  no longer surfaces PyJWT internals to the client (clean 401);
  `DELETE /admin/professionals/{id}` now 404s on a missing id before it
  deletes or audits; `GET /provider/dashboard`'s "today" is computed in UTC to
  match how `created_at` is written (was server-local, splitting the day at
  the wrong midnight for IST); the invoice now prices from the booking's
  stored fields (`base + visit + priority - discount`), shows a Priority fee
  line and a discount line with the coupon code, and can never claim more
  than `total_amount`; provider renderer gains the missing `help` case; CORS
  is env-driven via `CORS_ORIGINS` (wildcard fallback preserved); dead
  `ADMIN_CREDENTIALS` const replaced by display literals.

## 2026-10-14

### Changed
- **"This number is not registered yet" auto-hides**
  (`frontend/src/screens/customer/AuthScreen.tsx`,
  `frontend/src/screens/provider/ProviderAuthScreen.tsx`) — when a login attempt
  is refused because the number is not on file, the app still switches to the
  signup form and shows the note, but the note now clears itself after 5 seconds
  instead of staying until the next action. A `flashNotice` helper owns the
  timer and only clears the exact message it set, so a newer error is never
  wiped early, and the timer is cleared on unmount.

### Fixed
- **Mobile number validation no longer fires while typing**
  (`frontend/src/screens/customer/AuthScreen.tsx`,
  `frontend/src/screens/provider/ProviderAuthScreen.tsx`) — the "invalid
  number" state is now gated behind a `phoneTouched` flag that is set on blur,
  so the field no longer flags a number as bad while the user is still entering
  the remaining digits of a 10-digit mobile number. The flag resets when
  switching between the login and signup steps.

## 2026-10-13

### Changed
- **Phone bottom navigation spacing** (`frontend/src/components/BottomNav.tsx`) —
  the phone bottom nav no longer looks cramped on small screens: side padding was
  widened (`px-[max(0.75rem,env(safe-area-inset-left))]`), the bar is taller
  (`min-h-[calc(4.25rem+env(safe-area-inset-bottom))]`), each tab keeps a >=52px
  touch target and the label uses a fixed `11px` size with tight tracking instead
  of a viewport-scaled `2.8vw` size (PR #69).
- **APK release is now hands-off** (`.github/workflows/android-apks.yml`) — on
  merge to `master` the workflow builds both signed APKs and publishes them to
  the release for the current `versionName`: it creates `v<versionName>` if it is
  new, and refreshes that release's assets if it already exists. The app version
  is left untouched — the workflow always publishes whatever
  `android/version.properties` declares.

### Removed
- **CodeQL workflow** (`.github/workflows/codeql.yml`) — code scanning is not
  enabled for this repository, so the workflow only produced failing runs.

## 2026-10-11

### Added
- **Provider dark/light theme** (`frontend/src/screens/provider/*`) — the same
  Moon/Sun toggle was added to the **provider Profile** top bar, and the
  provider experience is now fully dark-aware: Auth (signup/OTP inputs), Home
  requests feed (earnings strip, stat cards, request/active-job cards, pills,
  skeletons), Bookings (tabs + rows), Earnings (statement, period tabs,
  overview chart & tooltip, tables), Profile (header, stats, availability,
  KYC card, radius chips, menu rows, all sheets — services/pricing/reviews/
  bank) and the booking detail screen. Emerald/gradient accents and white-on-
  gradient text are untouched.
- **Customer dark/light theme** — new `CustomerThemeProvider`
  (`frontend/src/context/ThemeContext.tsx`) toggles the `dark` class on
  `<html>` and persists the choice in `localStorage` (`luckyseva.theme`).
  Class-based `dark:` variant enabled via `@custom-variant` in
  `frontend/src/index.css`. A round Moon/Sun toggle button was added to the
  **Profile** top bar (right side); the menu does not duplicate it. Dark
  styling covers the whole Profile screen (profile card, edit inputs, location
  card, menu items, refer banner, payment/settings sheets, logout) plus the
  shared chrome it sits on — `TopBar`, `BottomNav`, `Card`, and
  outline/ghost `Button` variants. Colors, icons, labels and routes are
  unchanged; light mode is byte-identical to before.
- **Booking rescheduling** — customers can move a not-yet-started booking:
  - New `PUT /customer/bookings/{id}/reschedule` (`backend/app/routers/customer.py`):
    owner-only, validates the new `scheduled_date`/`scheduled_time`, rejects past
    dates and past/in-progress bookings, and applies the update with a
    status-guarded chain (`neq` on `on_the_way`/`started`/`completed`/`cancelled`)
    so a concurrent provider action can't be overwritten. The assigned
    professional and the customer are both notified.
  - New **Reschedule** button on Upcoming (`confirmed`/`assigned`) booking cards in
    My Bookings (`frontend/src/screens/customer/MyBookingsScreen.tsx`) with a
    date-picker + time-picker dialog; date is floored to today and errors from the
    API are shown inline.
- **Refund visibility on cancelled bookings**
  (`frontend/src/screens/customer/MyBookingsScreen.tsx`):
  - Cancelled (and completed) bookings whose payment was taken now show a refund
    badge on the card — **Refund pending** (amber) / **Refunded** /
    **Partially refunded** (green) — driven by `payment_status`.
  - A cancelled booking that was actually paid (`payment_status` `paid`/`cash`)
    gets a **Request Refund** button, so a paid booking no longer refunds
    only via the admin console silently.
  - The cancel confirmation dialog now tells the customer that the money they
    paid will be returned.

### Fixed
- **Bottom navigation stability on all phone sizes** — app shells in
  `PhoneShell.tsx` now use `h-screen` with a `supports-[height:100dvh]:h-dvh`
  upgrade, so older Android WebViews that lack `dvh` no longer collapse the
  layout and push `BottomNav` off-screen. `BottomNav` gained `z-10`, a
  `min-h-[calc(3.75rem+env(safe-area-inset-bottom))]` guard and 48px+ touch
  targets per tab, keeping it always visible, evenly spaced and clear of
  Android gesture/3-button navigation on small, medium and large screens.
  Page-level scroll is locked (`html, body, #root { height: 100%; overflow:
  hidden }` in `index.css`) so the nav never shifts while screens scroll
  internally.
- ** Booking cancellation couldn't be called.** The customer cancel endpoint
  declared `body: dict` as a *required* FastAPI body, while the app sent the PUT
  with no body at all — every request failed with `422 Field required` before any
  cancel logic ran. The body is now optional
  (`backend/app/routers/customer.py`), a blank/missing `reason` falls back to
  "Cancelled by customer", and the client sends `{}` with the PUT
  (`frontend/src/services/api.ts`).

### Tests
- New `backend/tests/test_booking_reschedule.py` (8 cases): happy path, past-date
  rejection, same-schedule rejection, late statuses (`on_the_way`/`started`/
  `completed`/`cancelled`) refusal, blank time, malformed date.

## 2026-10-10

### Changed
- **Provider My Bookings** (`frontend/src/screens/provider/ProviderBookingsScreen.tsx`) tab
  order was re-worked to match how a provider actually uses the screen: the former
  `All | Completed | Cancelled` order is now **`Upcoming | Completed | Cancelled | All`**,
  and the screen opens on **Upcoming** instead of All. Upcoming collects every
  not-yet-finished job (`confirmed`/`assigned`/`on_the_way`/`started`) — the `mine`
  endpoint accepts only one server-side status, so the tab filters client-side on the
  full list, while Completed/Cancelled keep the server-side fetch and All shows
  everything. Rows, badges and styles are unchanged.
- **Provider Requests dashboard** (`frontend/src/screens/provider/ProviderHomeScreen.tsx`) —
  the screen a provider lands on by default — was polished to a marketplace-grade feed:
  - The earnings snapshot (Today's Earnings / Jobs Done / This Week) returned for
    everyone, responsive by design: a compact 3-up white strip on phones/tablets and
    the gradient + white stat cards on desktop.
  - Request cards were rebuilt: gradient service icon, pulsing-dot **NEW** badge,
    earnings amount chip, an expiry chip (`5m left`) that turns red with a fast pulse
    in the final 3 minutes, a green accent edge on requests inside the provider's
    radius, and hover micro-animations on desktop. The Accept button is now an
    emerald→teal gradient.
  - Active-job cards gained a status ring icon, a status chip (Accepted / On the way /
    In service) beside the amount, and hover chevron motion.
  - The flat spinner was replaced with skeleton cards shaped like the feed, and the
    "No new requests" state became a compact card with a **Check again** refresh
    button instead of the tall shared `EmptyState`.
  - Section headings carry colored count pills (sky for Active, emerald for New
    Requests) and the sort chips are a segmented control matching the earnings
    screen's tabs. On phones the vertical rhythm was tightened so the New Requests
    section — and its Check again button — is visible without scrolling.
  - All logic is unchanged: hooks, accept/decline flows, radius filtering and sorting.
- **Provider Earnings** redesigned the earnings bar chart
  (already shipped as PR #63; noted here for the same date):
  - Bars are green gradient columns that rise from the baseline with a staggered
    animation (new `barRise` keyframe in `frontend/src/index.css`); today's bar is
    highlighted with a stronger gradient and glow, and the best-earning bar gets a
    teal tint.
  - The three tabs now show per-day bars for **Week**, per-date bars for the full
    **Month** (31 columns, today always labelled), and per-month bars for **Year**.
    Bar columns are centred exactly above their day/date label.
  - All `₹` labels were removed from the Y-axis and every horizontal grid line is
    gone — the plot is just bars, labels and a solid baseline. Hover tooltips above
    each bar show the amount (with the date in the Month view).
  - The card header shows the period total plus a **+X% / -X% vs prev
    week/month/year** badge computed from the previous period's completed bookings,
    and the footer shows the best day and the average earning per day/month.

## 2026-10-03

### Added
- Full service catalog at market rates (`20261003000000_full_catalog_market_rates.sql`):
  every category is filled out — 26 services became **182** across **15** categories.
  Prices are Indian at-home market rates (visit included, parts excluded), and the
  26 pre-existing services were re-priced to match; only two actually moved
  (`Full House Wiring` ₹4999→₹7999, `1 BHK Painting` ₹4999→₹5999).
- Four categories a home-services platform is expected to have:
  **Packer & Mover**, **CCTV & Security**, **Laundry & Dry Cleaning**, **Lawn & Garden**.
  `other` moved to `sort_order` 15 so it stays the catch-all.
- `links.cheapest_in_category()` seeds a new professional's `starting_price` from the
  cheapest service in their category instead of the hardcoded `99`, so the "from ₹X"
  shown in the professional list matches what the booking actually charges. Applied to
  both provider signup and admin-created providers.
- `category_for()` on the backend gained the missing `physiotherapy` branch plus branches
  for the four new categories, bringing it in line with `ProviderAuthScreen.categoryFor`.
- **Services Offered** (`GET`/`PUT /provider/services`): a professional now narrows their
  trade to the work they actually do. The signup flow is unchanged — it still links every
  service of the chosen category so the provider is immediately bookable — and
  **Profile → Services Offered** is where the selection is made: a checkbox per service,
  Select all / Clear, a selected count, and a save button that only enables on a change.
  `set_professional_services()` in `backend/app/links.py` refuses an empty selection and
  any service outside the provider's own trade, keeps a hand-set price on services that
  stay selected, and re-derives `professionals.starting_price` from what is left. Because
  both customer reads join through `professional_services`, a deselected service vanishes
  from the public profile and from that service's provider list.
- `PUT /provider/trade`, so a professional can set **or change** their own trade without an
  admin. The trade badge in the sheet header opens the trade list, a confirmation dialog
  explains that the previous services are dropped, and the list reloads so the sheet only
  ever shows the current trade's services.
- Requests are routed only to professionals of that field: `_field_filter()` narrows the
  provider feed and booking lookup by `professional_services`, falling back to
  `category_slug` for professionals who have no links yet.

### Fixed
- The customer's phone number is no longer handed to every provider who can see a request.
  It is released only once a provider accepts the job — before that, the request shows
  without a number, so the shared feed cannot be used to farm leads.
- Duplicate service rows. `20260830093336_luckyseva_schema.sql` seeds with a bare
  `ON CONFLICT DO NOTHING`, which can never fire against a table with no unique
  constraint — so re-applying the migration set inserted its 21 services a second time.
  Any database built by applying the set twice (exactly what CI does) had each of them
  listed twice. Repaired in the new migration with an aliased `DELETE ... USING`, keeping
  the lowest id per name.
- `professionals.starting_price` still held the `99` signup default on existing rows and
  is rendered directly by `ProfessionalListScreen`, `ServiceDetailScreen` and
  `FavouritesScreen`. It is now resynced to each professional's category minimum.
- `professional_services.price` no longer drifts from `services.starting_price`; the new
  migration re-mirrors it (the earlier backfills used `ON CONFLICT DO NOTHING`, so they
  never refreshed an existing row).
- The `TRENDING` search chip "Salon at Home" matched nothing — the service is called
  "Salon Prime for Women". Replaced with terms that resolve against real service names.
- A failed load of the provider's services used to render as "your trade has no services",
  which sent the provider off to re-pick a trade that was in fact fine. The sheet now
  distinguishes a failed load (message plus Retry) from a genuinely empty trade.
- Re-selecting an already linked service raised `insert() got an unexpected keyword
  argument 'on_conflict'`: PostgREST's insert has no conflict handling, so the
  `professional_services` writes go through `upsert(..., ignore_duplicates=True)`, which is
  idempotent on the `(professional_id, service_id)` unique key.
- `test_provider_service_selection.py` seeds fresh rows per test. It reused the module-level
  constants, so a test that added a second trade leaked it into the following ones.

## 2026-10-01

### Added
- Shared `AddressForm` component (`frontend/src/components/AddressForm.tsx`) and an
  address domain module (`frontend/src/services/address.ts`) — composing, parsing and
  validation now live in one place and are shared by the booking flow and the
  saved-address screen instead of being duplicated.
- Address validation: every field required, pincode must be 6 digits, with per-field
  errors and a "Please complete: …" summary. The booking flow's Continue button now
  reveals the errors instead of sitting disabled with no explanation.
- `bookings.address_id` (`20260928000000_booking_address_link.sql`) links a booking to
  the saved address it used; the id is ownership-checked server side.
- State field is backed by a datalist of Indian states and union territories, and the
  add-address form has Home/Work/Other label shortcuts.
- Initial project documentation: `README.md` (setup guide) and this `CHANGELOG.md`.
- `.env.example` template for Supabase configuration.
- Provider create-account page with signup (details + OTP) and login.
- Admin login screen with username/password.
- Admin profile page with account settings, platform stats and logout.
- Shared OTP component (`OtpInput.tsx`) with resend countdown, paste support
  and auto-advance, used by both customer and provider auth.
- Removed the unused `.bolt` folder.
- **Full-app Supabase wiring:** every button/action across the customer,
  provider and admin apps now persists to real Supabase tables (no fake data).
- New platform tables via `20260830093400_luckyseva_platform_tables.sql`:
  `profiles`, `favourites`, `addresses`, `notifications`, `support_tickets`,
  `payouts`, `admin_settings`, `audit_logs`, plus `bookings.payment_status`.
- Session persistence in `localStorage` for customer identity, provider identity
  (`providerId`) and admin auth; `setRole` now routes to the correct home based
  on stored identity.
- Customer OTP verification upserts a real `profiles` row; provider OTP inserts
  a `professionals` row (or logs in by phone); Google-style demo sign-in creates
  real rows for both.
- New `useNotifications`/`useUnreadNotifications` (bell badge on Home),
  `useFavourites`/`useIsFavourite`/`toggleFavourite`, `useProfessionalWithFallback`,
  `usePayouts`, `useSupportTickets`, `useAllBookings`, `insertBookingNotification`.
- `NotificationsScreen` rewritten to list real notifications with mark-as-read
  and booking tracking navigation.
- New `FavouritesScreen` (list, open profile, remove).
- `AddressesScreen` rewritten with real CRUD + set-default on `addresses`.
- `HelpScreen` rewritten with `tel:`/`mailto:` links and in-app chat that inserts
  `support_tickets`.
- `ProfileScreen` rewritten: inline profile edits (`profiles`), payment-methods
  sheet, settings toggles, Refer & Earn clipboard copy, real favourites/unread
  counts, all menu items wired.
- `ReviewScreen` now recomputes the professional's aggregate rating and
  `reviews_count` after submitting.
- `ProviderHomeScreen` rewritten: real today stats, Accept/Reject persist booking
  status and insert provider/customer notifications.
- `ProviderEarningsScreen` rewritten: real weekly earnings chart, Withdraw inserts
  `payouts`, statement modal with payout history.
- `ProviderDetailScreen`: `on_the_way`/`completed` status updates with
  notifications, `completed_jobs` increment, payment status display.
- `ProviderProfileScreen` rewritten: availability toggle persists, sheets for
  services, pricing (`starting_price`), ratings, bank details and settings.
- `BookingFlowScreen`: payment-method selection, `payment_method`/`payment_status`
  persisted, online payments route to `PaymentScreen`, booking notification created.
- `PaymentScreen.pay()` updates payment method/status and inserts a payment
  notification.
- Admin console additions: Add Provider / Add Service modals
  (`professionals`/`services` inserts), Export CSV (all bookings) and a working
  Audit Log; AdminProfile now changes admin password, commission,
  notifications toggles and name/email — all persisted to `admin_settings` and
  logged to `audit_logs`.
- Shared `Modal` component in `AdminScreens.tsx` for all admin dialogs.
- **New `physiotherapy` service category** via
  `20260927000000_add_physiotherapy_category.sql`: category row
  (lucide `Activity`, purple) plus 5 starter services (home session, back &
  neck pain relief, sports injury rehab, post-surgery rehabilitation, knee &
  joint pain therapy). `other` is pushed to the end of the sort order, and
  existing physios are linked to the new services.
- Provider signup now maps physio/physiotherapy/rehab/exercise/massage
  professions to the `physiotherapy` category instead of `other`.

### Changed
- **Only a registered number can log in.** `POST /auth/request-otp` and
  `POST /auth/verify-otp` now take a `mode` (`login` / `signup`, default `signup`).
  In `login` mode an unregistered number is refused with `404` +
  `code: "signup_required"` before any OTP is sent, and `verify-otp` no longer
  creates a profile row behind the caller's back. The app catches that code and
  switches the user to the signup form, phone number carried over — instead of the
  old behaviour where any number silently became a new account at verify time.
- Provider sign-in is now the default on the provider auth screen and asks for the
  phone number only; name, email and profession are collected on the signup form.
- Home and signup steps now render API error messages, which were previously
  computed and then silently dropped.
- Home screen location button navigates to real addresses; bell badge shows real
  unread count; coupon copy via clipboard; recent bookings filtered by the
  logged-in customer's phone.
- `TrackingScreen` calls the professional's saved phone, chat links to Help, and
  shows the payment status badge.
- `MyBookingsScreen` cancels now persist and send an alert notification.
- `ServiceDetailScreen` and `ProfessionalListScreen` compute ratings and filters
  from real `professionals` data (min rating / max price / experience / distance).
- Brand update:** logo changed from a letter mark to a **wrench icon** on an
  emerald rounded square, keeping the yellow accent dot.
- **Wordmark update:** `Lucky` now renders in **black** and `Seva` in **orange**
  (previously emerald).
- Added a matching `public/vite.svg` favicon for the new wrench logo.
- **Admin console reworked as a full-width web dashboard** (no longer confined
  to the phone mockup) with a dark sidebar, header bars, KPI cards, tables for
  customers/providers/services/bookings, and a dedicated dashboard overview.
- Admin dashboard now renders **real Supabase data only**; removed hardcoded
  chart values and placeholder badges (weekly revenue, deltas and KPIs are
  computed from actual bookings).
- Admin login layout redesigned as a split-card screen with a brand panel.

### Fixed
- A failed OTP check raised `OSError: Missing required env var: SUPABASE_URL` instead
  of the intended 400, because `verify_otp` built the Supabase client before validating
  the code. The client is now created only after the OTP is proven, so a wrong or expired
  code needs no database or environment configuration.
- `ApiError` responses can now carry a stable `code` alongside the human-readable
  `error`, and the web app's fetch wrapper keeps that code and the HTTP status instead
  of flattening every failure into a bare message.
- Saved addresses in the booking address step could not be clicked into a selected
  state. Selection was derived from comparing the recomposed form string against the
  stored `full_address`, so the highlight could fail to appear and a click looked like
  a no-op. Selection is now tracked by address id, and the default address is applied
  once per visit to the step instead of being skipped whenever the form already had
  leftover values.
- `splitAddress` no longer shifts fields into each other for addresses that omit the
  state or pincode — `"12, Baner, Pune"` used to parse as area `"12"`, city `"Baner"`,
  state `"Pune"`. Fields are now identified by content, and state abbreviations and
  older spellings (`MH`, `Orissa`) are recognised.
- Deleting your default address left you with no default at all: the delete endpoint
  selected a replacement id into an unused variable and never set `is_default`. It now
  promotes the newest remaining address.
- A booking can no longer be linked to another customer's saved address; the
  `address_id` sent on booking creation is checked against the caller's phone.
- Admin login landed on an intermediate "Admin signed in" screen instead of the
  dashboard; the "Continue to Dashboard" button also reset navigation. Login now
  navigates straight to the admin dashboard.
- Removed the demo credentials hint from the admin login screen.
- `Wordmark` text colour is now customisable, fixing low contrast on the admin
  login brand panel.
- Professional phone backfill now generates a valid random 10-digit number
  (previously used an md5 hex string that could not be dialled).
- Removed the fake static `audit_logs` seed from the migration.
- `Payout.status` type union now includes `'requested'`, matching the database
  default.
- Removed unused imports/variables across screens that failed linting
  (Favourites, ProfessionalProfile, Profile, ProviderEarnings).
