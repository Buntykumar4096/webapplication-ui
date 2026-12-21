# Mobile room search filters

The mobile search card shows location, Near me, Filters and Search rooms. Budget and room type are inside the category panel, alongside Availability and Tenants. Desktop retains its main budget and room type fields.

- Budget accepts a custom maximum monthly rent, with quick presets.
- Availability offers Available (`NOW`) and Upcoming (`UPCOMING`). Reset all clears the availability constraint (`ALL`).
- Upcoming accepts an optional preferred move-in date. With a date, only future upcoming vacancies expected on or before that date match. Without a date, all future upcoming vacancies match. Available/occupied rooms are not included in Upcoming.
- Tenants maps Boys, Girls and Family to the owner's existing Boys Only, Girls Only and Family Only badges. Anyone imposes no tenant restriction. Filtering occurs on the backend before pagination.
- Distance remains optional under Availability; None is the default. Existing GPS/map-sharing privacy rules remain in force.
- Reset all clears filters while preserving the entered location. Close retains selections until the next search.

The search API adds optional `tenant=BOYS|GIRLS|FAMILY|ANYONE` and `availability=UPCOMING`, plus optional `moveInDate=YYYY-MM-DD`. Older availability API values remain supported for compatibility. No database schema changes are required.

Validation: real local MySQL upcoming-vacancy/tenant integration tests (transactional rollback), service validation tests, responsive browser tests, mobile touch filter/search/reset tests and existing vacancy/search/navigation flows.
