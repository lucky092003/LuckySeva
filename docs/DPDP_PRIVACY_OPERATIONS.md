# LuckySeva Privacy Policy and DPDP Implementation

The [LuckySeva Privacy Policy](../frontend/public/privacy-policy.html) is the public policy for the LuckySeva Customer and Partner apps. The **Digital Personal Data Protection Act, 2023 (DPDP Act)** is the Indian law that informs this policy and the related privacy request processes described in this guide.

## Current implementation in PR #144

- The Customer and Partner apps show an English and Hindi Privacy Notice on landing and signup screens and under **Privacy & Your Data** in profile settings. The notice links to the bundled [full Privacy Policy](../frontend/public/privacy-policy.html), which is written in English.
- Users can select **Request account deletion** in profile settings or use the [public account deletion page](../frontend/public/account-deletion.html). Both options open a draft addressed to `support@luckyseva.com`. The user sends the email to start the request.
- The Admin Panel has no dedicated Privacy Requests queue in this PR. The support team handles requests through the inbox, verifies account ownership, and records the outcome and any required retention by following the process below.
- Confirm that the public pages are deployed and test inbox delivery and deletion for both account types before release.

## Before enabling the notice in production

- Confirm the legal operator name and the public privacy contact. Send a test request to support@luckyseva.com from an external email account and confirm the team can receive, acknowledge and track it. Assign an owner and backup, and keep the mailbox access restricted.
- Verify the notice against the production data inventory, including OTP delivery, hosting, geolocation, booking details visible to partners, reviews, payment details, and partner verification data. Confirm vendor responsibilities and access permissions. Review Aadhaar collection and eligible alternatives with Indian counsel before relying on it for verification.
- Check the final notice, Indian-language access requirements, lawful basis for each use, and treatment of users under 18. Where processing relies on consent, implement an affirmative purpose-specific choice, record the notice version and decision, and make withdrawal comparably easy. Keep any optional marketing choice separate.
- Confirm retention and erasure rules per data category with counsel. Document why anything is retained, for how long, and who can access it. Cover production data, service providers, exports and backups. Test that deleting or anonymizing records preserves legally required booking or payment records.

## Handle incoming privacy requests

1. Acknowledge the email and assign a restricted ticket with request type, date, owner and due date. Use the published grievance response window and applicable deadlines.
2. Verify control of the account through the existing account verification channel before releasing, correcting or deleting data. Do not collect OTPs, full identity numbers or bank details over email.
3. Process the request in the relevant systems, including vendors where applicable. For erasure or withdrawal, confirm the scope and any required retention, then document completion. Explain the outcome and escalation route to the requester. Store only the minimum handling record.
4. For a suspected breach, restrict access, preserve evidence, assess affected data and users, and follow the applicable notification requirements for the Data Protection Board and affected users. Keep verified contacts and an incident owner available.

The app opens a draft in the user's email app. Receipt occurs when the user sends that email and the mailbox accepts it. Erasure, consent decisions, and request tracking require operational handling.

## Verify before release

- On customer and partner web and Android builds, open the notice from the landing page and signup, switch between English and Hindi, and close it with the close button. Check focus return and keyboard dismissal on web.
- In customer and partner profile settings, open Privacy & Your Data and exercise each request link with a test email client. Check the subject, verify that no account data is prefilled, and confirm email delivery and routing.
- Walk through one access request, one erasure request with an applicable retention exception, and a simulated breach with the assigned owners.

Official sources: [DPDP Act, 2023](https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c42aa5.pdf), [DPDP Rules, 2025](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf), and [commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf).

## Google Play release

Deploy the public pages to the customer site and verify they return the correct content over HTTPS when signed out. Use these URLs in the Privacy policy and Account deletion fields for both app listings, after confirming their production deployment.

- Privacy policy: https://www.luckyseva.in/privacy-policy.html
- Account deletion: https://www.luckyseva.in/account-deletion.html

Complete each app's Data safety form from that build's actual collection, sharing, and permissions. Compare the listing names to the public pages. Verify the help inbox and complete a test deletion for each role before submission. Ensure Play reviewers can reach gated screens with reusable review access and instructions in App access. Keep any review credentials in Play Console.

Upload the signed release Android App Bundle for each app to an internal test track. On a clean install, test receipt and verification of a real OTP, new-account signup, existing-account login, invalid and expired OTP handling, and account deletion request delivery against the production API. CI APK builds do not verify live OTP delivery. Review the Play pre-launch report and resolve any blocking issues before requesting production review.

[Google Play user data policy](https://support.google.com/googleplay/android-developer/answer/10144311)

## Remaining compliance evidence

- Verify live configuration and document the approved data inventory, legal basis, processors, retention periods and deletion procedures. The existing product retention table is a proposal and does not establish what production currently enforces.
- Review the need for full service addresses and precise coordinates before a partner accepts a booking. The current open feed uses coordinates for proximity and shows the service address. If a coarse location and server-calculated distance meet operational needs, replace those fields before publishing the final notice.
- Verify who can read partner identity numbers. The KYC API persists the submitted number. Confirm whether it is necessary, which documents may be collected, and how to restrict access, mask it and erase existing values according to the approved retention plan.
- Record one end-to-end customer and one partner access, correction and erasure request in a test environment. Include session invalidation, retained records and processor-side handling. An email submission is only the start of this process.
- Document the grievance response window, consent and withdrawal evidence for each consent-based purpose, and the age policy or verified parent consent procedure. For the breach drill, validate immediate notification steps and the Rule 7 follow-up deadline with the incident owner.
