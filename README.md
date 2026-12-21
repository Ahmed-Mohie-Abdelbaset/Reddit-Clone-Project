# Reddit Clone

CSE 343 Web Development, Fall 2026 group project (Team 26).

A MERN stack Reddit clone: users can register, join communities, post, vote on posts and comments, comment in nested threads, search, chat in real time, and request an AI summary of a post.

**Live app:** https://reddit-clone-project-eta.vercel.app/

- [Database schema documentation](docs/DATABASE_SCHEMA.md)
- [Project report](docs/Reddit%20Clone%20%E2%80%93%20Project%20Report.docx)

## Tech stack

- Server: Node.js, Express 4, Mongoose 8 (MongoDB), Socket.IO 4, JSON Web Tokens, bcryptjs
- AI summaries: Google Gemini API (`gemini-3.8-flash`), configured through `AI_API_KEY`
- Client: React 19, Vite 6, React Router 7, Axios, Tailwind CSS 4, Socket.IO client
- Testing: Vitest 3, React Testing Library, jsdom

## Deployment

The application is deployed with the client on **Vercel** and the server (Node API + Socket.IO) with **MongoDB** on **Railway**.

| Service | URL |
|---|---|
| Live app (Vercel) | https://reddit-clone-project-eta.vercel.app/ |
| REST API + Socket.IO (Railway) | https://reddit-clone-project-production.up.railway.app (base path `/api`; health check: https://reddit-clone-project-production.up.railway.app/api/health) |

| Part | Host | Configuration |
|---|---|---|
| Client | Vercel | Root directory `client`, build command `npm run build`, output directory `dist`. `client/vercel.json` rewrites every path to `/index.html` so client-side routes work on refresh. |
| Server | Railway | Root directory `server`, start command `npm start` (runs `node server.js`). Railway provides `PORT`; the database is a Railway MongoDB service whose connection string is set as `MONGO_URI`. |

Production environment variables:

| Variable | Where | Value |
|---|---|---|
| `VITE_API_URL` | Vercel (client build) | Deployed API origin followed by `/api` |
| `VITE_SOCKET_URL` | Vercel (client build, optional) | Deployed API origin. If omitted, the client derives it from `VITE_API_URL` by removing the trailing `/api` |
| `PORT` | Railway | Supplied by Railway (the server falls back to `5000` locally) |
| `MONGO_URI` | Railway | MongoDB connection string |
| `JWT_SECRET` | Railway | Long random secret used to sign and verify tokens |
| `JWT_EXPIRES_IN` | Railway (optional) | Token lifetime, default `7d` |
| `AI_API_KEY` | Railway | Google Gemini API key; without it `POST /api/posts/:id/summarize` returns `503` |
| `CLIENT_URL` | Railway | Deployed client origin; used as the allowed CORS origin for both REST and Socket.IO |
| `NODE_ENV` | Railway (optional) | Set to `production` to hide stack traces in error responses |

## Project structure

```
client/                      React frontend (Vite)
  index.html, vite.config.js, vercel.json
  src/api/                   Axios instance + API wrappers (auth, communities, posts, votes, comments, chat, search)
  src/components/            layout (Navbar, Sidebar), post, comment and chat components
  src/context/               AuthContext (JWT session), SocketContext (placeholder)
  src/pages/                 HomeFeedPage, CommunityPage, CreateCommunityPage, CreatePostPage,
                             PostDetailPage, ProfilePage, SearchResultsPage, ChatPage, Login/Register
  src/test/                  Vitest + React Testing Library tests
  src/utils/                 error message helper
docs/
  DATABASE_SCHEMA.md         Database schema documentation
  reddit_clone_erd.png       Entity-relationship diagram
  Reddit Clone – Project Report.docx
server/
  server.js                  Express app, route mounting, Socket.IO setup, health check
  config/db.js               MongoDB connection
  models/                    User, Community, Post, Comment, CommentVote, Vote, Message
  controllers/               request handlers (auth, users, communities, posts, comments, votes, search, chat, AI)
  routes/                    Express routers
  middleware/                JWT auth (protect, optionalProtect), error handling
  socket/chatSocket.js       Socket.IO chat events
  utils/                     generateToken, canModerate
  scripts/                   seed, recalcScores, testConcurrentVotes
  tests/                     Vitest unit tests
  test/                      .http request files and manual Node test scripts
  swagger.json               OpenAPI 3.0.3 spec for the REST API
```

## Current status

| Area | Status |
|---|---|
| Server REST API | Implemented: auth, users, communities, posts, post votes, comments, comment votes, search, chat, AI summaries, health check |
| Database | 7 collections (`users`, `communities`, `posts`, `comments`, `commentvotes`, `votes`, `messages`); documented in [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) |
| Real-time chat | Implemented on server and client (JWT handshake, conversation list, live messages, read receipts, unread badge) |
| Client | Implemented React SPA: all pages and components are built; `npm run build` produces the production bundle |
| Automated tests | 54 backend tests and 45 frontend tests, all passing with Vitest |
| Deployment | Client on Vercel, server + MongoDB on Railway (see [Deployment](#deployment)) |
| API documentation | `server/swagger.json` covers 36 REST operations; the spec is not served by the app at runtime (see [API documentation](#api-documentation)) |

## Getting started

Requirements: Node.js 18 or newer (Node 20 LTS recommended), a MongoDB instance (local or Atlas), and optionally a Google Gemini API key for AI summaries.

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

The server listens on `http://localhost:5000` by default. Health check: `GET /api/health`.

Environment variables (`server/.env`, git-ignored):

| Variable | Purpose |
|---|---|
| `PORT` | Server port, default `5000` |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign and verify tokens |
| `JWT_EXPIRES_IN` | Token lifetime, default `7d` |
| `AI_API_KEY` | Google Gemini API key. Without it, `POST /api/posts/:id/summarize` returns `503` |
| `CLIENT_URL` | Allowed CORS origin for REST and Socket.IO, default `http://localhost:5173` |
| `NODE_ENV` | Optional; set to `production` to hide stack traces in error responses |

### 2. Client

```bash
cd client
npm install
npm run dev               # http://localhost:5173
```

Client environment variables (`client/.env`, optional for local development):

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Base URL of the REST API, default `http://localhost:5000/api` |
| `VITE_SOCKET_URL` | Socket.IO origin for chat. Optional: defaults to `VITE_API_URL` without the trailing `/api`, or `http://localhost:5000` if `VITE_API_URL` is not set |

## Authentication

- `POST /api/auth/register` and `POST /api/auth/login` return the user plus a JWT valid for 7 days by default (`JWT_EXPIRES_IN`). Login accepts either the account email or username (case-insensitive) through `identifier`; the legacy `email` / `username` body fields are still accepted.
- The client stores the token in `localStorage` under the `token` key (`AuthContext`), and the shared Axios instance attaches it as `Authorization: Bearer <token>` on every request.
- Two middlewares are used on the server:
  - `protect` rejects the request with `401` if the token is missing or invalid. It guards create, edit, delete, join, leave, vote, comment, chat and summarize routes.
  - `optionalProtect` lets anonymous requests through and attaches `req.user` when a valid token is present. It is used on public reads that include personal fields such as `myVote` and `isMember`: `GET /api/communities/:name`, the post feeds, `GET /api/posts/:id`, `GET /api/posts/:id/my-vote`, `GET /api/posts/:postId/comments` and `GET /api/comments/:id/my-vote`.
- Socket.IO uses the same token in the handshake: `io(SERVER_URL, { auth: { token } })`.
- Client routes that need an account (`/communities/create`, `/submit`, `/chat`) redirect unauthenticated visitors to `/login`.

## REST API

The full contract is in `server/swagger.json` (36 operations). Summary of all 37 endpoints:

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Users | `GET /api/users/search?q=`, `GET /api/users/:username`, `PUT /api/users/profile` |
| Communities | `POST /api/communities`, `GET /api/communities/search?q=`, `GET /api/communities/:name`, `POST /api/communities/:id/join`, `POST /api/communities/:id/leave`, `PATCH /api/communities/:id/description` |
| Posts | `GET /api/posts`, `POST /api/posts`, `GET /api/posts/:id`, `PUT /api/posts/:id`, `DELETE /api/posts/:id`, `GET /api/communities/:name/posts` |
| Post votes | `POST /api/posts/:id/vote` (value `1`, `-1` or `0`), `GET /api/posts/:id/my-vote` |
| Comments | `GET /api/posts/:postId/comments`, `POST /api/posts/:postId/comments`, `PUT /api/comments/:id`, `DELETE /api/comments/:id` |
| Comment votes | `POST /api/comments/:id/vote` (value `1`, `-1` or `0`), `GET /api/comments/:id/my-vote` |
| Search | `GET /api/search/posts?q=`, `GET /api/search/communities?q=`, `GET /api/search/comments?q=`, `GET /api/search/users?q=` |
| Chat | `GET /api/chat/unread-count`, `GET /api/chat/conversations`, `GET /api/chat/:username/messages`, `POST /api/chat/:username`, `PUT /api/chat/:username/read` |
| AI | `POST /api/posts/:id/summarize` |
| System | `GET /api/health` |

### Behavior worth knowing

- Feeds accept `sort=new|top`, `page` and `limit` (default 10, maximum 50) and return `{ posts, page, limit, total, totalPages, hasMore }`. Each post includes `myVote` (`1`, `-1`, `0`, or `null` for anonymous callers) and `commentCount`.
- Posts, comments and messages return `authorId`, `communityId`, `senderId` and `receiverId` as populated objects, not plain ids.
- Register and login return `joinedCommunities` as a list of ids, while `GET /api/auth/me` and the profile endpoints return populated community objects.
- `GET /api/users/:username` returns the public profile with populated `joinedCommunities`, the user's `posts` and the user's `comments`. `PUT /api/users/profile` updates `bio` and `avatarUrl` for the logged-in user.
- Community names are trimmed, lowercased and must match `^[a-z0-9][a-z0-9_]*$` (2 to 50 characters). The reserved names `search`, `create`, `new`, `popular`, `all` and `api` are rejected with `400`.
- Joining and leaving a community are idempotent, and `memberCount` only changes when membership actually changes. The moderator cannot leave their own community.
- Only the community moderator (the creator) can edit a community's description (`PATCH /api/communities/:id/description`). The description is trimmed, limited to 500 characters, and may be cleared with an empty string.
- Only members of a community can post in it.
- Deleting a post as its author removes it permanently together with its votes, its comments, and the comment votes of those comments. Deleting it as the community moderator soft-removes it (`isRemoved: true`) and the title and content are shown as `[removed]`.
- Comments are returned as a nested tree; each comment includes its net `score` and the caller's `myVote` (`1`, `-1`, or `0`; anonymous callers see `0`). Removing a comment is a soft removal, so replies stay in place and the text becomes `[removed]`. Authors can edit their own comments; authors and community moderators can remove them.
- **Voting on posts and comments.** Each user has at most one vote per post and per comment, stored in `votes` and `commentvotes` with a unique compound index. Sending `value: 0` deletes the vote document (`0` is never stored). Voting is concurrency-safe: a vote is only changed if it still has the value that was read, and conflicting simultaneous changes (or duplicate-key collisions) return `409`. Only the request that actually changed the vote applies `$inc` to `posts.score` or `comments.score`.
- Comment content is limited to 10,000 characters, enforced in the model, controller, client form and Swagger. Post content has the same 10,000-character limit.
- Editing a post clears its cached AI summary.
- **AI summaries.** `POST /api/posts/:id/summarize` returns the cached `aiSummary` when one exists; otherwise it calls Gemini, saves `{ text, generatedAt }` on the post and returns it. If `AI_API_KEY` is missing the endpoint returns `503`.
- **Search.** `GET /api/search/posts|communities|comments|users?q=&page=&limit=`: posts match title, communities match name, comments match content and users match username (case-insensitive substring). Results are paginated (`limit` default and maximum 10, `page` up to 1000) and return `{ items, page, limit, hasMore }`; removed posts and comments are excluded. Post search also accepts `t=hour|day|week|month|year` to limit results to a time window.

## Real-time chat

Chat history is stored in MongoDB. Messages can be sent over REST or over the socket.

- Connect with `io(SERVER_URL, { auth: { token } })`. The server verifies the JWT and joins the socket to a room named after the user id.
- Client to server: `chat:send` with `{ receiverId, content }`, and `chat:read` with `{ senderId }`.
- Server to client: `chat:message` with the saved message (sent to the receiver's room), and `chat:read` with `{ readerId }` (sent to the original sender when their messages are marked read).
- The sender does not receive a socket echo of their own message, so the client appends it locally (the REST `POST /api/chat/:username` response contains the saved message).
- `GET /api/chat/unread-count` powers the unread indicator in the navbar badge.
- Chat routes take the other user's username in lowercase, because usernames are stored lowercased and these routes do not normalise the input.
- The chat page uses a full-height layout with independently scrolling conversation list and message panes, and a fixed message box.

## Database

MongoDB accessed through Mongoose 8, with 7 collections: `users`, `communities`, `posts`, `comments`, `commentvotes`, `votes` and `messages`. Posts, comments and votes are referenced by `ObjectId`; `users.joinedCommunities` is an embedded array of community ids.

- Full data dictionary, Mermaid ERD, relationships, indexes and design decisions: [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)
- Entity-relationship diagram: [docs/reddit_clone_erd.png](docs/reddit_clone_erd.png)

![Database ERD](docs/reddit_clone_erd.png)

Key points: `votes(userId, postId)` and `commentvotes(userId, commentId)` are unique compound indexes enforcing one vote per user per target; `posts.score` and `comments.score` are denormalized vote totals updated atomically with `$inc`; removing a vote deletes the row.

## API documentation

`server/swagger.json` is an OpenAPI 3.0.3 specification that covers 36 REST operations across 31 paths. `GET /api/health` is not part of the spec. You can open the file in the [Swagger Editor](https://editor.swagger.io) or import it into Postman or Insomnia.

The server does not serve the specification at runtime. To expose it at `http://localhost:5000/api-docs`:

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

Add this before the `notFound` handler. The spec's `servers` entry points at `http://localhost:5000`; add `https://reddit-clone-project-production.up.railway.app` (the deployed API origin) when using the hosted docs.

## Scripts and tests

### Automated tests

```bash
cd server
npm test                   # Vitest: 6 files, 54 tests (auth, communities, comments, votes, search, AI)

cd client
npm test                   # Vitest + React Testing Library: 7 files, 45 tests
npm run build              # production build into client/dist
```

- Server tests run against injected fake models, so no MongoDB connection is needed.
- Client tests run in jsdom (setup file: `client/src/test/setup.js`).
- Both suites require `npm install` in the respective folder first (dev dependencies include Vitest 3).

### Database and utility scripts

Run from `server/` with `.env` configured:

```bash
node scripts/seed.js                # seeds 10 users (password: password123), 3 communities, 50 posts and random post votes
node scripts/recalcScores.js        # rebuilds posts.score from the votes collection
node syncSubteam1.js                # creates the users and communities collections and syncs their indexes
node syncSubteam2.js                # creates the posts collection and syncs its indexes
node scripts/testConcurrentVotes.js # 50 parallel upvotes on a test post; needs the server running
```

- `seed.js` deletes all existing users, communities, posts and votes in the target database (comments, comment votes and messages are not touched). For safety it refuses to run when the database name is `reddit_clone` — the shared database name in `.env.example` — so point `MONGO_URI` at your own database first.
- `recalcScores.js` recalculates `posts.score` only; there is no equivalent repair script for `comments.score`.

### Manual request files and scripts (`server/test/`)

- `.http` files for the VS Code REST Client extension (run them with the extension, not Node): `authTest.http`, `userTest.http`, `communityTest.http`, `postTest.http`, `voteTest.http`. Each file starts by registering or logging in the users it needs (for example `postTest.http` uses `hamza@example.com` / `password123`; `voteTest.http` expects `user1@test.com` to exist and a valid post id).
- Node scripts:
  - `node test/postModelTest.js` — Post schema validation, no database needed.
  - `node test/paginationSeedTest.js` — seeds 25 posts, checks pagination, then cleans up.
  - `node test/concurrentMembership.js` — 20 parallel joins and leaves; needs the server running and the `FC27_community` community plus the `hamzah` account from `communityTest.http`.
  - `node test/commenttest.js` — seeds a post with nested comments and prints ids and JWTs (the seeded users cannot log in, use the printed tokens).

## Notes and known limitations

- `server/swagger.json` is not mounted by the server and `swagger-ui-express` is not a dependency; `/api/health` is not documented in it.
- `GET /api/search/*` caps `limit` at 10; there is no feed limited to joined communities and no endpoint that lists all communities (the sidebar shows the user's `joinedCommunities`).
- `package-lock.json` is git-ignored, so no lockfile is tracked and installs may resolve slightly different dependency versions.
- Repository hygiene: empty placeholder files `server/controllers/modController.js`, `server/routes/aiRoutes.js`, `client/src/context/SocketContext.jsx` and `client/public/index.html`; `server/middleware/errorHandler.js` is unused (`server.js` uses `errorMiddleware.js`); `@huggingface/inference` is listed in `server/package.json` but not used (AI summaries call Gemini); `client/src/api/commentAiApi.js` is the comment CRUD wrapper despite its name; `client/index.html` references `/favicon.svg`, which is missing from `client/public/`.

## Team

| # | Name | ID | Contribution |
|---|---|---|---|
| 1 | Fares Mostafa Khidr | 24P0174 | AI Summarization, Chat |
| 2 | Ahmed Mohamed Mohieldin | 24P0256 | Community, Search, Deployment |
| 3 | Hamzah Mohamed Ali | 24P0379 | Authentication, Profiles |
| 4 | Karim Tamer Mohsen | 24P0288 | Posts, Feed system |
| 5 | Omar Ramadan Kassem | 24P0376 | Voting system |
| 6 | Aser Hazem Mohamed | 24P0365 | Comments |
