# LuckySeva release smoke tests

Run the checks that match the change on an isolated staging environment or with a development backend. Use the customer, provider and admin builds with separate sessions and confirm they point to the same test API and database. Use test accounts and payment credentials.

## Prepare the test data

- One customer with a serviceable address and one provider who offers the exact service, has location coordinates and covers the address. Use a second provider outside the request's eligibility rules to check visibility.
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

## Checks by change

- **Booking or pricing:** Compare the quote and checkout total for the same service and options. Exercise a cancellation or reschedule only from a status the UI allows.
- **Payments or payouts:** Use the [integration checks](INTEGRATIONS.md). Verify a successful and failed checkout, reconcile the matching booking and payment records, and check the refund or withdrawal state if the change touches it.
- **UI and mobile:** Follow the [theme checks](UI_THEME.md#verify-before-opening-the-pr). Test with the phone keyboard open and verify the bottom navigation, main actions and back behaviour on the affected device or preview.
- **Public sign-in:** Follow any Terms and Privacy Policy references from the affected customer or partner screen. Record missing links or unavailable pages before release.

Record the environment, build role, commit, pass/fail results and any blocked checks in the PR. See [local checks](../CONTRIBUTING.md#local-checks) for lint, build and automated tests.
