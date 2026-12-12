## What this changes

<!-- One concern per PR. What was wrong, and what you did about it. -->

## Why

<!-- The reasoning. A reviewer should not have to infer it from the diff. -->

## Checks run

- [ ] `npm run build --prefix frontend` succeeds
- [ ] `npm run verify:challans` — 22/22
- [ ] `npm run verify:cgpa` — 200/200
- [ ] `npm run smoke` — pass
- [ ] `npm run loadtest` — zero overbooking *(required if `routes/registrations.js` changed)*

## Invariants

- [ ] No SQL projection now returns a password hash or an exam `correctIndex`
- [ ] Seat allocation still relies on the atomic conditional `UPDATE`, the `no_overbooking` CHECK and `uniq_active_reg`
- [ ] No secret, `.env` file or real connection string is committed

## Screenshots

<!-- For UI changes. Delete if not applicable. -->
