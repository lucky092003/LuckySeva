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

## Android push for Customer and Partner

LuckySeva uses Firebase Cloud Messaging (FCM) to deliver booking notifications to both Android apps. FastAPI on Render sends the notifications, and the GitHub Actions APK workflow supplies Firebase client configuration to both builds.

| What | Where | Value |
|---|---|---|
| Firebase project | Firebase Console | `luckyseva-eb804` |
| Customer Android app | Firebase project settings | `com.luckyseva.app` |
| Partner Android app | Firebase project settings | `com.luckyseva.partner` |
| Backend project ID | Render → LuckySeva-APP → Environment | `FCM_PROJECT_ID=luckyseva-eb804` |
| Backend sender credentials | Render → LuckySeva-APP → Environment | `FCM_CREDENTIALS_JSON` contains the full Firebase service-account JSON |
| Android client configuration | GitHub → LuckySeva → Settings → Secrets and variables → Actions → Repository secrets | `FIREBASE_ANDROID_CONFIG_JSON` contains the full `google-services.json` with both Android clients |

### 1. Check the Firebase apps

1. Open [Firebase project settings](https://console.firebase.google.com/project/luckyseva-eb804/settings/general) and select **General → Your apps**.
2. Verify that LuckySeva Customer and LuckySeva Partner are registered with the package IDs above. If either is missing, select **Add app → Android** and register it in the same project.

### 2. Configure the backend sender on Render

1. In Firebase, open **Project settings → Service accounts → Firebase Admin SDK**. If you already have the service-account JSON for this project, reuse it. Otherwise, select **Generate new private key** and download the JSON.
2. Open [LuckySeva-APP on Render](https://dashboard.render.com/web/srv-daras7vlk1mc738pidi0/env), then select **Environment → Edit**.
3. Set `FCM_PROJECT_ID` to `luckyseva-eb804`. Set `FCM_CREDENTIALS_JSON` to the full contents of the downloaded service-account JSON, including the outer braces.
4. Select **Save only** if the code is still awaiting merge. The next backend deploy will load the saved values.

Keep the service-account JSON in Render. Exclude it from GitHub, frontend environment variables, screenshots, and logs.

### 3. Configure both APK builds in GitHub Actions

1. In Firebase **General → Your apps**, select **LuckySeva Partner** and click **google-services.json** under **SDK setup and configuration**.
2. Open the downloaded JSON. Verify that `project_info.project_id` is `luckyseva-eb804` and the `client` array contains both package IDs under `client_info.android_client_info.package_name`.
3. If the file contains only the Partner client, download the Customer config from the same project. Keep one `project_info` object and include both complete client objects in one `client` array. Check that the project ID and project number match before combining.
4. Open [GitHub Actions secrets](https://github.com/lucky092003/LuckySeva/settings/secrets/actions). Under **Repository secrets**, select **New repository secret**. Enter `FIREBASE_ANDROID_CONFIG_JSON` as the name, paste the full Android JSON as the value, and select **Add secret**.

The workflow writes the client config to `android/app/google-services.json` before building both roles. For local builds, put the file at that same path and run Capacitor sync for each role before Gradle.

### 4. Deploy and check the release

1. Confirm both configurations are saved before merging the push changes to `master`.
2. After `master` CI passes, check that Render deploys the merged backend commit. If the environment values were saved after that deploy, redeploy the current backend so it loads them.
3. In GitHub Actions, open the **Android APKs** run for the merged commit. Check **Configure Firebase Android messaging** and verify that it did not print the notice about an unset config.
4. Confirm the run published both signed APKs to [android-latest](https://github.com/lucky092003/LuckySeva/releases/tag/android-latest). Check the source commit in the release notes so you test the updated build. See the [release guide](RELEASE.md) for signing and manual builds.

### 5. Test both apps on Android

1. Install the Customer and Partner APKs on a Google Play-enabled Android device. Sign in with test accounts and grant Android notification permission.
2. Create a test booking for an eligible Partner and verify the Partner receives a new-booking notification. Accept the booking from the Partner app and verify the Customer receives the booking update. Test delivery with the receiving app in the foreground and background.
3. In **Profile → Settings**, turn push off and repeat the event. Turn push back on and repeat again to verify delivery resumes.
4. Compare the phone result with the backend `push_outbox` record. `queued` does not confirm delivery. `sent` means Firebase accepted at least one token, so verify receipt on the phone too. If delivery fails, check the deployed Render environment, the APK run's Firebase step, and Android notification permissions.

This walkthrough covers native Android push. Browser push has its own Firebase web configuration and VAPID key.
