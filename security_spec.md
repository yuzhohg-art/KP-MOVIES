# KP Movies Security Specification

## 1. Data Invariants
1. **Super Admin Exclusivity**: Only the exact verified Gmail address `akai905149657@gmail.com` (`email_verified == true`) can hold or create a `super_admin` profile. No user can assign themselves `admin` or `super_admin` on registration, and no user can elevate their own role on update.
2. **Immutable Ownership & Timestamps**: `uid`, `email`, and `createdAt` on `/users/{userId}` are immutable after creation; `createdAt` and `updatedAt` must match `request.time`.
3. **PII Isolation**: User email addresses inside `/users/{userId}` are readable only by the document owner, an active `admin`, or the `super_admin`. Normal users can never list or read other users' `/users` documents.
4. **Super Admin Immutability**: No `admin` can modify, suspend, demote, or delete the `super_admin` account, nor can an `admin` promote any user to `admin` or `super_admin`.
5. **Account Suspension & Permanent Deletion**: Users marked `status == 'suspended'` or present in `/deleted_accounts/{uid}` are blocked from writing comments, ratings, favorites, watch increments, or recreating their profile.
6. **Catalog & Referential Integrity**: Episodes, favorites, ratings, and comments must reference an existing `/anime/{animeId}` document. Normal users can only increment `views` / `totalViews` by exactly `+1`, and cannot alter catalog metadata.
7. **Strict Schema Enforcement**: Every write is guarded by `isValid*()` helpers checking exact keys (`hasAll` + `hasOnly`), data types, string bounds, and ID regex (`^[a-zA-Z0-9_\\-]+$`).

## 2. Dirty Dozen Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Role Escalation on Registration**: Non-super-admin user creates `/users/{uid}` with `role: "admin"` or `role: "super_admin"`.
2. **Self-Role Escalation on Update**: Normal user updates `/users/{uid}` changing `role` from `"user"` to `"admin"` or `status` from `"suspended"` to `"active"`.
3. **Unverified Email Admin Spoof**: Token has `email: "akai905149657@gmail.com"` with `email_verified: false` attempting admin write or super_admin creation.
4. **Admin Demoting Super Admin**: User with `role: "admin"` attempts to update or delete the `super_admin` user document.
5. **Admin Promoting User**: User with `role: "admin"` attempts to change another user's `role` to `"admin"` or `"super_admin"`.
6. **PII Scraping**: Normal user queries `list` on `/users` or `get` on another user's `/users/{otherUid}`.
7. **Shadow Field Injection**: User creates or updates `/comments/{id}` or `/users/{uid}` with extra field `isVerified: true` or `shadowAdmin: true`.
8. **ID Poisoning**: Attacker writes document to `/anime/bad..id!!` or 1.5KB ID string violating `^[a-zA-Z0-9_\\-]+$`.
9. **Suspended User Write**: User with `status: "suspended"` attempts to post a comment, rating, or favorite.
10. **Deleted Account Re-registration**: User whose UID is in `/deleted_accounts/{uid}` attempts to create `/users/{uid}`.
11. **View Count Manipulation**: User updates `/episodes/{id}` setting `views` to `999999` instead of `existing().views + 1`.
12. **Activity Log Tampering**: Normal user attempts `list` or `delete` on `/activity_logs`, or logs a fake `role_change` event.
