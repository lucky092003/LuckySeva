# LuckySeva UI theme

Use this guide when adding or redesigning a screen. The [product requirements](PRODUCT/PRD.md#61-design-system) describe the brand palette. The styles and components below show how it is applied.

Use emerald for primary actions and active navigation across Customer, Partner and Admin. Use neutral light surfaces and dark slate where appropriate. The LuckySeva wordmark keeps orange for “Seva”. Status colors retain their meaning.

## Role and surface

| Surface | Existing convention | Start here |
|---|---|---|
| Customer landing and signed-in app | The public landing uses an Instrument Serif headline and emerald actions. The public sites share dark slate heroes and footers, neutral sections and service photos. Signed-in customer screens use emerald and neutral surfaces. | [Customer landing](../frontend/src/screens/customer/LandingScreen.tsx), [customer theme](../frontend/src/context/ThemeContext.tsx) |
| Partner landing and signed-in app | The public landing uses Space Grotesk headings and emerald actions. Its slate hero, light content and dark footer hold their colors when the app shell has a saved dark preference. Match partner auth and dashboard styling on those screens. | [Partner landing](../frontend/src/screens/provider/ProviderLandingScreen.tsx), [partner auth](../frontend/src/screens/provider/ProviderAuthScreen.tsx) |
| Admin dashboard | Use the existing admin surface, text, border and navigation variables under `--admin-*`. | [Admin theme](../frontend/src/context/AdminThemeContext.tsx), [global CSS](../frontend/src/index.css) |

## Components and states

- Reuse [shared UI primitives](../frontend/src/components/ui.tsx) where they fit, including `Spinner`, `EmptyState`, `ErrorState` and `Badge`. Use Lucide icons and keep text labels for actions or a descriptive accessible name for icon-only controls.
- Match the surrounding screen's type scale, spacing, card radius and form styles. Keep one visually dominant action per section and preserve existing links and button actions during redesigns.
- Define default, hover, keyboard focus and disabled styles for interactive elements. Aim for at least 4.5:1 contrast on normal-sized text, including small CTA labels. Use text or an icon with a label for status as well as color.
- Check loading, empty, error and success states. Form labels should remain visible and validation errors should identify the field to correct.
- Follow the existing class-based dark mode on supported routes. The customer and admin theme providers store settings separately. Check both themes when changing shared UI or using hardcoded colors.

## Verify before opening the PR

1. Preview the affected build role with `VITE_APP_ROLE` set in [local setup](SETUP.md).
2. Check a narrow phone, a tablet viewport and a desktop. Verify sticky navigation, long labels and that forms still work with the keyboard open.
3. Tab through controls and verify focus visibility and activation. Check CTA contrast in its normal and hover states.
4. For native UI, check safe-area spacing around the status bar and bottom navigation using [the global CSS](../frontend/src/index.css) and an emulator or device.
5. Include screenshots or a preview link and follow the [QA checklist](QA_SMOKE_TESTS.md) for affected flows.

## Customer and Partner design system

[Marketplace tokens](../frontend/src/design-system/tokens.css) apply inside the
Customer and Partner shell. Use the surface, text, muted, border, tint, primary
and on-primary variables in pairs. Keep interactive content in the existing
screen stack. Reuse the shared controls in [ui.tsx](../frontend/src/components/ui.tsx).
Use a skeleton for a known layout and a loading announcement for short waits.
Show empty content only after a successful response.

From `frontend/`, run `npm run storybook` and select a theme and language in
the toolbar. Run `npm run build-storybook` to verify the static documentation.
Install Chromium with `npx playwright install chromium` and run `npm run test:e2e`
for the isolated fixture builds. Review the dashboard captures under
`test-results/`. Check device safe areas and software keyboards separately.

## Service discovery and booking

Keep professional names and trust badges on wrapping lines. Show estimates
below identity details and keep each charge with its price. The booking summary
follows the selected option. The server quote remains authoritative on review.
Keep automatic matching available even when the nearby list is empty. Let customers explicitly switch away from a profile selection and explain when matching happens.
At desktop widths, keep booking actions beside the form and use the shared
`DetailLayout` for service and professional profiles. At phone widths, keep
actions above the bottom tabs and allow the content to scroll independently.

For the admin console, test the menu drawer and Escape at phone widths, then
verify the persistent sidebar at tablet and laptop widths.
