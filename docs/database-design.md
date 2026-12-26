# Database design (ERD)

Yatri Sathi stores its data in MongoDB Atlas (AWS Mumbai region). Each box below is a
collection, defined as a Mongoose model in [`server/src/models/`](../server/src/models/).

## Entity relationship diagram

```mermaid
erDiagram
    USER ||--o{ LISTING : "owns (host/guide)"
    USER ||--o{ BOOKING : "makes (traveller)"
    USER ||--o{ REVIEW : writes
    USER ||--o{ MEMORY : writes
    USER }o--o{ CONVERSATION : "takes part in"
    USER ||--o{ MESSAGE : sends
    USER ||--o{ DISPUTE : opens
    USER ||--o{ PAYOUT : "receives (host)"
    USER ||--o{ REPORT : files
    USER ||--o{ AUTH_CHALLENGE : "signs in with"
    USER ||--o{ PASSWORD_RESET : "resets with"
    LISTING ||--o{ SLOT : has
    LISTING ||--o{ BOOKING : "is booked in"
    LISTING ||--o{ REVIEW : receives
    LISTING }o--o{ FESTIVAL : "linked to"
    LISTING |o--o{ CONVERSATION : "is about"
    SLOT ||--o{ BOOKING : holds
    BOOKING ||--o| REVIEW : "gets (once completed)"
    BOOKING |o--o{ MEMORY : inspires
    BOOKING ||--o{ DISPUTE : "may have"
    BOOKING }o--o| PAYOUT : "paid out in"
    FESTIVAL |o--o{ MEMORY : tags
    CONVERSATION ||--o{ MESSAGE : contains

    USER {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash "private"
        string role "traveller|host|guide|admin"
        string country
        string bio
        string avatarUrl
        string[] languages
        string area "hosts and guides: general area, never the address"
        number experienceYears "hosts and guides"
        string[] regions "guides: trekking regions"
        object verification "status, submittedAt, licenceNo, licenceExpiry, approvedLicenceExpiry, idDocKey (private), idDocBackKey (private), licenceDocKey (private), rejectionReason, reviewedBy, reviewedAt"
        boolean isSuspended
        date suspendedAt
        ObjectId suspendedBy FK
        number sessionVersion "bumped on password reset: older sessions stop working"
        boolean emailVerified
        object twoStep "enabled, method (email|totp), totpSecret (private, encrypted), backupCodes (private, hashed), trustVersion"
    }
    PASSWORD_RESET {
        ObjectId _id PK
        ObjectId user FK
        string tokenHash UK "private, HMAC of the emailed token"
        date usedAt "single use"
        date expiresAt "TTL: removed after 30 minutes"
    }
    AUTH_CHALLENGE {
        ObjectId _id PK
        ObjectId user FK
        string purpose "signup | login | setup"
        string method "email | totp"
        string codeHash "private, HMAC of the emailed code"
        date codeExpiresAt
        number attempts
        date lockedUntil
        date expiresAt "TTL: removed after 30 minutes"
    }
    LISTING {
        ObjectId _id PK
        ObjectId owner FK
        string type "experience|trek"
        string title
        string description
        string category
        object location "area, city, point (exact: after payment), directions (private)"
        object[] photos
        number pricePerPerson "experiences, NPR"
        number pricePerDay "treks, NPR"
        number durationMins
        number durationDays
        number capacity
        string[] languages
        ObjectId[] festivals FK "confirmed"
        ObjectId[] suggestedFestivals FK
        string status "draft|pending|live|hidden"
        boolean ownerSuspended
        number ratingAverage
        number ratingCount
    }
    SLOT {
        ObjectId _id PK
        ObjectId listing FK
        date start
        date end
        number capacity
        number bookedCount
        boolean blocked
    }
    BOOKING {
        ObjectId _id PK
        ObjectId traveller FK
        ObjectId listing FK
        ObjectId slot FK
        number guests
        number amount "computed on server"
        string message
        string status "pending|paid_held|confirmed|completed|cancelled|refunded"
        object esewa "transactionUuid UK, refId, verifiedAt"
        date cancelledAt
        number refundAmount
    }
    FESTIVAL {
        ObjectId _id PK
        string nameEn
        string nameNe
        date start
        date end
        string region
        string[] categories
        string description
        string[] etiquette
        object[] keyDays
        boolean confirmed
        string dateSource
        ObjectId[] linkedListings FK
    }
    REVIEW {
        ObjectId _id PK
        ObjectId booking FK,UK
        ObjectId author FK
        ObjectId listing FK
        object ratings "overall, authenticity, hospitality, value (1-5)"
        string text
        boolean hidden
    }
    MEMORY {
        ObjectId _id PK
        ObjectId author FK
        ObjectId booking FK
        ObjectId festival FK
        string title
        string story
        object[] photos
        string visibility "private|public"
    }
    CONVERSATION {
        ObjectId _id PK
        ObjectId[] participants FK "exactly two"
        ObjectId listing FK
        date lastMessageAt
    }
    MESSAGE {
        ObjectId _id PK
        ObjectId conversation FK
        ObjectId sender FK
        string text
        date readAt
    }
    DISPUTE {
        ObjectId _id PK
        ObjectId booking FK
        ObjectId openedBy FK
        string claim
        string response
        string status "open|resolved"
        string decision "full_refund|partial_refund|no_refund"
        number refundAmount
        ObjectId decidedBy FK
    }
    PAYOUT {
        ObjectId _id PK
        ObjectId host FK
        ObjectId[] bookings FK
        number amount
        string method "esewa|bank_transfer|cash"
        string reference
        ObjectId recordedBy FK
        date paidOn
    }
    REPORT {
        ObjectId _id PK
        ObjectId reporter FK
        string targetType "Listing|Review|Memory|Message"
        ObjectId target FK
        string reason
        string status "open|actioned|dismissed"
        ObjectId handledBy FK
    }
```

All collections also have `createdAt` and `updatedAt` timestamps.

## Field visibility (public vs private)

| Field                             | Rule                                                                       | How it is enforced                                                         |
| --------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `User.passwordHash`               | Never returned by any endpoint                                             | `select: false` + removed in `toJSON`                                      |
| `User.verification.idDocKey`      | Never returned; only an admin can request a short-lived signed S3 URL      | `select: false` + removed in `toJSON`                                      |
| `User.verification.idDocBackKey`  | Same as `idDocKey` (the back of the ID, when it has one)                   | `select: false` + removed in `toJSON`                                      |
| `User.verification.licenceDocKey` | Same as `idDocKey`                                                         | `select: false` + removed in `toJSON`                                      |
| `User.twoStep.totpSecret`         | Never returned; encrypted with AES-256-GCM                                 | `select: false` + removed in `toJSON`                                      |
| `User.twoStep.backupCodes`        | Never returned; only HMAC hashes are stored                                | `select: false` + removed in `toJSON`                                      |
| `AuthChallenge.codeHash`          | Never returned; the emailed code is only stored as an HMAC hash            | Not part of any response; documents expire after 30 minutes (TTL index)    |
| `PasswordReset.tokenHash`         | Never returned; the emailed reset token is only stored as an HMAC hash     | Not part of any response; documents expire after 30 minutes (TTL index)    |
| `Listing.location.directions`     | Only shown to a traveller with a paid booking (`paid_held` or later)       | `select: false` + removed in `toJSON`; the booking controller adds it back |
| `Listing.location.point`          | Public endpoints return the approximate area only; exact pin after payment | Rounded/omitted in the public listing controller                           |
| `Booking.amount`                  | Never accepted from the client                                             | Computed on the server from slot price × guests                            |

`hidePrivateFields` in [`server/src/models/plugins.js`](../server/src/models/plugins.js) is the
safety net: even if a controller forgets to remove a private field, it is stripped when the
document is sent as JSON. Tests in `server/tests/models.test.js` check this.

## Indexes

| Collection    | Index                                              | Used for                                    |
| ------------- | -------------------------------------------------- | ------------------------------------------- |
| User          | `email` (unique)                                   | Login, duplicate-email check                |
| User          | `role` + `verification.status`                     | Admin verification queue                    |
| AuthChallenge | `user`; `expiresAt` (TTL)                          | Pending sign-in codes, removed after 30 min |
| PasswordReset | `tokenHash` (unique); `user`; `expiresAt` (TTL)    | Reset links, removed after 30 min           |
| Listing       | text: `title`, `description`, `category`           | Keyword search                              |
| Listing       | `location.point` (2dsphere)                        | Map pins / nearby search                    |
| Listing       | `status` + `type` + `category`                     | Search filters                              |
| Listing       | `owner`, `festivals`                               | Host dashboard, festival pages              |
| Slot          | `listing` + `start`                                | Availability calendar, date filter          |
| Booking       | `traveller` + `createdAt`                          | Booking history                             |
| Booking       | `listing` + `status`, `slot`                       | Host bookings, capacity checks              |
| Booking       | `esewa.transactionUuid` (unique, sparse)           | Stops the same payment being used twice     |
| Festival      | `start` + `end`, `region`                          | Festival calendar, matching                 |
| Review        | `booking` (unique)                                 | One review per completed booking            |
| Review        | `listing` + `createdAt`                            | Listing page reviews                        |
| Memory        | `author` + `createdAt`, `visibility` + `createdAt` | My Memories, public feed                    |
| Conversation  | `participants` + `lastMessageAt`                   | Inbox                                       |
| Message       | `conversation` + `createdAt`                       | Chat history                                |
| Dispute       | `status` + `createdAt`, `booking`                  | Admin dispute queue                         |
| Payout        | `host` + `paidOn`, `bookings`                      | Earnings page, "already paid out" check     |
| Report        | `status` + `createdAt`, `targetType` + `target`    | Moderation queue                            |

## Key rules from the model

- A **review** needs a booking whose status is `completed`. Only one review per booking is allowed.
- A **booking** becomes `paid_held` only after the eSewa signature and the status-check API
  both confirm the payment. Funds count as held until the experience is `completed`.
- A **payout** is recorded by an admin after paying the host outside the app. A booking is
  "paid out" when it appears in some `Payout.bookings[]`.
- **Slot** capacity: `bookedCount` must never go above `capacity`. Booking uses an atomic
  `$inc` with a capacity condition, so two travellers can't take the last place at once.
