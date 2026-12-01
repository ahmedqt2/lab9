# Assignment 10 - Reading List

This continues Assignment 9 in the same Git repository. Books and authors are now stored in MongoDB through Mongoose. The Assignment 9 README is preserved in the collapsed historical section at the end.

## Current status

The backend has author and book routes, schema validation, case-insensitive book uniqueness, author references, filtering, sorting, pagination, database statistics, and a repeatable seed script. The backend evidence and experiments below were recorded against the current server and models using isolated test data.

The React client uses function components and hooks, populated author names and string IDs, separate books and authors API modules, and a shared Fetch helper. It includes author selection and management, author filtering, editable tags, validation details, and server pagination using X-Total-Count. Mutations wait for the server response, controls are disabled while saving, and read requests are cancelled when their effect is replaced or unmounted.

The obsolete in-memory store and validators were removed in their own cleanup commit. Backend evidence and browser verification are recorded below. Review the reasoning explanations and express them in your own words before submission.

## Run the project

Use Node.js 26, Docker Desktop with Compose, and the dependency versions recorded in the package lockfiles. On Windows PowerShell, use `npm.cmd` if execution policy prevents `npm.ps1` from running.

From the repository root:

~~~powershell
docker compose up -d
~~~

For a fresh clone, open a server terminal:

~~~powershell
cd server
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run seed
npm.cmd run dev
~~~

Copy the example only when creating the local environment file. Running the seed script clears the authors and books collections and replaces their data.

In another terminal:

~~~powershell
cd client
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
~~~

The Vite React client opens at [http://localhost:5173](http://localhost:5173). Keep both development terminals running while using the app. Stop a running process with Ctrl+C. If the page shows Failed to fetch, check that MongoDB is running and the API terminal shows that it is listening on port 3000, then use Try again.

The server scripts are:

| Command in server/ | Purpose |
| --- | --- |
| npm.cmd start | Load .env and run server.js |
| npm.cmd run dev | Load .env and run Node watch mode |
| npm.cmd run seed | Reset and insert the sample data, then disconnect |

## Configuration

| Location | Variable | Local value |
| --- | --- | --- |
| server/.env | PORT | 3000 |
| server/.env | CLIENT_ORIGIN | http://localhost:5173 |
| server/.env | MONGODB_URI | mongodb://127.0.0.1:27017/readinglist |
| client/.env | VITE_API_URL | http://localhost:3000 |

The API URL has no trailing `/api` because the API module supplies the route paths. Restart Vite after changing its environment file.

Commit the `.env.example` files. Real `.env` files are excluded by the repository's `.gitignore` rules. Atlas users change their private MONGODB_URI value, document that choice at the top of the README, and retain the Compose file.

The root Compose file uses `mongo:8`, publishes `127.0.0.1:27017:27017`, and mounts the named `mongo-data` volume at `/data/db`. MongoDB connects before the HTTP server listens, with a 5-second server selection timeout. Both model indexes are initialized before requests are accepted.

## Files

- `compose.yaml`: MongoDB service and named volume.
- `server/server.js`: Express routes, query checks, database statistics, startup and error handling.
- `server/models/Author.js`: author schema, unique name, timestamps.
- `server/models/Book.js`: book schema, author reference, embedded tags, validation and compound unique index.
- `server/models/toJSON.js`: shared transform exposing string id and removing _id and __v.
- `server/dbErrors.js`: database error translation.
- `server/seed.js`: repeatable seed script.
- `server/.env.example` and `client/.env.example`: configuration examples.
- `client/src/App.jsx`: hooks, request cancellation, confirmed mutations, filters and pagination.
- `client/src/api/books.js` and `client/src/api/authors.js`: book and author API operations.
- `client/src/api/request.js`: shared Fetch helper, JSON errors and validation details.
- `client/src/components/`: book forms and cards, filters, author management, statistics and error messages.
- `README.md`: setup, backend evidence, reasoning notes and research.

The server no longer contains or imports booksStore.js or validate.js.

## React verification

On December 1, 2026, `npm.cmd run lint` and `npm.cmd run build` both passed in the client folder. The production build transformed 26 modules successfully.

The following checks were performed through the running browser with temporary records:

- Retried after the API was started: the original 8 books, 4 authors and statistics loaded.
- Added an author, then submitted a book with six tags: the page showed Validation failed and the detail A book can have at most 5 tags, while retaining the entered form values.
- Saved the book with React and Test tags: the author name appeared and the tags were returned as react and test.
- Tried deleting that referenced author: the page displayed Cannot delete an author who still has books and retained the author.
- Opened the book editor: its author and tags were prefilled. Changed the title, year, tags, read state and rating, then saved successfully.
- Marked the test book unread: the rating became empty and its rating control was disabled.
- Filtered by the test author: one matching book appeared. Searched for a nonexistent title: zero matches and the empty state appeared.
- Created enough temporary books for 11 total: Next opened page 2 of 2 with one book and Next disabled. Deleting that book returned to page 1 of 1 with 10 books.
- Deleted the remaining temporary books and author: the author filter reset to All authors and the original dataset was restored.
- Reloaded: 8 total, 2 read, 6 unread, average 4.5; the browser console had no errors.

The effect cleanup and abort guards were also inspected to ensure obsolete requests cannot replace newer results. Fetch calls are confined to the shared API helper.

## Data and API

Each book references an Author ObjectId in MongoDB. API book responses populate that reference and expose the author as `{ "id": "...", "name": "..." }`. Tags are embedded strings, trimmed and converted to lowercase, with at most five tags of 1 to 20 characters each.

Schemas define required fields, year bounds, integer checks, allowed genres, defaults and timestamps. A non-null rating must be an integer from 1 to 5 and requires read=true. Unknown body fields and client-supplied id values are ignored by the route field selection.

Author names have a unique index. Books have a unique compound index on title and author, with English collation strength 2 so changing only title capitalization still produces a duplicate.

| Method | Route | Successful response |
| --- | --- | --- |
| GET | /api/authors | 200, authors sorted by name |
| GET | /api/authors/:id | 200, one author |
| POST | /api/authors | 201, author and Location header |
| PATCH | /api/authors/:id | 200, updated author |
| DELETE | /api/authors/:id | 204, only when the author has no books |
| GET | /api/books | 200, array and X-Total-Count header |
| GET | /api/books/:id | 200, book with populated author |
| POST | /api/books | 201, book and Location header |
| PUT | /api/books/:id | 200, complete replacement |
| PATCH | /api/books/:id | 200, partial change |
| DELETE | /api/books/:id | 204, no body |
| GET | /api/stats | 200, statistics computed from MongoDB |

PUT and PATCH load the document, change its fields and call save(). PUT requires title, author and year; omitted optional fields return to the schema defaults. PATCH preserves omitted fields. Creating or changing a book checks that its author exists, and deleting an author with books returns 409.

### Query options

| Parameter | Accepted value |
| --- | --- |
| genre | fiction, non-fiction, science, history, fantasy, other |
| read | true or false |
| author | A valid author ObjectId |
| tag | A tag; the query trims and lowercases it |
| q | Case-insensitive title substring; regex characters are escaped |
| sort | title, year, rating, createdAt; default createdAt |
| order | asc or desc; default asc |
| limit | Integer from 1 to 50; default 10 |
| page | Positive integer; default 1 |

Filters can be combined. Unknown parameters, repeated parameters and invalid values return 400. The response stays an array, and X-Total-Count reports the matching count before pagination. The page query and count run together using Promise.all; the CORS configuration exposes the count header to the browser.

For rating sorting, unrated books have null ratings. They appear first in ascending order and last in descending order because MongoDB sorts null below numbers. This was also verified against the test data. [MongoDB BSON comparison order](https://www.mongodb.com/docs/manual/reference/bson-type-comparison-order/)

### Errors

- Malformed resource ID: 400. Valid ID with no matching resource: 404.
- Schema validation failure: 400 with error and a details array.
- Duplicate index error code 11000: 409.
- Book author that does not exist: 400.
- Deleting an author with books: 409.
- Malformed JSON: 400 with a JSON error.
- Unknown API route: 404 with `{ "error": "Not found" }`.
- Unexpected errors: logged on the server; 500 with `{ "error": "Something went wrong" }`.

GET /api/crash retains the Assignment 9 async-error demonstration. The four-argument error middleware is after the routes.

## Seed data

The script creates 4 authors and 8 books: 4 fiction, 2 fantasy and 2 science. Two books are read and rated, with ratings 5 and 4; three books have tags. Both collections are cleared before insertion, and the connection is closed in finally.

The repeated seed test succeeded twice, each time printing:

~~~text
Seeded 4 authors and 8 books
~~~

## Assignment 10 curl evidence

The following responses were recorded on 30 November 2026 using the current backend code and schemas. Verification used a separate temporary MongoDB database seeded by the project's seed script; the regular readinglist database was not modified. The test server used an automatically allocated HTTP port, so the recorded URLs differ from normal port 3000.

Commands are shown in PowerShell form. JSON input was supplied to curl on stdin; the response status lines, headers and bodies below are captured output. The final two requests belong to the isolated referential-integrity experiment with its guard temporarily removed in a scratch server copy.

### 1. Statistics before a change

~~~powershell
curl.exe --include --silent --show-error --request GET "http://localhost:53025/api/stats"
~~~

~~~text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 99
ETag: W/"63-2vCLMNaztEVebZGZhH4D935bNRE"
Date: Mon, 30 Nov 2026 20:55:33 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":2,"unread":6,"averageRating":4.5,"byGenre":{"fiction":4,"fantasy":2,"science":2}}
~~~

### 2. Combined query with total-count header

~~~powershell
curl.exe --include --silent --show-error --request GET "http://localhost:53025/api/books?genre=science&limit=1&page=1&sort=title"
~~~

~~~text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
X-Total-Count: 2
Content-Type: application/json; charset=utf-8
Content-Length: 299
ETag: W/"12b-sbqKtPwVegOevuv92ZcJqtFKiGM"
Date: Mon, 30 Nov 2026 20:55:33 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"title":"A Brief History of Time","author":{"name":"Stephen Hawking","id":"6b0de2c2cdd661cb7f0be53a"},"year":1988,"genre":"science","read":false,"rating":null,"tags":["space","physics"],"createdAt":"2026-11-30T20:55:30.296Z","updatedAt":"2026-11-30T20:55:30.296Z","id":"6b0de2c2cdd661cb7f0be540"}]
~~~

### 3. One book with populated author

~~~powershell
curl.exe --include --silent --show-error --request GET "http://localhost:53025/api/books/6b0de2c2cdd661cb7f0be540"
~~~

~~~text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 297
ETag: W/"129-1WrvofMUUdfVktYz0CCgZa/nCvU"
Date: Mon, 30 Nov 2026 20:55:33 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"A Brief History of Time","author":{"name":"Stephen Hawking","id":"6b0de2c2cdd661cb7f0be53a"},"year":1988,"genre":"science","read":false,"rating":null,"tags":["space","physics"],"createdAt":"2026-11-30T20:55:30.296Z","updatedAt":"2026-11-30T20:55:30.296Z","id":"6b0de2c2cdd661cb7f0be540"}
~~~

### 4. Create book with Location header

~~~powershell
'{"title":"README Evidence Book","author":"6b0de2c2cdd661cb7f0be53a","year":2020,"genre":"science"}' | curl.exe --include --silent --show-error --request POST --header "Content-Type: application/json" --data-binary "@-" "http://localhost:53025/api/books"
~~~

~~~text
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Location: /api/books/6b0de2c54c610042b1aceb66
Content-Type: application/json; charset=utf-8
Content-Length: 277
ETag: W/"115-Is7YU2HTKnqNNsn+WUDpPWvpaq0"
Date: Mon, 30 Nov 2026 20:55:33 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"README Evidence Book","author":{"name":"Stephen Hawking","id":"6b0de2c2cdd661cb7f0be53a"},"year":2020,"genre":"science","read":false,"rating":null,"tags":[],"createdAt":"2026-11-30T20:55:33.930Z","updatedAt":"2026-11-30T20:55:33.930Z","id":"6b0de2c54c610042b1aceb66"}
~~~

### 5. Statistics after creation

~~~powershell
curl.exe --include --silent --show-error --request GET "http://localhost:53025/api/stats"
~~~

~~~text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 99
ETag: W/"63-KbZUN34h5AioSY/BQirWjAzbfng"
Date: Mon, 30 Nov 2026 20:55:33 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":9,"read":2,"unread":7,"averageRating":4.5,"byGenre":{"fiction":4,"fantasy":2,"science":3}}
~~~

### 6. Schema validation includes field details

~~~powershell
'{"title":"Invalid year","author":"6b0de2c2cdd661cb7f0be53a","year":999}' | curl.exe --include --silent --show-error --request POST --header "Content-Type: application/json" --data-binary "@-" "http://localhost:53025/api/books"
~~~

~~~text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 104
ETag: W/"68-JRtPWB0Q5NuIoy1Hga6+xgM1DMo"
Date: Mon, 30 Nov 2026 20:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["Path `year` (999) is less than minimum allowed value (1000)."]}
~~~

### 7. Malformed book id

~~~powershell
curl.exe --include --silent --show-error --request GET "http://localhost:53025/api/books/invalid"
~~~

~~~text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 27
ETag: W/"1b-goxCJhkaRe4RNY94h7BDI5WMAnE"
Date: Mon, 30 Nov 2026 20:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid book id"}
~~~

### 8. Well-formed missing book id

~~~powershell
curl.exe --include --silent --show-error --request GET "http://localhost:53025/api/books/000000000000000000000000"
~~~

~~~text
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 30 Nov 2026 20:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
~~~

### 9. Book author id does not exist

~~~powershell
'{"title":"Missing author","author":"000000000000000000000000","year":2020}' | curl.exe --include --silent --show-error --request POST --header "Content-Type: application/json" --data-binary "@-" "http://localhost:53025/api/books"
~~~

~~~text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 33
ETag: W/"21-jqjIm7gflH5qz/cWGbdYXRXiACw"
Date: Mon, 30 Nov 2026 20:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Author does not exist"}
~~~

### 10. Case-insensitive duplicate book

~~~powershell
'{"title":"readme evidence book","author":"6b0de2c2cdd661cb7f0be53a","year":2020}' | curl.exe --include --silent --show-error --request POST --header "Content-Type: application/json" --data-binary "@-" "http://localhost:53025/api/books"
~~~

~~~text
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 53
ETag: W/"35-U5N6jK++59fV+OHV/tk2IbHs7BU"
Date: Mon, 30 Nov 2026 20:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A record with these values already exists"}
~~~

### 11. Author deletion is blocked while books reference it

~~~powershell
curl.exe --include --silent --show-error --request DELETE "http://localhost:53025/api/authors/6b0de2c2cdd661cb7f0be53a"
~~~

~~~text
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 55
ETag: W/"37-D353Pe7P6Ls2vHxJ8x42via4/yc"
Date: Mon, 30 Nov 2026 20:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Cannot delete an author who still has books"}
~~~

### 12. Rating an unread book is rejected

~~~powershell
'{"rating":4}' | curl.exe --include --silent --show-error --request PATCH --header "Content-Type: application/json" --data-binary "@-" "http://localhost:53025/api/books/6b0de2c54c610042b1aceb66"
~~~

~~~text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 104
ETag: W/"68-8DkDdJ5/YyKgwl9Tc6cFu6c61NQ"
Date: Mon, 30 Nov 2026 20:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["Rating must be an integer and is only allowed for read books"]}
~~~

### 13. First book deletion

~~~powershell
curl.exe --include --silent --show-error --request DELETE "http://localhost:53025/api/books/6b0de2c54c610042b1aceb66"
~~~

~~~text
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Date: Mon, 30 Nov 2026 20:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5
~~~

### 14. Same deletion repeated

~~~powershell
curl.exe --include --silent --show-error --request DELETE "http://localhost:53025/api/books/6b0de2c54c610042b1aceb66"
~~~

~~~text
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 30 Nov 2026 20:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
~~~

### 15. Repeated query parameter

~~~powershell
curl.exe --include --silent --show-error --request GET "http://localhost:53025/api/books?genre=fiction&genre=history"
~~~

~~~text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 43
ETag: W/"2b-KbQSL0nV4gn4Jssr/vMGu9RuLK4"
Date: Mon, 30 Nov 2026 20:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Repeated query parameter: genre"}
~~~

### 16. Malformed JSON body

~~~powershell
'{' | curl.exe --include --silent --show-error --request POST --header "Content-Type: application/json" --data-binary "@-" "http://localhost:53025/api/books"
~~~

~~~text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 31
ETag: W/"1f-mmbNKNr5+JE5unTdzNmIUtedyt8"
Date: Mon, 30 Nov 2026 20:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Malformed JSON body"}
~~~

### 17. Statistics immediately before server-process restart

~~~powershell
curl.exe --include --silent --show-error --request GET "http://localhost:53025/api/stats"
~~~

~~~text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 99
ETag: W/"63-2vCLMNaztEVebZGZhH4D935bNRE"
Date: Mon, 30 Nov 2026 20:55:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":2,"unread":6,"averageRating":4.5,"byGenre":{"fiction":4,"fantasy":2,"science":2}}
~~~

### 18. Statistics after server-process restart

~~~powershell
curl.exe --include --silent --show-error --request GET "http://localhost:53046/api/stats"
~~~

~~~text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 99
ETag: W/"63-2vCLMNaztEVebZGZhH4D935bNRE"
Date: Mon, 30 Nov 2026 20:55:35 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":2,"unread":6,"averageRating":4.5,"byGenre":{"fiction":4,"fantasy":2,"science":2}}
~~~

### 19. Temporary experiment: author check removed in isolated server copy

~~~powershell
curl.exe --include --silent --show-error --request DELETE "http://localhost:53055/api/authors/6b0de2c7cdd661cb7f0be546"
~~~

~~~text
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Date: Mon, 30 Nov 2026 20:55:35 GMT
Connection: keep-alive
Keep-Alive: timeout=5
~~~

### 20. Temporary experiment: populate after author deletion

~~~powershell
curl.exe --include --silent --show-error --request GET "http://localhost:53055/api/books/6b0de2c7cdd661cb7f0be547"
~~~

~~~text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 221
ETag: W/"dd-WoVzaSLN54vRdJUXC6ReGVWpV0k"
Date: Mon, 30 Nov 2026 20:55:35 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Integrity Probe Book","author":null,"year":2020,"genre":"other","read":false,"rating":null,"tags":[],"createdAt":"2026-11-30T20:55:35.080Z","updatedAt":"2026-11-30T20:55:35.080Z","id":"6b0de2c7cdd661cb7f0be547"}
~~~

## mongosh evidence

These commands ran inside the MongoDB container against the isolated verification database:

~~~javascript
db.books.findOne()
~~~

~~~text
{
  _id: ObjectId('6b0de2c2cdd661cb7f0be53f'),
  title: 'Animal Farm',
  author: ObjectId('6b0de2c2cdd661cb7f0be539'),
  year: 1945,
  genre: 'fiction',
  read: false,
  rating: null,
  tags: [],
  createdAt: ISODate('2026-11-30T20:55:30.296Z'),
  updatedAt: ISODate('2026-11-30T20:55:30.296Z'),
  __v: 0
}
~~~

~~~javascript
db.authors.findOne()
~~~

~~~text
{
  _id: ObjectId('6b0de2c2cdd661cb7f0be538'),
  name: 'Jane Austen',
  born: 1775,
  createdAt: ISODate('2026-11-30T20:55:30.290Z'),
  updatedAt: ISODate('2026-11-30T20:55:30.290Z'),
  __v: 0
}
~~~

~~~javascript
db.books.getIndexes()
~~~

~~~text
[
  { v: 2, key: { _id: 1 }, name: '_id_' },
  {
    v: 2,
    key: { title: 1, author: 1 },
    name: 'title_1_author_1',
    unique: true,
    collation: {
      locale: 'en',
      caseLevel: false,
      caseFirst: 'off',
      strength: 2,
      numericOrdering: false,
      alternate: 'non-ignorable',
      maxVariable: 'punct',
      normalization: false,
      backwards: false,
      version: '57.1'
    }
  }
]
~~~

The book's author field is stored as an ObjectId, while the author's name is in the authors collection. Stored documents retain _id and __v; the shared JSON transform changes the HTTP representation. The title_1_author_1 index is unique and has collation strength 2.

## Reasoning notes

These notes describe the recorded experiments. Review the explanations and put them into your own words for the assignment's 2-to-4-sentence answers.

1. **Persistence.** Restarting the test server process preserved all eight seeded books. In a separate Compose project using mongo:8 and a named volume at /data/db, a probe document survived down followed by up, but its count became zero after down -v followed by up without seeding. The named volume explains persistence across container replacement, while -v removes that volume. [Docker compose down](https://docs.docker.com/reference/cli/docker/compose/down/)

2. **Unique.** Creating the same title and author again, with different title capitalization, produced MongoServerError with code 11000. Unique creates a database index rather than a Mongoose field validator, so duplicate failures are handled separately from ValidationError. The shared database error helper translates code 11000 into HTTP 409. [Mongoose validation and unique](https://mongoosejs.com/docs/validation.html)

3. **Update validators.** The scratch experiment stored year 2027 with findByIdAndUpdate and no options. After restoring year 2020, the same future-year update with runValidators:true failed with ValidationError and left the stored year at 2020. The application uses find, change and save so validation sees the full document, including the relationship between read and rating. [Mongoose update validation](https://mongoosejs.com/docs/validation.html#update-validators)

4. **Not found versus invalid.** A malformed ObjectId is rejected with 400 before the route queries MongoDB; without this guard, casting a malformed value can produce CastError. A well-formed ObjectId that matches nothing is accepted as an ID, but findById returns null. That case becomes 404 because the resource does not exist.

5. **Embedding versus referencing.** Tags belong to one book and form a short bounded list, so they are embedded in that book document. Authors have an independent resource and can be shared by many books, so books reference them. If tags needed their own descriptions and management, a separate tag collection could be useful.

6. **Integrity and populate.** In a scratch server copy with the author-deletion check removed, deletion succeeded and requesting a related book returned author:null. Populate resolves stored author IDs into author documents, and a missing referenced document cannot be populated. For ten books, debug logging showed one books.find and one authors.find with the referenced IDs batched into an $in query. [Mongoose populate](https://mongoosejs.com/docs/populate.html)

7. **Secrets and configuration.** The local connection string belongs in server/.env; .env.example, server.js and seed.js also contain the non-secret local connection example or fallback. The ignore rules exclude real environment files, while example files and source are committed. A classmate or Atlas user changes MONGODB_URI in their private environment file, and the Node scripts load that value without a source-code edit.

### Recorded experiment observations

~~~text
Seed script ran twice successfully; both runs printed Seeded 4 authors and 8 books.

Restarted the actual test server process: all 8 seeded books and the statistics were unchanged.

Duplicate experiment: name=MongoServerError, code=11000.

findByIdAndUpdate with no options stored future year 2027.

With runValidators:true, future year failed with ValidationError; stored year stayed 2020.

find -> change -> save rejected changing only read to false on a book whose rating was 4.

In an isolated server copy with the author-deletion check temporarily removed, deletion returned 204 and the book response contained author:null. The original project check was unchanged.

Populate experiment returned 10 books; debug output showed 2 find queries:
books.find [{},{"limit":10}]
authors.find [{"_id":{"$in":["6b0de2c2cdd661cb7f0be539","6b0de2c2cdd661cb7f0be538","6b0de2c2cdd661cb7f0be53b","6b0de2c2cdd661cb7f0be53a"]}},{"projection":{"name":1}}]

Normal JSON keys: title, author, year, genre, read, rating, tags, createdAt, updatedAt, id
Lean object keys: _id, title, author, year, genre, read, rating, tags, createdAt, updatedAt, __v

Rating sort ascending: first rating=null; descending: first rating=5, last rating=null.

Separate Docker project codex-a10-readme-1796072123141 used mongo:8 and a named mongo-data volume at /data/db, with no host ports. Count before down: 1; after down/up: 1; after down -v/up without seeding: 0.
~~~

The persistence experiment used a separate Docker project with its own named volume and no published host port. Container shell commands were sufficient for that test; the actual project keeps its required localhost-only port mapping. The scratch resources were removed after recording the results.

## Self-study

- **Case-insensitive uniqueness:** The compound index uses collation with locale en and strength 2. The duplicate-case experiment returned 11000 at the database and 409 through the API. [MongoDB case-insensitive indexes](https://www.mongodb.com/docs/manual/core/index-case-insensitive/)
- **Statistics choice:** The current implementation selects genre, read and rating from MongoDB on every request and calculates the totals in JavaScript. It keeps the previous response shape and rounds the average to two decimal places; no rated books produces null. This is straightforward for the assignment dataset, while an aggregation pipeline would avoid transferring every book as the collection grows. [Mongoose aggregation API](https://mongoosejs.com/docs/api/aggregate.html)
- **ObjectId checks:** isValidObjectId accepts values Mongoose can cast, while isObjectIdOrHexString is stricter. The HTTP routes use the stricter helper for path IDs and author references. [Mongoose isObjectIdOrHexString](https://mongoosejs.com/docs/api/mongoose.html#Mongoose.prototype.isObjectIdOrHexString())
- **Debug logging:** A temporary mongoose debug callback captured the two queries shown in the observations. Debug logging was disabled after the experiment. [Mongoose debug option](https://mongoosejs.com/docs/api/mongoose.html#Mongoose.prototype.set())
- **Lean:** The recorded normal JSON result exposed id and omitted _id and __v, while the lean object retained _id and __v. Lean returns plain objects rather than hydrated documents, so this application keeps normal documents for responses that depend on the schema's toJSON transform. [Mongoose lean](https://mongoosejs.com/docs/tutorials/lean.html)
- **Docker logs:** The command below reads the database container logs. The recorded scratch-container excerpt contains connection-ended events, showing the client sessions closing after the shell commands.

~~~powershell
docker compose logs --tail 20 mongo
~~~

~~~text
mongo-1  | {"t":{"$date":"2026-11-30T20:55:51.485+00:00"},"s":"I",  "c":"NETWORK",  "id":22944,   "ctx":"conn9","msg":"Connection ended","attr":{"remote":"127.0.0.1:48162","isLoadBalanced":false,"isProxyUnixSock":false,"isPriority":false,"uuid":{"uuid":{"$uuid":"4088c780-8e59-4a80-9762-2d9e6ee0c188"}},"connectionId":9,"local":"127.0.0.1:27017","connectionCount":2}}
mongo-1  | {"t":{"$date":"2026-11-30T20:55:51.485+00:00"},"s":"I",  "c":"NETWORK",  "id":22944,   "ctx":"conn8","msg":"Connection ended","attr":{"remote":"127.0.0.1:48150","isLoadBalanced":false,"isProxyUnixSock":false,"isPriority":false,"uuid":{"uuid":{"$uuid":"3594d916-45c5-475a-baa2-9d5fa571db57"}},"connectionId":8,"local":"127.0.0.1:27017","connectionCount":1}}
mongo-1  | {"t":{"$date":"2026-11-30T20:55:51.485+00:00"},"s":"I",  "c":"NETWORK",  "id":22944,   "ctx":"conn7","msg":"Connection ended","attr":{"remote":"127.0.0.1:48140","isLoadBalanced":false,"isProxyUnixSock":false,"isPriority":false,"uuid":{"uuid":{"$uuid":"1e9a11f9-d3a8-46c9-aa65-d4710662fa40"}},"connectionId":7,"local":"127.0.0.1:27017","connectionCount":0}}
~~~

## Git workflow

Continue in the existing Lab 9 repository. The assignment9-final tag marks the end of Assignment 9.

~~~powershell
git rev-list --count assignment9-final..HEAD
git log --oneline assignment9-final..HEAD
git ls-files server/.env client/.env
~~~

The first command must show at least 15 commits, the log must show meaningful progress over time, and the last command should print nothing. The assignment makes both the commit count and visible progress mandatory; verify both before submission.

Commit 1455a81 removes the unused booksStore.js and validate.js files as a dedicated cleanup. The React checks are recorded above. The reasoning explanations must be in your own words.

---

<details>
<summary>Assignment 9 README and historical test evidence</summary>

The material below is retained from Assignment 9. Its numeric IDs, in-memory storage behavior and old test port describe that earlier version.

Assignment 9 - Reading List

## Run the app

Use Node.js 26 LTS. Open two terminals in the project folder.

Server terminal:
```powershell
cd server
npm.cmd ci
npm.cmd start
```

Client terminal:
```powershell
cd client
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

Open [http://localhost:5173](http://localhost:5173). Keep both terminals running; Ctrl+C stops them.

Server variables: `PORT=3000` and `CLIENT_ORIGIN=http://localhost:5173`. The client uses `VITE_API_URL=http://localhost:3000` in `client/.env`; restart Vite after changing it. No Vite proxy is used.

## Files

- `server/server.js`: routes, CORS and errors.
- `server/booksStore.js`: books in memory and statistics.
- `server/validate.js`: book, id and query checks.
- `client/src/api/books.js`: Fetch requests.
- `client/src/components/`: book form, book list, filters and statistics.
- `client/src/App.jsx` and `main.jsx`: state, page components and React startup.
- `client/src/index.css`: basic styling; `client/.env.example`: API URL example.

## Testing

`GET /api/crash` is kept to demonstrate an async error. It logs the error and returns 500 with `{ "error": "Something went wrong" }`.

OPTIONS requests appeared in the server log; the curl headers are below. The browser Network-tab capture and wrong-origin console result still need to be recorded.

## Questions

1. **Parameters:** The id identifies one book, like `/api/books/7`. Genre and sort control the list and go in the query string. Putting id in the query string would make the list route also handle single-book requests.

2. **Body parsing:** With `express.json()` below the routes, `req.body` was undefined and POST returned 400 with `Body must be a JSON object`. The parser must run before the routes so they can read the JSON.

3. **One response:** Without `return`, the client got 404, but the handler tried to send another response and logged `ERR_HTTP_HEADERS_SENT`. Using `return` stops the handler after the first response.

4. **PUT and PATCH:** PATCH is useful for changing only a rating and keeping the other fields. PUT fits the edit form because it replaces the whole book. In the book 7 test below, PUT sent the complete book and PATCH changed its rating from 5 to 4.

5. **CORS:** With `CLIENT_ORIGIN=http://localhost:9999`, the server logged the request and returned 200 with the wrong allowed-origin header. The browser console check is still pending; a CORS error is expected because the client runs on port 5173. curl can read the response because it does not enforce browser CORS rules.

6. **Validation:** Someone can use curl to send a request without using the form. The server must check the data again, such as rejecting a rating for an unread book.

7. **State:** Adding a book changed the total from six to seven, but restarting restored six and the added book returned 404. The books live in program memory, so keeping changes would need saved storage.

## Self-study

- [URLSearchParams](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams): encodes query values safely; used for search and filters.
- [localeCompare](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/localeCompare): compares text alphabetically; used to sort titles and authors on an array copy.
- [Vite variables](https://vite.dev/guide/env-and-mode): the `VITE_` prefix makes a variable available to client code; the API URL is read with `import.meta.env.VITE_API_URL`.
- [Express responses](https://expressjs.com/en/5x/api/response/): `res.status(204).end()` sends no body; the Fetch helper skips JSON parsing for 204.
- [AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController): cleanup aborts old Fetch requests; checking the signal stops their results and cancellation errors from changing the page.

## Challenges

The main challenges were checking read status and rating together in PATCH, and keeping unrated books last in both sort directions. Old search requests also had to be cancelled so they could not replace newer results.

## Curl results

Recorded with Node.js 26.13.1 on 24 November 2026. These Git Bash commands used test port 64618; change it to 3000 when running them normally. The full response headers and bodies are kept below.

```text
# 1. Statistics before a change
$ curl.exe --include --silent --show-error http://localhost:64618/api/stats
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 127
ETag: W/"7f-mL6daAkHNonMCKN4oSWDtLCg+To"
Date: Tue, 24 Nov 2026 10:18:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":6,"read":4,"unread":2,"averageRating":4.5,"byGenre":{"fiction":2,"fantasy":1,"science":1,"history":1,"non-fiction":1}}

# 2. Combined genre, read, and sort query
$ curl.exe --include --silent --show-error "http://localhost:64618/api/books?genre=fiction&read=true&sort=title"
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 246
ETag: W/"f6-9K+4V5rLW+f7E55KHqjTFrymjAk"
Date: Tue, 24 Nov 2026 10:18:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"id":6,"title":"The Dispossessed","author":"Ursula K. Le Guin","year":1974,"genre":"fiction","read":true,"rating":5},{"id":1,"title":"The Left Hand of Darkness","author":"Ursula K. Le Guin","year":1969,"genre":"fiction","read":true,"rating":5}]

# 3. One book
$ curl.exe --include --silent --show-error http://localhost:64618/api/books/1
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 126
ETag: W/"7e-FKb/RrXcFP+az5pnkH4h5uwbel8"
Date: Tue, 24 Nov 2026 10:18:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":1,"title":"The Left Hand of Darkness","author":"Ursula K. Le Guin","year":1969,"genre":"fiction","read":true,"rating":5}

# 4. Create a book (Location header)
$ curl.exe --include --silent --show-error --request POST --header "Content-Type: application/json" --data-raw '{"title":"Dune","author":"Frank Herbert","year":1965,"genre":"science"}' http://localhost:64618/api/books
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Location: /api/books/7
Content-Type: application/json; charset=utf-8
Content-Length: 105
ETag: W/"69-8kXkNrMjj3kKhlLq+1Mlo3M1GZU"
Date: Tue, 24 Nov 2026 10:18:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":7,"title":"Dune","author":"Frank Herbert","year":1965,"genre":"science","read":false,"rating":null}

# 5. Statistics after creation
$ curl.exe --include --silent --show-error http://localhost:64618/api/stats
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 127
ETag: W/"7f-XxMvW7YEDxNAQklYdEa2HaAdPNY"
Date: Tue, 24 Nov 2026 10:18:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":7,"read":4,"unread":3,"averageRating":4.5,"byGenre":{"fiction":2,"fantasy":1,"science":2,"history":1,"non-fiction":1}}

# 6. Invalid year
$ curl.exe --include --silent --show-error --request POST --header "Content-Type: application/json" --data-raw '{"title":"Invalid year","author":"Test author","year":999,"genre":"other"}' http://localhost:64618/api/books
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 57
ETag: W/"39-2hxkQVGUygT77eAZY8u2BQSh9Ts"
Date: Tue, 24 Nov 2026 10:18:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"year must be an integer between 1000 and 2026"}

# 7. Repeated query parameter
$ curl.exe --include --silent --show-error "http://localhost:64618/api/books?genre=fiction&genre=history"
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 54
ETag: W/"36-IZzciCoGJsoVLecxPqow1HazVJM"
Date: Tue, 24 Nov 2026 10:18:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Query parameter genre must not be repeated"}

# 8. Missing resource
$ curl.exe --include --silent --show-error http://localhost:64618/api/books/99999
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Tue, 24 Nov 2026 10:18:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}

# 9. Duplicate title and author
$ curl.exe --include --silent --show-error --request POST --header "Content-Type: application/json" --data-raw '{"title":" dune ","author":"FRANK HERBERT","year":1965,"genre":"science"}' http://localhost:64618/api/books
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 60
ETag: W/"3c-YJy0XpDp5agPe/8cl8QkvyagI8A"
Date: Tue, 24 Nov 2026 10:18:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A book with this title and author already exists"}

# 10. PUT replaces book 7 with a complete body
$ curl.exe --include --silent --show-error --request PUT --header "Content-Type: application/json" --data-raw '{"title":"Dune (replacement)","author":"Frank Herbert","year":1965,"genre":"fiction","read":true,"rating":5}' http://localhost:64618/api/books/7
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 115
ETag: W/"73-5SBtbA0E7JUVYxpV7xxSji30rJc"
Date: Tue, 24 Nov 2026 10:18:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":7,"title":"Dune (replacement)","author":"Frank Herbert","year":1965,"genre":"fiction","read":true,"rating":5}

# 11. PATCH changes only rating on the same book 7
$ curl.exe --include --silent --show-error --request PATCH --header "Content-Type: application/json" --data-raw '{"rating":4}' http://localhost:64618/api/books/7
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 115
ETag: W/"73-TwI6IXMLIGONO6mSUl93lnYMpYc"
Date: Tue, 24 Nov 2026 10:18:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":7,"title":"Dune (replacement)","author":"Frank Herbert","year":1965,"genre":"fiction","read":true,"rating":4}

# 12. Delete book 7 with no response body
$ curl.exe --include --silent --show-error --request DELETE http://localhost:64618/api/books/7
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Date: Tue, 24 Nov 2026 10:18:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

# 13. Delete book 7 again
$ curl.exe --include --silent --show-error --request DELETE http://localhost:64618/api/books/7
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Tue, 24 Nov 2026 10:18:51 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}

# 14. OPTIONS preflight
$ curl.exe --include --silent --show-error --request OPTIONS --header "Origin: http://localhost:5173" --header "Access-Control-Request-Method: PATCH" --header "Access-Control-Request-Headers: content-type" http://localhost:64618/api/books/1
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: content-type
Content-Length: 0
Date: Tue, 24 Nov 2026 10:18:51 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

</details>

