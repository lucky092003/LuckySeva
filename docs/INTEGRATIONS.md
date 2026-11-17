# LuckySeva integrations

Configure these values on the FastAPI backend. Keep gateway credentials, webhook secrets, Firebase service account JSON and the Gemini key out of frontend variables, screenshots and logs. Use isolated test accounts and credentials when verifying integrations.

| Integration | Configuration | Verify |
|---|---|---|
| Razorpay checkout | Set `PAYMENTS_ENABLED=true` with both `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. For webhook processing, set the matching `RAZORPAY_WEBHOOK_SECRET` and configure the gateway to call `POST /payments/webhook` on the backend. | Confirm `GET /payments/config` reports online checkout enabled. Run a test checkout and check the booking and payment status after verification. Exercise a cancelled or failed attempt and confirm the booking does not become paid. |
| RazorpayX payouts | The payout gateway uses the same Razorpay key pair and needs `RAZORPAYX_ACCOUNT_NUMBER` for money-out. Check the provider's saved UPI or bank destination before testing. | Use an isolated payout test setup. Match the withdrawal status and transfer reference against the gateway. With gateway keys absent, an `INST-…` reference represents an internal ledger settlement and no gateway transfer. |
| Firebase Cloud Messaging | The backend reads `FCM_PROJECT_ID` and `FCM_CREDENTIALS_JSON` and needs `firebase-admin` available. The Android build uses `android/app/google-services.json` when present. Use app registration and credentials for the same Firebase project. | On the affected native role, grant notification permission and trigger a booking event. Check delivery and the `push_outbox` result. A queued event alone does not prove device delivery. |
| Gemini assistant | Set backend `AI_API_KEY` and optionally override `AI_MODEL`. Both customer and provider use the FastAPI assistant routes. | Open the assistant in each affected role and send a test request. The backend returns a configuration error when the key is missing. |
| Phone OTP | The current auth handler supports local verification through an internally generated code. Outbound SMS is a pending integration. Keep `OTP_DEBUG` and `OTP_BYPASS` off for deployments. | Verify OTP generation and consumption locally using [setup](SETUP.md). Record live SMS delivery separately once an integration is available. |

**Payouts and checkout have separate enablement.** `PAYMENTS_ENABLED=false` disables online checkout. RazorpayX still considers the gateway configured when the Razorpay key pair is present. Use an isolated environment without live credentials for payout smoke tests.

See the [API reference](API.md#payments-razorpay), [deployment guide](DEPLOYMENT.md) and [QA smoke tests](QA_SMOKE_TESTS.md) for endpoint details and release verification.
