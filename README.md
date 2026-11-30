# Assignment 10 - Reading List

This continues Assignment 9 in the same Git repository. Books and authors are now stored in MongoDB through Mongoose. The Assignment 9 README is preserved in the collapsed historical section at the end.

## Current status

The backend has author and book routes, schema validation, case-insensitive book uniqueness, author references, filtering, sorting, pagination, database statistics, and a repeatable seed script. The backend evidence and experiments below were recorded against the current server and models using isolated test data.

The following assignment work is still unfinished:

- Update the React client for populated authors and string IDs.
- Split its API module into books and authors modules sharing a request helper.
- Add author selection, creation, deletion, and author filtering.
- Show and edit tags, add page controls, and display validation details.
- Verify loading, error and empty states, disabled submissions, stale-request cancellation, statistics refresh, and moving back after deleting the last book on a page.
- Delete the unused §server/booksStore.js§ and §server/validate.js§ files in a dedicated commit.
- Review the reasoning notes below and express the answers in your own words before submission.

This README records the backend work; it does not claim that the updated React client is complete.

## Run the project

Use Node.js 26, Docker Desktop with Compose, and the dependency versions recorded in the package lockfiles. On Windows PowerShell, use §npm.cmd§ if execution policy prevents §npm.ps1§ from running.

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

The existing Vite client opens at [http://localhost:5173](http://localhost:5173); its Assignment 10 changes remain pending as listed above. Keep the server terminal running while testing the API in another terminal. Stop a running process with Ctrl+C.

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

The API URL has no trailing §/api§ because the API module supplies the route paths. Restart Vite after changing its environment file.

Commit the §.env.example§ files. Real §.env§ files are excluded by the repository's §.gitignore§ rules. Atlas users change their private MONGODB_URI value, document that choice at the top of the README, and retain the Compose file.

The root Compose file uses §mongo:8§, publishes §127.0.0.1:27017:27017§, and mounts the named §mongo-data§ volume at §/data/db§. MongoDB connects before the HTTP server listens, with a 5-second server selection timeout. Both model indexes are initialized before requests are accepted.

## Files

- §compose.yaml§: MongoDB service and named volume.
- §server/server.js§: Express routes, query checks, database statistics, startup and error handling.
- §server/models/Author.js§: author schema, unique name, timestamps.
- §server/models/Book.js§: book schema, author reference, embedded tags, validation and compound unique index.
- §server/models/toJSON.js§: shared transform exposing string id and removing _id and __v.
- §server/dbErrors.js§: database error translation.
- §server/seed.js§: repeatable seed script.
- §server/.env.example§ and §client/.env.example§: configuration examples.
- §client/src/§: existing React client; required Assignment 10 changes are pending.
- §README.md§: setup, backend evidence, reasoning notes and research.

The unused booksStore.js and validate.js files remain on disk and are pending removal. The current server no longer imports them.

## Data and API

Each book references an Author ObjectId in MongoDB. API book responses populate that reference and expose the author as §{ "id": "...", "name": "..." }§. Tags are embedded strings, trimmed and converted to lowercase, with at most five tags of 1 to 20 characters each.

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
- Unknown API route: 404 with §{ "error": "Not found" }§.
- Unexpected errors: logged on the server; 500 with §{ "error": "Something went wrong" }§.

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

@@CURL@@

## mongosh evidence

These commands ran inside the MongoDB container against the isolated verification database:

@@MONGOSH@@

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

@@OBSERVATIONS@@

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

@@DOCKERLOGS@@

## Git workflow and remaining checks

Continue in the existing Lab 9 repository. The assignment9-final tag marks the end of Assignment 9.

~~~powershell
git rev-list --count assignment9-final..HEAD
git log --oneline assignment9-final..HEAD
git ls-files server/.env client/.env
~~~

The first command must show at least 15 commits, the log must show meaningful progress over time, and the last command should print nothing. The assignment makes both the commit count and visible progress mandatory; verify both before submission.

Remove the unused booksStore.js and validate.js files in a dedicated commit, finish the client changes listed at the top, and record the final browser checks. The reasoning explanations must be in your own words.

---

<details>
<summary>Assignment 9 README and historical test evidence</summary>

The material below is retained from Assignment 9. Its numeric IDs, in-memory storage behavior and old test port describe that earlier version.

@@HISTORY@@

</details>
