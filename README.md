# Assignment 11 - Reading List

This is the next version of my Reading List project. It now has registration and login, and each account has its own books. Authors are shared, but only an administrator can edit or delete them.

The book features from Assignment 10 are still there: adding and editing books, read status, ratings, tags, filters, sorting, pagination and statistics. The main change is that the server now checks who is making each request and which books belong to them.

## What you need

- Node.js 26 and npm.
- Docker Desktop running, with Docker Compose available.
- Two terminals: one for the API and one for the React client.

The project uses Express 5, Mongoose 9, MongoDB 8, bcrypt, jsonwebtoken, React, React Router and Vite. The package lockfiles record the dependency versions used. Native bcrypt worked on this computer, so bcryptjs was not needed.

The commands below use Windows PowerShell. On another operating system, use `npm` instead of `npm.cmd` and the equivalent file-copy command.

## Setting up a fresh clone

Start in the repository root:

```powershell
docker compose up -d
cd server
npm.cmd ci
Copy-Item .env.example .env
```

Only copy the example when setting up a new `.env`. If a local `.env` already exists, keep it and update its settings instead of overwriting it.

Open `server/.env` in a text editor. The teacher or anyone cloning the project chooses their own secret and passwords; they do not need my local values. These lines belong in the file, not in the terminal.

| Setting | Value or purpose |
| --- | --- |
| PORT | `3000` |
| CLIENT_ORIGIN | `http://localhost:5173` |
| MONGODB_URI | `mongodb://127.0.0.1:27017/readinglist` |
| JWT_SECRET | A private random secret of at least 32 characters |
| JWT_EXPIRES_IN | `1h`, or another duration such as `15m` |
| SEED_PASSWORD | A password for the sample accounts |
| ADMIN_EMAIL | The administrator address, normally `admin@example.com` |
| ADMIN_PASSWORD | The password used by `seed-admin` |

Passwords must have at least eight characters and use no more than 72 UTF-8 bytes. To generate a JWT secret, run this in the server terminal:

```powershell
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(48).toString('hex'))"
```

Copy the long output into `server/.env` after `JWT_SECRET=`. Keep the real `.env` private. The `.env.example` files contain placeholders and are the files included in Git.

After saving the server settings, run:

```powershell
npm.cmd run seed
npm.cmd run seed-admin
npm.cmd run dev
```

**The full seed clears the books, authors and users collections in MONGODB_URI.** It then creates two normal users, one administrator, four authors and eight books. It also updates the book indexes so the old title-and-author uniqueness rule is replaced by the owner/title/author rule.

The books cover fiction, science and fantasy. Two are read and rated, and three have tags. Alice starts with five books and Bob with three, so their statistics are different.

| Account | Password after the commands above |
| --- | --- |
| `alice@example.com` | The SEED_PASSWORD chosen in `.env` |
| `bob@example.com` | The SEED_PASSWORD chosen in `.env` |
| The address in ADMIN_EMAIL | The ADMIN_PASSWORD chosen in `.env` |

The full seed initially gives `admin@example.com` the SEED_PASSWORD too. Running `seed-admin` afterward updates the account matching ADMIN_EMAIL to use ADMIN_PASSWORD. With the default administrator email, it updates that same account. The standalone command can also be used later without clearing the books, and it reports a clear error if ADMIN_PASSWORD is missing.

Keep the server terminal open. In a second terminal, starting from the repository root:

```powershell
cd client
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

The client example contains `VITE_API_URL=http://localhost:3000`. Leave off `/api`, because the API modules already add the route paths.

Open **http://localhost:5173**. You can log in with a sample account or register a new one. A new account starts with an empty shelf. The API runs on **http://localhost:3000** and MongoDB uses **127.0.0.1:27017**.

The existing Compose file uses `mongo:8`, binds the database port to loopback and keeps its data in a named volume. If another MongoDB container already uses port 27017, use that running local service or stop it before starting another container on the same port. Restart Vite or the API after changing its environment settings. Press Ctrl+C to stop a development server.

## File responsibilities

| File | Responsibility |
| --- | --- |
| compose.yaml | Existing MongoDB container and volume |
| server/config.js | Validate the JWT secret and port before connecting/listening |
| server/server.js | Public authentication routes, protected API routes, startup and final errors |
| server/models/User.js | Normalized unique email, hidden hash, user/admin role and timestamps |
| server/models/Book.js | Required User owner and per-owner case-insensitive title/author uniqueness |
| server/models/Author.js | Shared authors, unchanged |
| server/models/toJSON.js | Expose string id, remove _id, __v and passwordHash |
| server/passwords.js | Manual character and UTF-8 byte length checks |
| server/middleware/auth.js | requireAuth, requireRole and generic Bearer 401 response |
| server/middleware/requestLogger.js | Log method, URL, final status and duration; no headers or body |
| server/middleware/validateId.js | Shared validation for every :id route |
| server/seed.js, seed-admin.js | Environment-based sample data and administrator creation |
| client/src/api/request.js | The only application Fetch helper; bearer header and registered 401 handler |
| client/src/api/auth.js, books.js, authors.js | Resource operations using the helper |
| client/src/AuthContext.jsx | Session bootstrap, /api/me validation, persistence, login/register/logout |
| client/src/auth-context.js, useAuth.js | Context value and consuming hook, separated for Fast Refresh |
| client/src/ProtectedRoute.jsx | Session gate and preservation of the requested URL |
| client/src/pages/LoginPage.jsx | Login/registration toggle, server errors, busy controls |
| client/src/pages/BooksPage.jsx | Existing book workflow plus current user, logout and role-aware authors |

## Middleware order

| Order | Middleware / routes | Reason |
| --- | --- | --- |
| 1 | requestLogger | Start timing before every response, including preflight and errors; log on finish |
| 2 | cors | Answer browser OPTIONS before any token is needed and expose total-count/challenge headers |
| 3 | express.json() | Parse JSON before routes and forward malformed-body errors to the JSON error handler |
| 4 | POST /api/auth/register and /api/auth/login | Keep account creation and login public |
| 5 | requireAuth on /api/books, /api/authors, /api/stats, /api/me, /api/crash prefixes | Automatically protect existing and future routes under these resources |
| 6 | app.param('id', validateId), resource routes and requireRole('admin') | Validate all resource IDs and then check admin-only author mutations after authentication |
| 7 | API and general 404 fallbacks | Unknown routes receive JSON |
| 8 | Four-argument error handler | Malformed JSON becomes 400; unexpected errors including user-lookup outages become 500 |

Token parsing and verification happen separately from database lookup. Client token failures get the same 401 and WWW-Authenticate: Bearer header, while a database problem calls next(error). Roles are checked against the current loaded database user, so an old token cannot preserve a removed administrator role.

## API behavior

| Route | Access / result |
| --- | --- |
| POST /api/auth/register | Public; 201 user without a hash; normalized duplicate email 409; invalid fields 400 |
| POST /api/auth/login | Public; 200 token and user; missing/non-string fields 400; wrong/unknown credentials identical 401 |
| GET /api/me | Authenticated current user, no hash |
| GET/POST /api/books, GET/PUT/PATCH/DELETE /api/books/:id | Authenticated, owner only, including administrators |
| GET /api/stats | Caller-owned books only |
| GET/POST /api/authors, GET /api/authors/:id | Any authenticated user |
| PATCH/DELETE /api/authors/:id | Administrators only; referenced-author deletion remains 409 across all owners |

Every book read, count, write lookup and statistic includes the authenticated owner. The owner in an incoming body is ignored; PUT and PATCH cannot transfer it. An inaccessible book and a missing book both return the same 404 body. Existing genre/read/author/tag/title filters, sorting, pagination and X-Total-Count work on the caller's books. PUT resets omitted optional fields, whereas PATCH retains them.

JWTs use HS256 and the environment secret, with sub and role as application claims plus the standard iat and exp time claims. Verification pins HS256 and requires an expiry; malformed, expired, forged and deleted-user tokens receive a generic 401. Registration selects only email, passwordHash and role=user and relies on the unique database index for duplicates; it does not search before inserting.

The client stores only `{ token, user }` under localStorage key `reading-list-session`. Bootstrap makes the token available to the helper before React's first request; ProtectedRoute waits for /api/me. A 401 for the current sent token clears the session and shows an expiry message; a rejected stale request cannot clear a newer session. Mutations wait for successful responses, React updates are immutable, and user text is rendered as text.

## What was checked

Both `npm.cmd run lint` and `npm.cmd run build` passed in the client folder after fixing the missing author-update export. There are no new test scripts or documentation-generation tools in the repository.

The API checks covered registration, duplicate emails, invalid inputs, login, /api/me, missing and invalid tokens, ownership, per-user uniqueness and statistics, administrator author actions, malformed JSON and unknown routes. They also checked that a database failure during authentication returns 500 rather than 401, that hashes are hidden by default and removed from JSON, and that the server refuses to start with a missing or short secret.

The full seed was run twice against a temporary database and still produced the expected sample data. The administrator command was also repeated to check that it updates the matching account rather than creating duplicates. The API evidence below contains 45 recorded requests using `curl --include`.

The browser checks covered registration, returning to the requested page after login, session persistence after a reload, a new user's empty shelf, adding a book, author-name display, normalized tags, administrator author editing, server error messages, logout and automatic redirection after token expiry. Temporary browser accounts and records were removed afterward, leaving three sample accounts, four authors and eight books.

The curl checks used the actual server and models from this repository with a temporary database and an available HTTP port. That is why the recorded API port differs from the normal port 3000. The temporary database was removed afterward. Passwords, token values and the database hash value are redacted; status lines, other headers and response fields are captured output. Content-Length is the original header, before those redactions.

## Reasoning questions

### Why does middleware order matter?

For the experiment, authentication was put before CORS in a temporary server. The browser showed `Failed to fetch`, and OPTIONS was the first request to fail: it received 401 without an Access-Control-Allow-Origin header, so the browser never sent the GET. Keeping CORS before authentication lets the preflight finish without a token. The browser error and HTTP responses are included below.

### Why bcrypt instead of SHA-256?

Bcrypt is designed to make password guessing expensive and includes a salt in each hash. SHA-256 is a fast general-purpose hash, so using it directly would let an attacker try guesses much faster. On this computer, cost 14 took about sixteen times as long as cost 10; a higher cost slows an attacker down but also makes each login more expensive for the server. The application uses the required cost 12 and awaits the asynchronous bcrypt functions.

These are the measured samples. The login timings include local HTTP and curl-process overhead; the hashing timings measure the hash call itself.

| Check | Recorded times in milliseconds | Average |
| --- | --- | --- |
| Bcrypt cost 10 | 56.3, 56.5, 56.3 | 56.4 ms |
| Bcrypt cost 14 | 898.9, 896.9, 897.3 | 897.7 ms |
| Login: wrong | 256.6, 259.1, 256.6, 257.6, 268.6, 255.6 | 259.0 ms |
| Login: unknown | 258, 257.2, 257.3, 257.3, 255.6, 256 | 256.9 ms |

### What happened when the token was changed?

A valid token's payload was decoded, its role was changed to `admin`, and the changed payload was sent with the original signature. The API returned 401 because the signature no longer matched. Calling `jwt.decode` on that same token returned the altered role, since decoding only reads the contents and does not verify them. That is why access decisions use `jwt.verify` and the current user from MongoDB.

### When should the API return 401, 403 or 404?

A call to `/api/me` without a token returns 401 because the server has not established the caller's identity. A normal user deleting an author gets 403 because they are logged in but do not have the administrator role. Bob requesting Alice's book gets 404, just like a nonexistent book, so the response does not reveal whether another user's private book exists. Returning 401 for Bob would incorrectly imply that his login was invalid, while 403 would reveal the private resource.

### Do failed logins reveal which emails exist?

An unknown email and a wrong password returned the same status, message and Bearer challenge: 401 with `Authentication required`. Six alternating timing samples for each case are shown above. The unknown-email path still runs bcrypt.compare against a dummy cost-12 hash, which avoids skipping the expensive password comparison. Small timing differences can still come from database caching, scheduling and network noise, so these measurements do not prove that account enumeration is impossible.

### Does logging out invalidate the token?

After logging out in the browser, a previously issued token was sent again with curl, and `/api/me` still returned 200. Logout removes the browser's saved session, but a correctly signed token remains usable until it expires, unless the user is removed or another verification condition changes. Immediate revocation would need server-side tracking, such as a denylist or a token version checked on each request. Those extensions are not implemented here.

### Where is the token stored?

The client saves only the token and user object in localStorage so the session survives a reload. This makes XSS a concern because malicious JavaScript could read the token; the app renders user text through React and never inserts it as HTML. An httpOnly cookie would stop JavaScript reading the credential directly, but automatic cookie sending introduces CSRF considerations. This assignment uses the required Authorization header rather than a cookie session.

## Self-study notes

- **72 bytes:** Bcrypt uses only the first 72 bytes, and UTF-8 text can contain multiple bytes per character. The password helper enforces at least eight characters and Buffer.byteLength(password, 'utf8') <= 72 before hashing; the test sends 19 emoji and gets 400 rather than silent truncation. [bcrypt password limit](https://github.com/kelektiv/node.bcrypt.js#security-issues-and-concerns)
- **Dummy hash:** The server hashes a random throwaway value once at startup with cost 12. For an unknown email it still awaits bcrypt.compare against that hash, then returns the same generic response. This avoids an early-return enumeration shortcut. [OWASP discrepancy factors](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#authentication-responses)
- **Random secret:** Node's randomBytes supplies cryptographically strong random bytes; converting 48 bytes to hex gives a private 96-character value. The startup validator rejects absent/short secrets before listening. The generated value lives only in the ignored environment file. [Node crypto.randomBytes](https://nodejs.org/api/crypto.html#cryptorandombytessize-callback)
- **JWT options/errors:** Signing specifies HS256 and expiresIn; verification pins algorithms: ['HS256']. TokenExpiredError, JsonWebTokenError and NotBeforeError map to the generic 401. Unexpected verification/database failures go to the final 500 handler. [jsonwebtoken options and errors](https://github.com/auth0/node-jsonwebtoken)
- **Bearer challenge:** A 401 must explain which authentication scheme can be used. Both invalid credentials and invalid/missing tokens send WWW-Authenticate: Bearer, including otherwise identical unknown-email and wrong-password responses. [MDN WWW-Authenticate](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/WWW-Authenticate)
- **Expired token:** The expiry experiment signed an otherwise valid test token with expiresIn: -1, making its expiry already past, and received 401. The browser expiry experiment separately used a real login token lasting three seconds, then reloaded after it expired. [jsonwebtoken expiry option](https://github.com/auth0/node-jsonwebtoken)
- **Refresh tokens:** A refresh token is a separate, longer-lived credential exchanged for a new short-lived access token. It needs its own protection, revocation and rotation policy; it is explained here but not implemented, and no Auth0 service is used. [Auth0 refresh-token concepts](https://auth0.com/docs/secure/tokens/refresh-tokens)
- **React routing:** BrowserRouter wraps the context and Routes; a protected layout returns Outlet only after authentication, or Navigate with the originally requested location. The login page uses that location after success. [React Router declarative routing](https://reactrouter.com/start/declarative/routing)

## Problems I ran into

The biggest backend change was making ownership consistent. It had to be included in single-book lookups, updates, deletion, pagination counts and statistics, not just the list route. The old unique book index also needed to be replaced during the seed; otherwise two different users could still be blocked from saving the same title and author.

The client initially built with a warning because BooksPage called `updateAuthor`, but the authors API module did not export it. Adding the PATCH request fixed the warning, and editing a temporary author in the browser confirmed that the complete flow worked. Session startup also needed care: the saved token has to reach the request helper before the first request after a reload.

## Git history

The `assignment10-final` tag marks the previous assignment. The history after it can be checked with:

```powershell
git log --oneline assignment10-final..HEAD
git rev-list --count assignment10-final..HEAD
```

The assignment asks for at least 15 meaningful commits and visible progress over time. The log contains the actual commit dates and changes; no dates were changed to manufacture a timeline.

## Recorded evidence

The following sections contain the actual curl, MongoDB and browser results from 7 December 2026. The IDs and available test port belong to that recorded run. When repeating a request, use the IDs and tokens returned by your own local server.

## Curl evidence

Captured on 7 December 2026 against a disposable local database. Passwords and bearer token values are redacted. Status lines, headers and response fields are captured from curl --include. The test process chose an available port.

### 1. Registration returns no hash

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/auth/register" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"email":"new@example.com","password":"<TEST_PASSWORD>"}`

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 151
ETag: W/"97-eauyBRD1oTAXs0yY4i5+oVAO6mI"
Date: Mon, 07 Dec 2026 15:16:51 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"new@example.com","role":"user","createdAt":"2026-12-07T15:16:51.388Z","updatedAt":"2026-12-07T15:16:51.388Z","id":"6b16cde3990896ea887b8349"}
```

### 2. Registration ignores a requested admin role

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/auth/register" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"email":"role@example.com","password":"<TEST_PASSWORD>","role":"admin","unexpected":true}`

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 152
ETag: W/"98-LmtxWDii5y2fV+vOkdsM6CoJf8U"
Date: Mon, 07 Dec 2026 15:16:51 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"role@example.com","role":"user","createdAt":"2026-12-07T15:16:51.650Z","updatedAt":"2026-12-07T15:16:51.650Z","id":"6b16cde3990896ea887b834a"}
```

### 3. Duplicate normalized email

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/auth/register" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"email":" NEW@EXAMPLE.COM ","password":"<TEST_PASSWORD>"}`

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 53
ETag: W/"35-U5N6jK++59fV+OHV/tk2IbHs7BU"
Date: Mon, 07 Dec 2026 15:16:51 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A record with these values already exists"}
```

### 4. Invalid email

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/auth/register" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"email":"bad","password":"<TEST_PASSWORD>"}`

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-bIN9VSnwx6GgOPuLJAQI4+0tQv0"
Date: Mon, 07 Dec 2026 15:16:51 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A valid email is required"}
```

### 5. Short password

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/auth/register" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"email":"short@example.com","password":"<TEST_PASSWORD>"}`

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 55
ETag: W/"37-nMB6R38K32qNQeyaVw686Iycwls"
Date: Mon, 07 Dec 2026 15:16:51 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Password must contain at least 8 characters"}
```

### 6. UTF-8 password exceeds 72 bytes

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/auth/register" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"email":"bytes@example.com","password":"<TEST_PASSWORD>"}`

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 56
ETag: W/"38-ICfjdXoHpVMC+MbYU37+uL5WZLg"
Date: Mon, 07 Dec 2026 15:16:52 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Password must contain at most 72 UTF-8 bytes"}
```

### 7. Login ALICE@EXAMPLE.COM

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/auth/login" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"email":"ALICE@EXAMPLE.COM","password":"<TEST_PASSWORD>"}`

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 364
ETag: W/"16c-FWYXqAhUt2WH8Wgj4Znpz7E8x54"
Date: Mon, 07 Dec 2026 15:16:52 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"<TEST_TOKEN_REDACTED>","user":{"email":"alice@example.com","role":"user","createdAt":"2026-12-07T15:16:45.556Z","updatedAt":"2026-12-07T15:16:45.556Z","id":"6b16cdddf53baa8df8477c2f"}}
```

### 8. Login bob@example.com

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/auth/login" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"email":"bob@example.com","password":"<TEST_PASSWORD>"}`

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 362
ETag: W/"16a-Sz3AqCivWALzRcCCqHDNaQpvnBA"
Date: Mon, 07 Dec 2026 15:16:52 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"<TEST_TOKEN_REDACTED>","user":{"email":"bob@example.com","role":"user","createdAt":"2026-12-07T15:16:45.556Z","updatedAt":"2026-12-07T15:16:45.556Z","id":"6b16cdddf53baa8df8477c30"}}
```

### 9. Login admin@example.com

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/auth/login" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"email":"admin@example.com","password":"<TEST_PASSWORD>"}`

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 366
ETag: W/"16e-tEfxXnTPw6n4WptD5HPXJlzEBzQ"
Date: Mon, 07 Dec 2026 15:16:52 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"<TEST_TOKEN_REDACTED>","user":{"email":"admin@example.com","createdAt":"2026-12-07T15:16:45.785Z","role":"admin","updatedAt":"2026-12-07T15:16:45.785Z","id":"6b16cddd65fe7f5781f4a4e7"}}
```

### 10. Wrong password

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/auth/login" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"email":"alice@example.com","password":"<TEST_PASSWORD>"}`

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 11. Unknown email

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/auth/login" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"email":"absent@example.com","password":"<TEST_PASSWORD>"}`

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 12. Current user

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/me" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 153
ETag: W/"99-7wK99a/t7mY/l+LwlwVvmDvqXIA"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"alice@example.com","role":"user","createdAt":"2026-12-07T15:16:45.556Z","updatedAt":"2026-12-07T15:16:45.556Z","id":"6b16cdddf53baa8df8477c2f"}
```

### 13. Missing token

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/me"
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 14. Role changed without resigning token

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/me" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 15. Expired token

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/me" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 16. Unapproved algorithm

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/me" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 17. Malformed bearer token

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/me" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 18. Shared authors

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/authors" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 592
ETag: W/"250-mry9gYPZf4J3n4c/jFwDpByE7Js"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"name":"George Orwell","born":1903,"createdAt":"2026-12-07T15:16:45.792Z","updatedAt":"2026-12-07T15:16:45.792Z","id":"6b16cdddf53baa8df8477c32"},{"name":"J. R. R. Tolkien","born":1892,"createdAt":"2026-12-07T15:16:45.792Z","updatedAt":"2026-12-07T15:16:45.792Z","id":"6b16cdddf53baa8df8477c34"},{"name":"Jane Austen","born":1775,"createdAt":"2026-12-07T15:16:45.792Z","updatedAt":"2026-12-07T15:16:45.792Z","id":"6b16cdddf53baa8df8477c31"},{"name":"Stephen Hawking","born":1942,"createdAt":"2026-12-07T15:16:45.792Z","updatedAt":"2026-12-07T15:16:45.792Z","id":"6b16cdddf53baa8df8477c33"}]
```

### 19. Own books and count header

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/books" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
X-Total-Count: 5
Content-Type: application/json; charset=utf-8
Content-Length: 1564
ETag: W/"61c-2PEdv7v93RzkI0V9nG1l1fuRKHk"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"owner":"6b16cdddf53baa8df8477c2f","title":"Pride and Prejudice","author":{"name":"Jane Austen","id":"6b16cdddf53baa8df8477c31"},"year":1813,"genre":"fiction","read":true,"rating":5,"tags":["classic","romance"],"createdAt":"2026-12-07T15:16:45.799Z","updatedAt":"2026-12-07T15:16:45.799Z","id":"6b16cdddf53baa8df8477c35"},{"owner":"6b16cdddf53baa8df8477c2f","title":"Emma","author":{"name":"Jane Austen","id":"6b16cdddf53baa8df8477c31"},"year":1815,"genre":"fiction","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T15:16:45.800Z","updatedAt":"2026-12-07T15:16:45.800Z","id":"6b16cdddf53baa8df8477c36"},{"owner":"6b16cdddf53baa8df8477c2f","title":"1984","author":{"name":"George Orwell","id":"6b16cdddf53baa8df8477c32"},"year":1949,"genre":"fiction","read":true,"rating":4,"tags":["dystopia","politics"],"createdAt":"2026-12-07T15:16:45.800Z","updatedAt":"2026-12-07T15:16:45.800Z","id":"6b16cdddf53baa8df8477c37"},{"owner":"6b16cdddf53baa8df8477c2f","title":"Animal Farm","author":{"name":"George Orwell","id":"6b16cdddf53baa8df8477c32"},"year":1945,"genre":"fiction","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T15:16:45.800Z","updatedAt":"2026-12-07T15:16:45.800Z","id":"6b16cdddf53baa8df8477c38"},{"owner":"6b16cdddf53baa8df8477c2f","title":"A Brief History of Time","author":{"name":"Stephen Hawking","id":"6b16cdddf53baa8df8477c33"},"year":1988,"genre":"science","read":false,"rating":null,"tags":["space","physics"],"createdAt":"2026-12-07T15:16:45.800Z","updatedAt":"2026-12-07T15:16:45.800Z","id":"6b16cdddf53baa8df8477c39"}]
```

### 20. Another user cannot read this book

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/books/6b16cdddf53baa8df8477c35" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### 21. Another user cannot PUT this book

```powershell
curl.exe --include --request PUT "http://127.0.0.1:54296/api/books/6b16cdddf53baa8df8477c35" --header "Authorization: Bearer <TEST_TOKEN>" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{}`

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### 22. Another user cannot PATCH this book

```powershell
curl.exe --include --request PATCH "http://127.0.0.1:54296/api/books/6b16cdddf53baa8df8477c35" --header "Authorization: Bearer <TEST_TOKEN>" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{}`

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### 23. Another user cannot DELETE this book

```powershell
curl.exe --include --request DELETE "http://127.0.0.1:54296/api/books/6b16cdddf53baa8df8477c35" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### 24. Admin cannot read someone else's book

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/books/6b16cdddf53baa8df8477c35" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### 25. Book ignores an owner supplied in the body

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/books" --header "Authorization: Bearer <TEST_TOKEN>" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"title":"Private test book","author":"6b16cdddf53baa8df8477c32","year":2026,"owner":"6b16cdddf53baa8df8477c2f","tags":["TEST"]}`

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Location: /api/books/6b16cde5990896ea887b834c
Content-Type: application/json; charset=utf-8
Content-Length: 311
ETag: W/"137-EnmyY6V1m2onEGBb4hwITYBYMkQ"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"owner":"6b16cdddf53baa8df8477c30","title":"Private test book","author":{"name":"George Orwell","id":"6b16cdddf53baa8df8477c32"},"year":2026,"genre":"other","read":false,"rating":null,"tags":["test"],"createdAt":"2026-12-07T15:16:53.912Z","updatedAt":"2026-12-07T15:16:53.912Z","id":"6b16cde5990896ea887b834c"}
```

### 26. Same owner duplicate is rejected

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/books" --header "Authorization: Bearer <TEST_TOKEN>" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"title":"PRIVATE TEST BOOK","author":"6b16cdddf53baa8df8477c32","year":2026}`

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 53
ETag: W/"35-U5N6jK++59fV+OHV/tk2IbHs7BU"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A record with these values already exists"}
```

### 27. Different owner can use the same title and author

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/books" --header "Authorization: Bearer <TEST_TOKEN>" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"title":"Private test book","author":"6b16cdddf53baa8df8477c32","year":2026}`

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Location: /api/books/6b16cde5990896ea887b834e
Content-Type: application/json; charset=utf-8
Content-Length: 305
ETag: W/"131-qxwE98Y9zvT+2/wrpZvoNOUQDtg"
Date: Mon, 07 Dec 2026 15:16:53 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"owner":"6b16cdddf53baa8df8477c2f","title":"Private test book","author":{"name":"George Orwell","id":"6b16cdddf53baa8df8477c32"},"year":2026,"genre":"other","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T15:16:53.991Z","updatedAt":"2026-12-07T15:16:53.991Z","id":"6b16cde5990896ea887b834e"}
```

### 28. PUT cannot transfer ownership

```powershell
curl.exe --include --request PUT "http://127.0.0.1:54296/api/books/6b16cde5990896ea887b834c" --header "Authorization: Bearer <TEST_TOKEN>" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"title":"Replaced book","author":"6b16cdddf53baa8df8477c34","year":2025,"owner":"6b16cdddf53baa8df8477c2f"}`

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 304
ETag: W/"130-/kZVDoDGyHWqOczjmYrDKseBUnM"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"owner":"6b16cdddf53baa8df8477c30","title":"Replaced book","author":{"name":"J. R. R. Tolkien","id":"6b16cdddf53baa8df8477c34"},"year":2025,"genre":"other","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T15:16:53.912Z","updatedAt":"2026-12-07T15:16:54.037Z","id":"6b16cde5990896ea887b834c"}
```

### 29. PATCH preserves owner and updates tags

```powershell
curl.exe --include --request PATCH "http://127.0.0.1:54296/api/books/6b16cde5990896ea887b834c" --header "Authorization: Bearer <TEST_TOKEN>" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"owner":"6b16cdddf53baa8df8477c2f","tags":["Updated"],"read":true,"rating":5}`

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 309
ETag: W/"135-z10EkIkrfEg9ky+PVEKRm3WmeS4"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"owner":"6b16cdddf53baa8df8477c30","title":"Replaced book","author":{"name":"J. R. R. Tolkien","id":"6b16cdddf53baa8df8477c34"},"year":2025,"genre":"other","read":true,"rating":5,"tags":["updated"],"createdAt":"2026-12-07T15:16:53.912Z","updatedAt":"2026-12-07T15:16:54.086Z","id":"6b16cde5990896ea887b834c"}
```

### 30. Normal user cannot delete shared authors

```powershell
curl.exe --include --request DELETE "http://127.0.0.1:54296/api/authors/6b16cdddf53baa8df8477c32" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 41
ETag: W/"29-ggeyS0112wjoG6AaIc31KQpcR/Y"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Administrator access required"}
```

### 31. Normal user cannot edit shared authors

```powershell
curl.exe --include --request PATCH "http://127.0.0.1:54296/api/authors/6b16cdddf53baa8df8477c32" --header "Authorization: Bearer <TEST_TOKEN>" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"name":"Forbidden"}`

```http
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 41
ETag: W/"29-ggeyS0112wjoG6AaIc31KQpcR/Y"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Administrator access required"}
```

### 32. Admin still cannot delete a referenced author

```powershell
curl.exe --include --request DELETE "http://127.0.0.1:54296/api/authors/6b16cdddf53baa8df8477c32" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 55
ETag: W/"37-D353Pe7P6Ls2vHxJ8x42via4/yc"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Cannot delete an author who still has books"}
```

### 33. A normal user may add an author

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/authors" --header "Authorization: Bearer <TEST_TOKEN>" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"name":"Temporary author"}`

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Location: /api/authors/6b16cde6990896ea887b8350
Content-Type: application/json; charset=utf-8
Content-Length: 137
ETag: W/"89-uvcXcZvVnuyhYZ/37iiAC4PGEz0"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"name":"Temporary author","createdAt":"2026-12-07T15:16:54.248Z","updatedAt":"2026-12-07T15:16:54.248Z","id":"6b16cde6990896ea887b8350"}
```

### 34. Admin edits an author

```powershell
curl.exe --include --request PATCH "http://127.0.0.1:54296/api/authors/6b16cde6990896ea887b8350" --header "Authorization: Bearer <TEST_TOKEN>" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{"name":"Updated author"}`

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 135
ETag: W/"87-eQW1r6QMRPH0vrmJ5EDfPONzo9E"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"name":"Updated author","createdAt":"2026-12-07T15:16:54.248Z","updatedAt":"2026-12-07T15:16:54.290Z","id":"6b16cde6990896ea887b8350"}
```

### 35. Admin deletes an unreferenced author

```powershell
curl.exe --include --request DELETE "http://127.0.0.1:54296/api/authors/6b16cde6990896ea887b8350" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

### 36. Alice statistics

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/stats" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 97
ETag: W/"61-17t4Y6mjXDxxPodybHxAo9u69W4"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":6,"read":2,"unread":4,"averageRating":4.5,"byGenre":{"fiction":4,"science":1,"other":1}}
```

### 37. Bob statistics

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/stats" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 95
ETag: W/"5f-Vz8TmHeJ/12dKo2YmmFP19NbwQA"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":4,"read":1,"unread":3,"averageRating":5,"byGenre":{"other":1,"fantasy":2,"science":1}}
```

### 38. Pagination and filters still work

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/books?genre=fiction&limit=1&page=1&sort=title" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
X-Total-Count: 4
Content-Type: application/json; charset=utf-8
Content-Length: 313
ETag: W/"139-zCJYy1HzoNlHXhu1yxL1dKlyNvo"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"owner":"6b16cdddf53baa8df8477c2f","title":"1984","author":{"name":"George Orwell","id":"6b16cdddf53baa8df8477c32"},"year":1949,"genre":"fiction","read":true,"rating":4,"tags":["dystopia","politics"],"createdAt":"2026-12-07T15:16:45.800Z","updatedAt":"2026-12-07T15:16:45.800Z","id":"6b16cdddf53baa8df8477c37"}]
```

### 39. ID middleware rejects malformed ids

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/books/invalid" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 31
ETag: W/"1f-QkyXefXocS+cp32sQlLNSExLijE"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid resource id"}
```

### 40. Unknown API route

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/unknown"
```

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 21
ETag: W/"15-bm7tJgu8FHlq5QU+Y6gDxOGPfRc"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Not found"}
```

### 41. Prefix protection applies to future routes

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/books/future/route"
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### 42. Malformed JSON is still JSON

```powershell
curl.exe --include --request POST "http://127.0.0.1:54296/api/auth/login" --header "Content-Type: application/json" --data-binary @request.json
```

request.json: `{broken`

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 31
ETag: W/"1f-mmbNKNr5+JE5unTdzNmIUtedyt8"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Malformed JSON body"}
```

### 43. CORS preflight does not need a token

```powershell
curl.exe --include --request OPTIONS "http://127.0.0.1:54296/api/books" --header "Origin: http://localhost:5173" --header "Access-Control-Request-Method: GET" --header "Access-Control-Request-Headers: authorization"
```

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Length: 0
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

### 44. Authentication database failure is a 500

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/me" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 500 Internal Server Error
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 32
ETag: W/"20-cI8B1wZuBEyTE5ClDvphKZx7wd0"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Something went wrong"}
```

### 45. Token user no longer exists

```powershell
curl.exe --include --request GET "http://127.0.0.1:54296/api/me" --header "Authorization: Bearer <TEST_TOKEN>"
```

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:16:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```


## MongoDB evidence

Captured inside the running Compose MongoDB container on 7 December 2026. The bcrypt hash value is redacted.

### db.users.findOne()

```powershell
docker exec assignment11-mongo-1 mongosh readinglist --quiet --eval "db.users.findOne()"
```

```text
{
  _id: ObjectId('6b16cddbede3d0c2ffe7ca14'),
  email: 'bob@example.com',
  passwordHash: '<bcrypt cost-12 hash redacted>',
  role: 'user',
  createdAt: ISODate('2026-12-07T15:16:43.007Z'),
  updatedAt: ISODate('2026-12-07T15:16:43.007Z'),
  __v: 0
}
```

### db.books.findOne()

```powershell
docker exec assignment11-mongo-1 mongosh readinglist --quiet --eval "db.books.findOne()"
```

```text
{
  _id: ObjectId('6b16cddbede3d0c2ffe7ca1c'),
  owner: ObjectId('6b16cddbede3d0c2ffe7ca13'),
  title: 'Animal Farm',
  author: ObjectId('6b16cddbede3d0c2ffe7ca16'),
  year: 1945,
  genre: 'fiction',
  read: false,
  rating: null,
  tags: [],
  createdAt: ISODate('2026-12-07T15:16:43.270Z'),
  updatedAt: ISODate('2026-12-07T15:16:43.270Z'),
  __v: 0
}
```

Users store normalized email, passwordHash, role, IDs and timestamps; no plaintext password is present. Book owner and author are ObjectId references. Populating author names affects the API representation, not how references are stored.

For a fresh clone started with `docker compose up -d`, the equivalent commands are:

```powershell
docker compose exec mongo mongosh readinglist --quiet --eval "db.users.findOne()"
docker compose exec mongo mongosh readinglist --quiet --eval "db.books.findOne()"
```

The recorded commands used the name of the already-running local Compose container.


## Browser and middleware experiments

### Logout token replay

After logging out in the original React client, curl replayed a token that had been issued beforehand. The API still accepted it:

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Type: application/json; charset=utf-8
Content-Length: 166
ETag: W/"a6-eG8czspYiCBknBjNYFfcm6Mmrxo"
Date: Mon, 07 Dec 2026 15:28:16 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"browser-user-check@example.com","role":"user","createdAt":"2026-12-07T15:25:49.751Z","updatedAt":"2026-12-07T15:25:49.751Z","id":"6b16cffd23fc96655119adb2"}
```

### Incorrect middleware order

Temporary experiment code outside the repository placed requireAuth before cors. The browser displayed Failed to fetch and its console recorded CORS order experiment: Failed to fetch. OPTIONS was the first request to fail; the server recorded OPTIONS /api/books 401. A matching curl preflight captured these headers:

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:28:16 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

The response has no Access-Control-Allow-Origin header, so the browser blocked the GET before it could be sent. The temporary server used ports 3002 and 3003; the real API kept the correct order throughout.

### Correct preflight

The original client runs on port 5173 and sends Authorization to the API on port 3000. The preflight has Origin, Access-Control-Request-Method: GET and Access-Control-Request-Headers: authorization; it does not carry a bearer token. The working API returned:

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization
Access-Control-Expose-Headers: X-Total-Count,WWW-Authenticate
Content-Length: 0
Date: Mon, 07 Dec 2026 15:28:16 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

During the browser checks, the API logged OPTIONS followed by GET for books, authors, statistics and /api/me. In the browser Network tab, select the OPTIONS request and inspect the allow-origin, allow-methods and allow-headers values above. The browser was able to send the authenticated request after this preflight.

### Client observations

- An unauthenticated visit to /books?check=original redirected to /login. Registration returned to the complete requested URL.
- A fresh user saw an empty private shelf and no author edit/delete buttons.
- Reload kept the session, and /api/me revalidated it before the books loaded.
- Adding a book displayed the server-confirmed result, populated author name, lowercase browser/test tags and updated statistics.
- The administrator saw author edit/delete buttons. Adding a temporary author and changing its name with Save author succeeded; Author updated appeared. This also verified the repaired updateAuthor export at runtime.
- A wrong login displayed Authentication required from the server. Submit controls were disabled while waiting.
- A temporary three-second token expired; reload redirected to login and displayed Your session has expired. Please log in again. The normal one-hour process setting was restored afterward; the private .env file was not changed.
- No console errors occurred in the successful registration, book creation or author editing flows.
- The temporary browser accounts, book and author were removed. The application database contains the required 3 seeded accounts, 8 books and 4 authors.
