# Kedar Mechatronics — Security Specification

## 1. Data Invariants
1. **Zero Public PII Exposure**: `/inquiries`, `/customers`, `/quotations`, `/followups`, and `/settings/billing` contain personally identifiable or commercially sensitive data. Public visitors may NEVER `get`, `list`, `update`, or `delete` any of those documents.
2. **Public Inquiry Creation**: Unauthenticated visitors may ONLY `create` documents in `/inquiries/{inquiryId}` with `source == 'website_form'`, `status == 'new'`, strict schema validation (`hasAll` + `hasOnly`), bounded string sizes, valid timestamps (`== request.time`), and valid document IDs.
3. **Catalogue Integrity**: `/machines/{machineId}` is publicly readable for catalogue browsing, but only verified admins can create, update prices/specs, or delete machines.
4. **Verified Admin Gate**: Admin privileges require `request.auth != null && request.auth.token.email_verified == true` AND either matching the bootstrapped owner email (`yogeshmalviya2020@gmail.com`) or existing in `/admins/{request.auth.uid}`.
5. **Server Timestamp Enforcement**: `createdAt == request.time` on create and `updatedAt == request.time` on create/update; `createdAt` is immutable on update.
6. **Quotation Creator Integrity**: On quotation create, `createdBy == request.auth.uid`, and `createdBy` is immutable on update.
7. **No Shadow Fields / ID Poisoning**: All single-document operations validate `isValidId(id)` and every schema helper validates both `keys().hasAll(...)` and `keys().hasOnly(...)`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Anonymous Read Inquiries**: Unauthenticated `get`/`list` on `/inquiries`.
2. **Anonymous Read Customers**: Unauthenticated `list` on `/customers`.
3. **Signed-In Non-Admin Read Quotations**: Authenticated Gmail user (not admin) tries `list` on `/quotations`.
4. **Email Spoofing Attack**: User with `email == 'yogeshmalviya2020@gmail.com'` and `email_verified == false` tries to read `/inquiries`.
5. **Shadow Field Injection on Inquiry**: Public inquiry `create` includes extra key `isAdmin: true`.
6. **Status Shortcutting on Inquiry**: Public inquiry `create` sets `status: 'approved'` instead of `'new'`.
7. **Source Spoofing on Inquiry**: Public inquiry `create` sets `source: 'admin_entry'`.
8. **ID Poisoning**: Creating `/inquiries/` with a 200-char ID containing invalid characters (`../../hack`).
9. **Client Timestamp Tampering**: Creating inquiry with forged `createdAt` in the past.
10. **Catalogue Price Tampering**: Non-admin tries to `update` `/machines/km-1325` with `basePrice: 1`.
11. **Value Poisoning on Quotation**: Admin or non-admin submits `grandTotal: "hacked"` or `items` with 50 items (>20 limit).
12. **Self-Privilege Escalation**: Signed-in non-admin tries to create `/admins/{theirUid}`.
