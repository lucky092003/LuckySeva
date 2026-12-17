# LuckySeva release smoke tests

Run the checks that match the change on an isolated staging environment or with a development backend. Use the customer, provider and admin builds with separate sessions and confirm they point to the same test API and database. Use test accounts and payment credentials.

## Prepare the test data

- One customer with a serviceable address and one KYC-approved provider accepting jobs who offers the exact service, has location coordinates and covers the address. Use a second provider outside the request's eligibility rules to check visibility.
- One admin test account and an enabled catalog service. For payment or push checks, use the [integration setup](INTEGRATIONS.md).
- The current OTP handler generates and verifies codes but has no SMS delivery integration. For local QA, use the generated code with `OTP_DEBUG` as described in [setup](SETUP.md). Record staging SMS verification as blocked if delivery is unavailable.

## Cross-role journey

| Step | Run | Expected |
|---|---|---|
| 1 | Sign in as the customer and partner in separate sessions. Exercise an incorrect code in the test environment. | Correct sign-in reaches each role's own screens. An incorrect code shows an error. |
| 2 | As the customer, book an eligible service without choosing a specific provider. Use cash for this journey. | The booking appears once in My Bookings as confirmed. |
| 3 | Check New Requests as the eligible and ineligible providers. | Only the eligible provider sees the open request. The customer's phone stays hidden until assignment to the provider. |
| 4 | Accept as the eligible provider. | The customer sees the assignment and the request leaves the open feed. The assigned provider can open its details. |
| 5 | Advance the booking through on the way, started and completed. | Customer tracking or booking history shows the new status. The completed booking appears in the provider history. |
| 6 | Open the same booking in the admin dashboard and try admin access with the customer session. | Admin sees the updated booking. The customer session cannot use admin routes. |
| 7 | Open the cash invoice, then record cash collection on the completed booking in the partner app. Reopen the customer invoice. | The booking shows a cash balance due until collection, then both roles show the same paid amount and invoice number. |
| 8 | Retry checkout after dropping the first response, repeat completion and submit a second review. | The original booking is returned, completion side effects occur once and the second review is rejected. |

## Checks by change

- **Booking or pricing:** Compare the quote and checkout total for the same service and options. Exercise a cancellation or reschedule only from a status the UI allows.
- **Payments or payouts:** Use the [integration checks](INTEGRATIONS.md). Verify a successful and failed checkout, reconcile the matching booking and payment records, and check the refund or withdrawal state if the change touches it.
- **Admin notifications:** In the test fixture, return HTTP 503 for the Unread list. Check that an error with a keyboard-operable Retry replaces the list and that no empty message or totals appear. Retry with a successful response. Then delay the Unread response, switch to All, and verify that the late Unread response leaves the All results in place. Confirm an empty successful response still shows the empty state.
- **Partner OTP:** In an isolated fixture, request a code and submit an incorrect code. Verify that the inline error appears, the first digit field regains focus, and the error is exposed as an alert and associated with each digit field. Check that Change mobile number clears the error on return to sign-in.
- **Partner withdrawal dialog:** In a test environment, open Earnings with an available balance and a saved test payout method. Open Withdraw with the keyboard and confirm Close receives visible focus. Tab and Shift+Tab must keep focus away from the underlying Earnings screen. Escape and Close must dismiss the dialog and return focus to the Withdraw button. Repeat on narrow and desktop layouts. To exercise the fallback, repeat in iOS 15.0–15.3 or in an isolated desktop fixture with the native `showModal` and `close` methods disabled. A transfer is unnecessary for this check.
- **Favourite professionals:** In a customer fixture, fail the saved favourites request. Check that Retry is available by keyboard and loads the list. Confirm a successful empty response still shows the empty state.
- **UI and mobile:** Follow the [theme checks](UI_THEME.md#verify-before-opening-the-pr). Test with the phone keyboard open and verify the bottom navigation, main actions and back behaviour on the affected device or preview.
- **Admin coupons:** Simulate an unavailable coupon list on staging. Verify the screen announces the error, hides the coupon count and offers Retry. Restore the request, press Enter on Retry and verify the saved coupons appear. A successful empty response should show zero coupons without an error.
- **Customer profile:** Change the test customer's name and simulate a failed profile save. Verify the draft stays open, the saved profile stays unchanged and the screen announces the error. Restore the API, retry with the keyboard and verify the confirmed name appears.
- **Public sign-in:** Follow any Terms and Privacy Policy references from the affected customer or partner screen. Record missing links or unavailable pages before release.

Record the environment, build role, commit, pass/fail results and any blocked checks in the PR. See [local checks](../CONTRIBUTING.md#local-checks) for lint, build and automated tests.

## Android and payment release evidence

Record each result as pass, fail or blocked alongside the release SHA, deployed API revision, Android model/version and app role. Use staging builds signed with the same test key for upgrade checks. Keep OTPs, push tokens, addresses and payment credentials out of evidence.

| Check | Action and acceptance criteria |
|---|---|
| APK install and upgrade | Install each role on a clean device, sign in, then upgrade from the previous signed staging APK without clearing data. Verify the correct role launches, session survives, and the other role's app remains installed. Record both version codes. |
| OTP | Request and enter a real SMS code for each role when a staging sender is available. Record delivery time and whether the code works once. Debug-code login verifies the UI only. |
| GPS and dispatch | With location permission granted, use an available provider offering the selected service inside their configured radius. Confirm a second provider outside the radius cannot see the request. Deny permission and verify the user can recover through the available address or location controls. |
| Partner location update | In Partner Profile on staging, deny GPS permission and verify an error appears without changing the saved location. Grant permission, simulate a failed profile save, and check the same error appears. Retry with the save restored and confirm the displayed location updates and the error clears. |
| Push | On a physical partner device grant notification permission and background the app. Create an eligible request and compare the delivered notification with the booking in New Requests. Repeat after disabling push; verify in-app visibility separately. |
| Checkout recovery | Interrupt booking detail loading, reopen connectivity and tap Retry. Check the original booking and total appear and no order is created until Pay is tapped. |
| Razorpay and invoices | Use test-mode credentials. Dismiss a checkout and verify the booking stays unpaid. Complete a successful sandbox checkout, then complete the assigned service through the partner app. Compare booking ID, invoice number, status and amount on Customer and Partner. Run the cross-role check below for this booking and for the separate cash journey. |

Set `QA_CUSTOMER_TOKEN` and `QA_PROVIDER_TOKEN` in your local environment to the staging sessions for the booking owner and assigned partner. Run:

```sh
python scripts/qa/verify_booking_invoice.py "$QA_API_URL" "$QA_BOOKING_ID" 499.00 online
```

Supply the actual checkout amount. Use `cash` after recording cash collection. Both journeys must have `payment_status=paid` and both roles must report the same payment method. The script requests the same booking through each role's API and checks the completed status, expected payment state, total and matching invoice inputs. Record the visible invoice comparison separately. A missing staging gateway, SMS sender, push configuration or device should be recorded against the affected row.
