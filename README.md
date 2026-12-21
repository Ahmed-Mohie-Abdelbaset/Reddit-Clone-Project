# Reddit Clone

CSE 343 Web Development, Fall 2026 group project.

A MERN stack Reddit clone: users can register, join communities, post, vote, comment in threads, chat in real time, and request an AI summary of a post.

## Tech stack

- Server: Node.js, Express 4, Mongoose 8 (MongoDB), Socket.IO 4, JSON Web Tokens, bcryptjs
- AI summaries: Hugging Face Inference (`facebook/bart-large-cnn`)
- Client: React 19, Vite 6, React Router 7, Axios, Tailwind CSS 4

## Project structure

```
client/                      React frontend (Vite)
  src/api/                   Axios API wrappers (planned)
  src/components/            chat, comment, layout, post components (planned)
  src/context/               AuthContext, SocketContext (planned)
  src/pages/                 route pages (planned)
server/
  server.js                  Express app, route mounting, Socket.IO setup
  config/db.js               MongoDB connection
  models/                    User, Community, Post, Vote, Comment, Message
  controllers/               request handlers
  routes/                    Express routers
  middleware/                JWT auth (protect, optionalProtect), error handling
  socket/chatSocket.js       Socket.IO chat events
  utils/                     generateToken, canModerate
  scripts/                   seed, recalcScores, testConcurrentVotes
  test/                      .http request files and Node test scripts
  swagger.json               OpenAPI 3.0.3 spec for the REST API
```

## Current status

| Area | Status |
|---|---|
| Server REST API | Implemented: auth, users, communities, posts, votes, comments, chat, AI summary |
| Socket.IO chat | Implemented on the server (JWT handshake, send, read receipts) |
| Client | Vite, Tailwind and the router dependency are set up. `App.jsx` is a placeholder and the files under `src/api`, `src/components`, `src/context` and `src/pages` exist but are still empty |
| API documentation | `server/swagger.json` is complete but is not served by the app yet (see below) |

## Getting started

Requirements: Node.js 18.11 or later, and a MongoDB instance (local or Atlas).

### 1. Server

```bash
cd server
npm install
cp .env.example .env      # on Windows: copy .env.example .env
# fill in the values, then:
npm run dev               # node --watch server.js, restarts on file changes
# or
npm start                 # node server.js
```

The server listens on `http://localhost:5000` by default.

Environment variables (`server/.env`, git-ignored):

| Variable | Purpose |
|---|---|
| `PORT` | Server port, default 5000 |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign and verify tokens |
| `JWT_EXPIRES_IN` | Listed in `.env.example` but not read yet; tokens currently always expire after 7 days |
| `AI_API_KEY` | Hugging Face API token. Without it, `POST /api/posts/:id/summarize` returns 503 |
| `CLIENT_URL` | Allowed CORS origin for REST and Socket.IO, default `http://localhost:5173` |

### 2. Client

```bash
cd client
npm install
npm run dev               # http://localhost:5173
```

The client needs `socket.io-client` for live chat. It is currently listed in `server/package.json` only, so install it in the client when you start on `SocketContext`:

```bash
cd client
npm install socket.io-client
```

## Authentication

- `POST /api/auth/register` and `POST /api/auth/login` return the user plus a JWT valid for 7 days. Login accepts either the account email or username (case-insensitive) with the password via `identifier`; the legacy `email`/`username` body fields are still accepted.
- Send the token on protected requests as `Authorization: Bearer <token>`. The client is meant to keep it in `AuthContext` and attach it with an Axios interceptor.
- Two middlewares are used on the server:
  - `protect` rejects the request with 401 if the token is missing or invalid. It guards create, edit, delete, join, leave, vote, comment, chat and summarize routes.
  - `optionalProtect` lets anonymous requests through and attaches `req.user` when a valid token is present. It is used on `GET /api/communities/:name`, the post feeds, `GET /api/posts/:id` and `GET /api/posts/:id/my-vote`, so public pages can still show personalised fields such as `isMember` and `myVote`.
- Socket.IO uses the same token in the handshake: `io(SERVER_URL, { auth: { token } })`.

## REST API

The full contract is in `server/swagger.json`. Summary:

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Users | `GET /api/users/search?q=`, `GET /api/users/:username`, `PUT /api/users/profile` |
| Communities | `POST /api/communities`, `GET /api/communities/search?q=`, `GET /api/communities/:name`, `POST /api/communities/:id/join`, `POST /api/communities/:id/leave`, `PATCH /api/communities/:id/description` |
| Posts | `GET /api/posts`, `POST /api/posts`, `GET /api/posts/:id`, `PUT /api/posts/:id`, `DELETE /api/posts/:id`, `GET /api/communities/:name/posts` |
| Votes | `POST /api/posts/:id/vote` (value 1, -1 or 0), `GET /api/posts/:id/my-vote`; also `POST /api/comments/:id/vote`, `GET /api/comments/:id/my-vote` (new) |
| Comments | `GET /api/posts/:postId/comments`, `POST /api/posts/:postId/comments`, `PUT /api/comments/:id`, `DELETE /api/comments/:id` |
| AI | `POST /api/posts/:id/summarize` |
| Chat | `GET /api/chat/unread-count`, `GET /api/chat/conversations`, `GET /api/chat/:username/messages`, `POST /api/chat/:username`, `PUT /api/chat/:username/read` |

### Behavior worth knowing

- Feeds accept `sort=new|top`, `page` and `limit` (default 10, maximum 50) and return `{ posts, page, limit, total, totalPages, hasMore }`.
- Posts, comments and messages return `authorId`, `communityId`, `senderId` and `receiverId` as populated objects, not plain ids. Posts include `myVote` (1, -1, 0, or `null` for anonymous callers).
- Register and login return `joinedCommunities` as a list of ids, while `GET /api/auth/me` and the profile endpoints return populated community objects.
- Community names are trimmed, lowercased and must match `^[a-z0-9][a-z0-9_]*$` (2 to 50 characters). The reserved names `search`, `create`, `new`, `popular`, `all` and `api` are rejected with `400`.
- Joining and leaving a community are idempotent, and `memberCount` only changes when membership actually changes. The moderator cannot leave their own community.
- Only the community moderator can edit a community's description (`PATCH /api/communities/:id/description`). The description is trimmed, limited to 500 characters, and may be cleared with an empty string.
- Only members of a community can post in it.
- Deleting a post as its author removes it permanently together with its votes and comments. Deleting it as the community moderator soft-removes it (`isRemoved: true`) and the title and content are shown as `[removed]`.
- Comments are returned as a nested tree. Removing a comment is a soft removal, so replies stay in place and the text becomes `[removed]`.
- **Comment voting** (new): each comment has an up/down vote row; users can upvote (1), downvote (-1), or remove their vote (0). One vote per user per comment; concurrency-safe with `409` on conflict. The comment's net `score` is displayed beside the arrows; the viewer's `myVote` is highlighted. Anonymous callers see `myVote: 0`.
- Voting is concurrency-safe: a user has at most one vote per post/comment, and a conflicting simultaneous change returns `409` so the client can retry.
- Editing a post clears its cached AI summary.
- Comments have a 10,000-character content limit enforced at all layers (model, controller, client, Swagger).

## Real-time chat

Chat history is stored in MongoDB. Messages can be sent over REST or over the socket.

- Connect with `io(SERVER_URL, { auth: { token } })`. The server verifies the JWT and joins the socket to a room named after the user id.
- Client to server: `chat:send` with `{ receiverId, content }`, and `chat:read` with `{ senderId }`.
- Server to client: `chat:message` with the saved message (sent to the receiver's room), and `chat:read` with `{ readerId }` (sent to the original sender when their messages are marked read).
- The sender does not receive a socket echo of their own message, so the client should append it locally (the REST `POST /api/chat/:username` response contains the saved message).
- `GET /api/chat/unread-count` is intended for the navbar badge.
- Chat routes take the other user's username in lowercase, because usernames are stored lowercased and these routes do not normalise the input.

## API documentation

`server/swagger.json` is an OpenAPI 3.0.3 file that covers all 29 REST operations. You can open it in the Swagger Editor (https://editor.swagger.io) or import it into Postman or Insomnia.

The server does not serve it yet. To expose it at `http://localhost:5000/api-docs`:

```bash
cd server
npm install swagger-ui-express
```

```js
// server.js
const swaggerUi = require("swagger-ui-express");
const swaggerDocument = require("./swagger.json");
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
```

Add this before the `notFound` handler.

## Scripts and tests

All commands run from the `server` folder.

Database scripts:

```bash
node scripts/seed.js               # 10 users (password: password123), 3 communities, 50 posts, random votes
node scripts/recalcScores.js       # repairs post scores from the Vote collection
node syncSubteam1.js               # creates collections and indexes for User and Community
node syncSubteam2.js               # creates collection and indexes for Post
```

`seed.js` deletes every user, community, post and vote in the target database. For safety it refuses to run when the database name is `reddit_clone`, which is the shared database name in `.env.example`, so point `MONGO_URI` at your own database first.

Request files (run them in VS Code with the REST Client extension, not with Node): `test/authTest.http`, `test/userTest.http`, `test/communityTest.http`, `test/postTest.http`, `test/voteTest.http`. Each file logs in first and reuses the token. Note that `postTest.http` logs in as `hamza@example.com`, so register that account (or change the email) before running it.

Node scripts:

```bash
node test/postModelTest.js           # Post schema validation, no database needed
node test/paginationSeedTest.js      # seeds 25 posts, checks pagination, then cleans up
node test/concurrentMembership.js    # 20 parallel joins and leaves; needs the server running
                                     # and the FC27_community and hamzah account from communityTest.http
node scripts/testConcurrentVotes.js  # 50 parallel upvotes; needs the server running
node test/commenttest.js             # seeds a post with nested comments and prints ids and JWTs
                                     # (the seeded users cannot log in, use the printed tokens)
```

There is no automated test runner configured yet, so `npm test` does nothing.

## Known gaps

- The client UI is not built yet (see Current status).
- `GET /api/users/:username` returns empty `posts` and `comments` arrays as placeholders.
- There is no endpoint for searching posts, for a feed limited to joined communities, or for listing communities for a sidebar.
- `controllers/modController.js` and `routes/aiRoutes.js` are empty. Moderation currently happens through `DELETE` on posts and comments, and the summarize route lives in `postRoutes.js`.
- `commentAiApi.js` exists on the client but there is no matching server endpoint.
- `package-lock.json` is git-ignored, so teammates may install slightly different dependency versions.

## Team

Work is split into subteams: Subteam 1 (authentication, users, communities), Subteam 2 (posts and feeds), Subteam 3 (comments and chat).
