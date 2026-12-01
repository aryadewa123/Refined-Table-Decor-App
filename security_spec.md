# Papavero Atelier Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}/private/{infoId}`, `/users/{userId}/recaps/{recapId}`, and `/users/{userId}/props/{propId}` requires a valid parent `/users/{userId}` root document belonging to `request.auth.uid`.
2. PII (`email`) is isolated to `/users/{userId}/private/{infoId}` and readable/writable solely by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
3. All writes require verified Google authentication (`request.auth != null && request.auth.token.email_verified == true`), strict field allowlisting (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update), bounded string sizes, numeric bounds, and server timestamps (`request.time`).
4. Immutable identity & creation fields (`uid`, `ownerUid`, `id`, `createdAt`) cannot change after document creation.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/users/uid1/recaps/rec1`.
2. Authenticated user `uid2` reading `/users/uid1/private/contact` (PII cross-tenant read).
3. Authenticated user creating `/users/uid1/recaps/rec1` with `ownerUid: "uid2"` (identity spoofing).
4. Authenticated user writing with `email_verified: false`.
5. Shadow-field injection (`isAdmin: true`) on `/users/uid1`.
6. Shadow-field injection (`extraRole: "manager"`) on `/users/uid1/recaps/rec1` create or update.
7. Oversized string (> 600 chars) in `notes` or 1.5KB junk ID in `{recapId}` (ID poisoning / Denial of Wallet).
8. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`.
9. Updating immutable `ownerUid` or `createdAt` during recap update.
10. Invalid `zone` enum string outside the 4 atelier zones.
11. Creating `/users/uid1/recaps/rec1` when parent `/users/uid1` does not exist (orphaned child).
12. Blanket `list` attempt by `uid2` on `/users/uid1/recaps`.
