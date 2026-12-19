# Account moderation and suspension appeals

Local implementation; do not push or deploy until requested.

- Super Admin has full access. Admins need USERS to suspend, restore and review appeals; LISTINGS to delete listings. Public login never grants administration access. Administrative accounts remain managed through Super Admin controls.
- Delete listing requires a reason and confirmation. It uses the existing DELETED/is_active=false pattern and audit trail. Search, public URLs, photos and posters follow existing eligibility checks. Restoration of an account does not restore deleted or separately restricted listings.
- Suspension revokes sessions, stops normal API access and hides the user's listings. Correct credentials disclose the suspension message; wrong passwords do not disclose account status.
- /suspension-appeal allows password-verified status checks and a 20–2000 character request. No normal session or token is issued. Credentials remain in component form memory, never local storage. Requests use POST, no-store and the existing application header protection. Hashed email/IP buckets use the existing 10 attempts/15 minutes limit.
- At most one OPEN/IN_REVIEW appeal per account (account row lock). Users can read only their own latest 20 requests and replies, including after restoration.
- Admin Users shows pendingAppeals and PENDING_APPEAL filter. User details show requests. A nonblank reply is required for IN_REVIEW, ACCEPTED or REJECTED. Accept restores the account, reject keeps it suspended. Final decisions cannot be changed by replaying stale requests. All actions are audited.
- V13 adds suspension_appeals; no production migration has been run for this work.

Validation: real local MySQL transactional moderation/appeal tests, MVC request-security tests, frontend lint/build and browser interaction tests. Browser UI fixtures are mocked; backend behavior is independently checked against local MySQL.
