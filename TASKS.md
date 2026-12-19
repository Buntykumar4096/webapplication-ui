# Development checklist

- [x] Database-backed registration, login, JWT access and rotating refresh credentials.
- [x] Property creation with authenticated owner, validated photos and MySQL storage.
- [x] Public location, rent, type and radius search; owner listings and saved rooms.
- [x] Opt-in phone disclosure to authenticated users.
- [x] Frontend type checking, backend compilation and photo validation unit tests.
- [x] Frontend fully migrated to Tailwind theme tokens, shared Radix/shadcn-style controls, feature components, hooks and domain API modules.
- [x] Browser workflow against MySQL: owner/tenant signup and login, photo upload, owner profile cards, budget/radius search, saved rooms and consented contact.
- [x] Backend reorganized to the supplied Plasmit Java/Spring pattern: feature controllers, services, named-parameter JDBC repositories, request/response DTOs, mappers, shared storage and security filters.
- [ ] Verify MySQL migrations, repository queries and complete workflows with integration and end-to-end tests.
- [ ] OTP, email verification, password recovery and rate limiting.
- [ ] Listing editing, availability, moderation, reports, enquiries and visits.
- [ ] Production object storage, security review, auditing, monitoring, backups and deployment.
- [ ] Remaining functionality in the original product brief.

Earlier browser-only demo data is not automatically migrated. This implementation is not production-ready.
