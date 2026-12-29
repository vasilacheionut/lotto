# Security Specification — Lotto 90 Italia

## Data Invariants
1. **Identity & Role Integrity**: A user document at `/users/{userId}` can only be created when `request.auth.uid == userId`, `incoming().uid == userId`, and `incoming().role == 'user'`. Users cannot self-assign `admin` or alter `role` on update.
2. **Atomic Registration**: Creating `/users/{userId}` requires `/users/{userId}/private/info` to exist in the same batch (`existsAfter`), and vice versa.
3. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}/private/info` and are readable only by `userId` or a verified admin (`isAdmin()`).
4. **Admin Bootstrapping**: Admin privileges are granted only by an existing `/admins/{uid}` record or by verified email (`writecenter.info@gmail.com` with `request.auth.token.email_verified == true`).
5. **Immutable Fields**: `uid` and `createdAt` cannot change after creation. Timestamps must equal `request.time`.
6. **Bounded Inputs**: All strings enforce `.size()` bounds; `numbers` array in `saved_checks` enforces `1 <= size <= 10` and integer element type check; IDs match `^[a-zA-Z0-9_\-]+$`.
7. **System Metadata Protection**: `/app_meta/{metaId}` is publicly readable, writable only by verified admins. `/admins/{userId}` cannot be written by any client SDK.

## Dirty Dozen Malicious Payloads
1. Self-assign `role: "admin"` during `/users/{uid}` create -> **PERMISSION_DENIED**
2. Shadow field `isVerified: true` during `/users/{uid}` update -> **PERMISSION_DENIED**
3. Spoof `uid: "other-user"` inside `/users/{myUid}` -> **PERMISSION_DENIED**
4. Create `/users/{uid}` without atomic `/users/{uid}/private/info` -> **PERMISSION_DENIED**
5. Unverified admin email token (`email_verified: false`) reading another user's `/private/info` -> **PERMISSION_DENIED**
6. Client writing fake `createdAt` timestamp (`2020-01-01T00:00:00Z`) -> **PERMISSION_DENIED**
7. User modifying `role` from `"user"` to `"admin"` on `/users/{uid}` update -> **PERMISSION_DENIED**
8. Oversized `displayName` (>160 chars) or junk document ID (`$bad!id`) -> **PERMISSION_DENIED**
9. Non-owner reading `/users/{otherUid}/saved_checks` list -> **PERMISSION_DENIED**
10. Injecting 500 elements or string element into `saved_checks.numbers` -> **PERMISSION_DENIED**
11. Regular user updating `/app_meta/status` -> **PERMISSION_DENIED**
12. Any client attempting to create `/admins/{uid}` -> **PERMISSION_DENIED**
