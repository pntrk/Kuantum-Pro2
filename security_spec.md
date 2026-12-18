# Security Specification — Live Kiosk Boards (`kiosk_boards`)

## 1. Data Invariants
1. Every document in `kiosk_boards/{boardId}` must use a valid ID (`^[a-zA-Z0-9_-]+$`, 4..64 chars) matching `boardId` in the document body.
2. Only a signed-in user with a verified email (`request.auth.token.email_verified == true`) can create, update, delete, or list `kiosk_boards`.
3. `ownerUid` must equal `request.auth.uid` on creation and remain immutable across updates (`incoming().ownerUid == existing().ownerUid`).
4. `boardId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. No PII (`email`, `phone`, `address`) or shadow fields may be written; `keys().hasAll(...)` + `keys().hasOnly(...)` + `affectedKeys().hasOnly(...)` enforce strict schema boundaries.
6. Public unauthenticated `list` queries are strictly forbidden; `get` is permitted only on a specific valid `boardId` when `resource != null && existing().isPublished == true`.

## 2. The "Dirty Dozen" Attack Payloads (Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Create:** `request.auth == null` creating `kiosk_boards/knt_test1` -> DENIED.
2. **Unverified Email Create:** `email_verified == false` attempting `create` -> DENIED.
3. **Identity Spoofing:** Verified user `uid_A` creating board with `ownerUid: "uid_B"` -> DENIED.
4. **Shadow Field Injection (Create):** Payload with extra `"isAdmin": true` key -> DENIED (`hasOnly` check).
5. **Shadow Field Injection (Update):** Owner updating with extra `"ghostField": "x"` -> DENIED (`affectedKeys().hasOnly` + `isValidBoardPayload`).
6. **ID Poisoning:** Creating `/kiosk_boards/bad$id..!` or 200-char ID -> DENIED (`isValidId`).
7. **Timestamp Forgery (Create):** `createdAt` set to past client timestamp instead of `request.time` -> DENIED.
8. **Immutable Owner Tampering:** Owner attempting to change `ownerUid` on update -> DENIED.
9. **Immutable CreatedAt Tampering:** Owner modifying `createdAt` on update -> DENIED.
10. **Non-Owner Update/Delete:** Verified user `uid_B` updating or deleting `uid_A`'s board -> DENIED.
11. **Oversized/Invalid Value Poisoning:** `schoolName` > 200 chars, or `locations` > 50 items, or `radarSlots` > 8000 keys, or `v: 99` -> DENIED.
12. **Blanket List Scraping:** Unauthenticated client or non-owner calling `list` on `/kiosk_boards` -> DENIED (`allow list` requires `isVerifiedUser()` + `ownerUid == request.auth.uid` or bootstrapped admin).
