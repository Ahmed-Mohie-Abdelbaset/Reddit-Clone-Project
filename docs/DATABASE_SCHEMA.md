# Reddit Clone — Database Schema

**CSE 343 Web Development — Fall 2026 · Project Idea 1: Reddit Clone**

MongoDB database accessed through **Mongoose 8** (ODM). The schema consists of **7 collections**:

| Collection | Model | Purpose |
|---|---|---|
| `users` | `User` | Accounts, credentials, profile, community memberships |
| `communities` | `Community` | Subreddits, their moderator and member count |
| `posts` | `Post` | Posts, cached score, moderation flag, cached AI summary |
| `comments` | `Comment` | Comments (cached score) and nested replies (self-referencing tree) |
| `commentvotes` | `CommentVote` | One upvote/downvote per user per comment |
| `votes` | `Vote` | One upvote/downvote per user per post |
| `messages` | `Message` | Direct messages for the real-time chat |

```text
users ──< posts >── communities
  │          │
  │          ├──< comments >── users
  │          │        ├──< comments (parentCommentId)
  │          │        └──< commentvotes >── users
  │          └──< votes >── users
  ├──< communities (moderatorId)
  ├──<> communities (joinedCommunities[], embedded M:N)
  └──< messages (senderId / receiverId)
```

## Entity-Relationship Diagram

![Reddit Clone ERD](./reddit_clone_erd.png)

### Mermaid source (renders on GitHub)

```mermaid
erDiagram
    USER ||--o{ POST : "writes (authorId)"
    USER ||--o{ COMMENT : "writes (authorId)"
    USER ||--o{ VOTE : "casts (userId)"
    USER ||--o{ COMMUNITY : "moderates (moderatorId)"
    USER }o--o{ COMMUNITY : "joins (joinedCommunities[])"
    USER ||--o{ MESSAGE : "sends (senderId)"
    USER ||--o{ MESSAGE : "receives (receiverId)"
    COMMUNITY ||--o{ POST : "contains (communityId)"
    POST ||--o{ COMMENT : "has (postId)"
    POST ||--o{ VOTE : "receives (postId)"
    COMMENT ||--o{ COMMENTVOTE : "receives (commentId)"
    USER ||--o{ COMMENTVOTE : "casts (userId)"
    COMMENT ||--o{ COMMENT : "replies (parentCommentId)"

    USER {
        ObjectId _id PK
        string username UK "unique, lowercase, 3-50 chars, ^[a-z0-9][a-z0-9_]*$"
        string email UK "unique, lowercase, max 100"
        string passwordHash "bcrypt hash"
        string bio "max 500, default empty"
        string avatarUrl "default empty"
        ObjectIdList joinedCommunities FK "refs communities (M:N, embedded array)"
        date createdAt
        date updatedAt
    }

    COMMUNITY {
        ObjectId _id PK
        string name UK "unique, lowercase, 2-50 chars, ^[a-z0-9][a-z0-9_]*$"
        string description "max 500, default empty"
        ObjectId moderatorId FK "refs users (creator = moderator)"
        number memberCount "denormalized, default 1, min 0"
        date createdAt
        date updatedAt
    }

    POST {
        ObjectId _id PK
        string title "required, 1-300 chars"
        string content "max 10000, default empty"
        ObjectId authorId FK "refs users"
        ObjectId communityId FK "refs communities"
        number score "denormalized vote score, default 0"
        boolean isRemoved "soft delete by moderator, default false"
        string aiSummary_text "cached AI summary, nullable"
        date aiSummary_generatedAt "nullable"
        date editedAt "nullable"
        date createdAt
        date updatedAt
    }

    COMMENT {
        ObjectId _id PK
        ObjectId postId FK "refs posts"
        ObjectId authorId FK "refs users"
        ObjectId parentCommentId FK "refs comments, nullable (top-level comment)"
        string content "required, trimmed, max 10000 chars"
        number score "denormalized comment vote score, default 0"
        boolean isRemoved "soft delete, default false"
        date createdAt
        date updatedAt
    }

    COMMENTVOTE {
        ObjectId _id PK
        ObjectId userId FK "refs users"
        ObjectId commentId FK "refs comments"
        number value "enum: 1 (upvote) or -1 (downvote)"
        date createdAt
        date updatedAt
    }

    VOTE {
        ObjectId _id PK
        ObjectId userId FK "refs users"
        ObjectId postId FK "refs posts"
        number value "enum: 1 (upvote) or -1 (downvote)"
        date createdAt
        date updatedAt
    }

    MESSAGE {
        ObjectId _id PK
        ObjectId senderId FK "refs users"
        ObjectId receiverId FK "refs users"
        string content "required, trimmed"
        boolean isRead "read receipt flag, default false"
        date createdAt
    }
```

---

## 1. Data dictionary

### 1.1 `users` — `server/models/User.js`

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | ObjectId | PK, auto | Primary key |
| `username` | String | required, **unique**, trim, lowercase, 3–50 chars | Must match `^[a-z0-9][a-z0-9_]*$`; reserved names rejected (`search`, `profile`, `me`, `login`, `register`, `admin`, `api`) |
| `email` | String | required, **unique**, trim, lowercase, max 100 | |
| `passwordHash` | String | required | bcrypt hash (salt rounds 10); never returned to clients |
| `bio` | String | default `""`, max 500 | Editable from profile |
| `avatarUrl` | String | default `""` | Validated `http(s)://` URL in `PUT /api/users/profile` |
| `joinedCommunities` | `[ObjectId]` | ref `Community`, default `[]` | Many-to-many membership, **embedded array**; source of truth for membership |
| `createdAt`, `updatedAt` | Date | timestamps | |

### 1.2 `communities` — `server/models/Community.js`

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | ObjectId | PK, auto | |
| `name` | String | required, **unique**, trim, lowercase, 2–50 chars | `^[a-z0-9][a-z0-9_]*$`; reserved names rejected (`search`, `create`, `new`, `popular`, `all`, `api`) |
| `description` | String | default `""`, max 500 | Only the moderator can edit it |
| `moderatorId` | ObjectId | required, ref `User` | The creator is the moderator |
| `memberCount` | Number | default `1`, min `0` | Denormalized counter from `users.joinedCommunities`; the moderator cannot leave |
| `createdAt`, `updatedAt` | Date | timestamps | |

Indexes: `{ name: "text" }` (declared in the model; the search endpoints use escaped case-insensitive regex queries).

### 1.3 `posts` — `server/models/Post.js`

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | ObjectId | PK, auto | |
| `title` | String | required, trim, 1–300 chars | |
| `content` | String | default `""`, max 10 000 chars | Optional body |
| `authorId` | ObjectId | required, ref `User` | |
| `communityId` | ObjectId | required, ref `Community` | Only members of the community may post |
| `score` | Number | default `0` | Denormalized sum of `votes.value`; updated atomically with `$inc` |
| `isRemoved` | Boolean | default `false` | Soft delete by the community moderator; rendered as `[removed]` |
| `aiSummary.text` | String | default `null` | Cached AI-generated summary |
| `aiSummary.generatedAt` | Date | default `null` | Set when the summary is generated |
| `editedAt` | Date | default `null` | Updated on every edit |
| `createdAt`, `updatedAt` | Date | timestamps | |

Indexes (feed sorting & filtering):

| Index | Serves |
|---|---|
| `{ communityId: 1, createdAt: -1 }` | Community feed sorted by *New* |
| `{ communityId: 1, score: -1, createdAt: -1 }` | Community feed sorted by *Top* |
| `{ createdAt: -1 }` | Global feed sorted by *New* |
| `{ score: -1, createdAt: -1 }` | Global feed sorted by *Top* |

### 1.4 `comments` — `server/models/Comment.js`

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | ObjectId | PK, auto | |
| `postId` | ObjectId | required, ref `Post` | |
| `authorId` | ObjectId | required, ref `User` | |
| `parentCommentId` | ObjectId | ref `Comment`, default `null` | `null` = top-level comment; otherwise a reply (nested threads via self-reference) |
| `content` | String | required, trim, max 10 000 chars | |
| `score` | Number | default `0` | Denormalized sum of the comment's `commentvotes.value`; updated atomically with `$inc` by the comment vote handler |
| `isRemoved` | Boolean | default `false` | Soft delete (author or community moderator) so replies keep their place; content shown as `[removed]` |
| `createdAt`, `updatedAt` | Date | timestamps | |

Indexes: `{ postId: 1, createdAt: 1 }` (fetch a post's comments in order), `{ parentCommentId: 1 }` (lookup replies).

### 1.5 `commentvotes` — `server/models/CommentVote.js`

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | ObjectId | PK, auto | |
| `userId` | ObjectId | required, ref `User` | The voter |
| `commentId` | ObjectId | required, ref `Comment` | The voted comment |
| `value` | Number | required, enum `[1, -1]` | `1` = upvote, `-1` = downvote. Removing a vote deletes the document (`0` is never stored) |
| `createdAt`, `updatedAt` | Date | timestamps | |

**Unique compound index: `{ userId: 1, commentId: 1 }`** — enforces *at most one vote per user per comment* at the database level.

### 1.6 `votes` — `server/models/Vote.js`

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | ObjectId | PK, auto | |
| `userId` | ObjectId | required, ref `User` | |
| `postId` | ObjectId | required, ref `Post` | |
| `value` | Number | required, enum `[1, -1]` | `1` = upvote, `-1` = downvote. Removing a vote deletes the document (`0` is never stored) |
| `createdAt`, `updatedAt` | Date | timestamps | |

**Unique compound index: `{ userId: 1, postId: 1 }`** — enforces *at most one vote per user per post* at the database level.

### 1.7 `messages` — `server/models/Message.js`

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `_id` | ObjectId | PK, auto | |
| `senderId` | ObjectId | required, ref `User` | |
| `receiverId` | ObjectId | required, ref `User` | |
| `content` | String | required, trim | Max 5 000 chars enforced in the chat controller / socket handler |
| `isRead` | Boolean | default `false` | Powers read receipts |
| `createdAt` | Date | default `Date.now` | The model only stores `createdAt` (no `updatedAt`) |

No secondary indexes are declared; conversations are queried by `senderId` / `receiverId`.

---

## 2. Relationships

| # | Parent (1) | Child (N) | Foreign key | Cardinality | On delete / removal |
|---|---|---|---|---|---|
| 1 | `users` | `posts` | `posts.authorId` | 1 : N | Author deletes → permanent delete + cascade of the post's votes, comments and comment votes |
| 2 | `communities` | `posts` | `posts.communityId` | 1 : N | Moderator removes → soft delete (`isRemoved = true`) |
| 3 | `users` | `comments` | `comments.authorId` | 1 : N | Comment author deletes → soft delete |
| 4 | `posts` | `comments` | `comments.postId` | 1 : N | Removed with the post if the author deletes it |
| 5 | `comments` | `comments` | `comments.parentCommentId` | 1 : N (self) | Parent soft-deleted; replies stay in place |
| 6 | `users` | `votes` | `votes.userId` | 1 : N | Removed with the post on author delete |
| 7 | `posts` | `votes` | `votes.postId` | 1 : N | Removed with the post on author delete |
| 8 | `users` | `communities` | `communities.moderatorId` | 1 : N | The creator is the community moderator |
| 9 | `users` | `communities` | `users.joinedCommunities[]` | M : N (embedded) | `memberCount` incremented/decremented on join/leave |
| 10 | `users` | `messages` | `messages.senderId` | 1 : N | — |
| 11 | `users` | `messages` | `messages.receiverId` | 1 : N | — |
| 12 | `users` | `commentvotes` | `commentvotes.userId` | 1 : N | Removed with the comment's post on author delete |
| 13 | `comments` | `commentvotes` | `commentvotes.commentId` | 1 : N | Removed with the post on author delete (cascade collects the post's comment ids) |

### Implied M:N relationships
- **User ↔ Post through `votes`** — `Vote` is the associative entity; the unique `{ userId, postId }` index makes it a true M:N with at most one link per pair (and a `value` attribute on the link).
- **User ↔ Comment through `commentvotes`** — `CommentVote` is the associative entity; the unique `{ userId, commentId }` index makes it a true M:N with at most one link per pair (and a `value` attribute on the link).
- **User ↔ Community through `users.joinedCommunities[]`** — embedded array with a logical reference to `communities._id` (no database-level FK, resolved with `populate()`).
- **User ↔ User through `messages`** — two 1:N references (`senderId`, `receiverId`) form the N:M conversation.

> Note: MongoDB does not enforce foreign keys. All references are `ObjectId`s resolved in application code with Mongoose `populate()` (or aggregation `$lookup`-free queries). The only database-enforced relational constraints are the unique compound indexes on `votes` and `commentvotes`.

---

## 3. Indexes & constraints (summary)

| Collection | Index / constraint | Type | Purpose |
|---|---|---|---|
| `users` | `username` | unique | Login identity / profile URL `/u/:username` |
| `users` | `email` | unique | Login credential |
| `communities` | `name` | unique | Community URL `/r/:name` |
| `communities` | `name` (text) | text | Declared for community search |
| `posts` | `(communityId, createdAt)` | compound | Community feed — New |
| `posts` | `(communityId, score, createdAt)` | compound | Community feed — Top |
| `posts` | `(createdAt)` | single | Global feed — New |
| `posts` | `(score, createdAt)` | compound | Global feed — Top |
| `comments` | `(postId, createdAt)` | compound | List a post's comments oldest-first |
| `comments` | `(parentCommentId)` | single | Find replies |
| `commentvotes` | `(userId, commentId)` | **unique compound** | One vote per user per comment (concurrency safety) |
| `votes` | `(userId, postId)` | **unique compound** | One vote per user per post (concurrency safety) |

---

## 4. Design decisions

- **References vs. embedding.** `User`, `Community`, `Post`, `Comment`, `CommentVote`, `Vote` and `Message` are separate collections linked by `ObjectId` references, because they are queried independently, grow without bound (posts, comments, votes, comment votes, messages), and need their own indexes. The only embedded collection is `users.joinedCommunities`, a bounded, frequently read list of community ids.
- **Votes and comment votes are separate collections, not arrays on `Post`, `Comment` or `User`.** Each gives a single small document per `(user, post)` or `(user, comment)` pair and lets a unique compound index enforce the one-vote rule even under concurrent requests.
- **Concurrency-safe voting (posts and comments).** The vote handler reads the user's current vote, computes the score delta, then mutates the vote **only if it still has the value that was read** (conditional `findOneAndUpdate` / `findOneAndDelete` filtered by `value`). A simultaneous conflicting change misses the filter and receives `409`, and a simultaneous first vote collides with the unique index (`E11000` → `409`). Only the request that actually changed the vote applies `$inc` to the target's `score` (`posts.score` or `comments.score`), so the score cannot drift. Sending `value: 0` deletes the vote document; `0` is never stored.
- **Denormalized `posts.score` and `comments.score`.** Kept on the post (so feeds can sort by `score` with an index) and on the comment (so comment trees can display a score without aggregating `commentvotes` on every request). Both are maintained atomically with `$inc`; `server/scripts/recalcScores.js` can rebuild `posts.score` from the `votes` collection.
- **Denormalized `community.memberCount`.** Kept on the community for cheap display and sorting. Join/leave use conditional updates (`$ne` / `$pull` with a guard) so the counter only changes when membership actually changes.
- **Soft delete for moderation.** `posts.isRemoved` and `comments.isRemoved` keep removed content in place so that comment threads are not broken; the API replaces the content with `[removed]`. When the *author* deletes a post, it is a hard delete with a cascade that removes the post's votes, its comments, and the comment votes of those comments.
- **AI summary is embedded in `posts.aiSummary`.** It is a 1:1 optional value read together with the post, so embedding avoids an extra collection/join. It is cleared when the post's title or content changes and saved conditionally so a summary generated for an older version of the post is rejected (`409`).
- **Comments as an adjacency list.** `parentCommentId` (nullable) models an arbitrary-depth tree; the API returns the flat documents nested into a tree.
- **Timestamps.** All models except `Message` use Mongoose `timestamps: true` (`createdAt`, `updatedAt`); `Message` stores only `createdAt`.
- **Validation lives in two layers.** Mongoose schema validation (required, min/max length, enum, unique) plus explicit controller checks for friendlier messages and authorisation rules.

---

## 5. Files in this folder

| File | Description |
|---|---|
| `reddit_clone_erd.png` | Rendered ERD (high-resolution image) |
| `DATABASE_SCHEMA.md` | This document: diagram, Mermaid source, data dictionary, relationships, indexes, design notes |
