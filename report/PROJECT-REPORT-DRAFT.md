# CAMPUS LOST AND FOUND PORTAL
## Project Report Draft

> Transfer this content into the current official Sai University project-report template. The official template was not supplied with the project brief, so its exact cover page, typography, declarations, and page order must be applied by the student.

### Title Page

**Project title:** Campus Lost and Found Portal (Foundry)  
**Submitted by:** [Student name]  
**Register number:** [Register number]  
**Programme / Department:** [Programme and department]  
**Course:** [Course name and code]  
**Submitted to:** Sai University  
**Academic year:** 2026–2027  
**Submission date:** [Date]

### Abstract

Campus members can have difficulty reuniting lost belongings with their owners when reports are scattered across informal channels. Foundry is a responsive full-stack portal for publishing lost and found item listings, searching recent reports, and submitting claims. The frontend uses semantic HTML, CSS, and browser JavaScript. An Express REST API validates requests, manages session-based authentication and authorization, and performs CRUD operations using MongoDB. A user dashboard summarizes personal listings and claims; administrator tools support claim decisions, item status updates, and basic activity statistics. Date sorting is included as the additional feature. The project includes seeded demonstration records and a Postman collection. Deployment, screenshots, and executed API evidence should be added after hosting and testing the student's instance.

### 1. Introduction and Problem Statement

Students may lose personal items on campus, while people who find them may not know how to locate their owners. This project provides a central, searchable, persistent service where users can report lost or found belongings, filter reports by category, location, and listing type, and submit recovery claims.

### 2. Objectives

1. Build a responsive, accessible interface for campus lost and found reports.
2. Provide account registration, login, logout, and protected personal actions.
3. Store and retrieve listings and claims from a persistent database.
4. Support search, category/location/type filters, and date/name sorting.
5. Provide user and administrator workflows for tracking listings and claims.
6. Demonstrate API behavior using Postman.

### 3. Scope

The system supports student accounts, public listing discovery, listing owners, and administrators. Listings store name, category, description, location, event date, listing type, optional image URL, status, and owner. Claims store the claimant, message, related item, and decision status. The current implementation accepts image URLs rather than uploading image files. Email notifications and identity verification are outside the current implementation scope.

### 4. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript ES6+, Fetch API |
| Backend | Node.js, Express.js, REST endpoints |
| Database | MongoDB with Mongoose |
| Authentication | Express session, MongoDB session store, bcrypt password hashing |
| Security | Helmet, HTTP-only same-site session cookie, input validation, ownership and role checks |
| API evidence | Postman collection in `postman/` |
| Version control | Git and GitHub (student to add repository URL) |
| Hosting | Instructor-approved cloud host (student to add actual URL) |

### 5. System Design

#### 5.1 Architecture

The browser renders the static frontend and calls the Express JSON API with Fetch. Express validates incoming fields, checks the session and authorization when required, then reads or writes MongoDB through Mongoose. Express serves the frontend and API from the same origin. MongoDB stores users, items, claims, and sessions.

#### 5.2 Main Data Entities

- **User:** name, unique email, bcrypt password hash, role (`user` or `admin`), timestamps.
- **Item:** name, category, description, location, date, type (`lost` or `found`), optional image URL, status, owner reference, timestamps.
- **Claim:** item reference, claimant reference, message, status (`pending`, `approved`, `rejected`), timestamps. A compound index prevents the same user submitting duplicate claims for one item.

#### 5.3 Main API Routes

| Method and route | Description | Access |
|---|---|---|
| `POST /api/auth/register` | Validate and create account | Public |
| `POST /api/auth/login` | Verify password and create session | Public |
| `POST /api/auth/logout` | Destroy session | Session |
| `GET /api/items` | Search/filter/sort/page item listings | Public |
| `GET /api/items/:id` | Retrieve a listing | Public |
| `POST /api/items` | Create listing | Signed-in user |
| `PATCH /api/items/:id` | Update listing | Owner or admin |
| `DELETE /api/items/:id` | Delete listing and its claims | Owner or admin |
| `POST /api/items/:id/claims` | Submit claim | Signed-in user |
| `GET /api/dashboard` | Retrieve personal listings and claims | Signed-in user |
| `GET /api/admin/stats` | Retrieve counts | Admin |
| `GET /api/admin/claims` | Review claims | Admin |
| `PATCH /api/admin/claims/:id` | Approve or reject claim | Admin |
| `PATCH /api/admin/items/:id/status` | Update item status | Admin |

### 6. Implementation

The home page presents recent reports and search controls. The browser requests listing data dynamically and constructs cards after successful API responses. Forms submit JSON through Fetch and display concise error feedback. The API validates required fields, supported categories and locations, date values, and allowed status values. Passwords are hashed with bcrypt. Sessions use an HTTP-only, same-site cookie with a MongoDB-backed store. Listing mutations check ownership or administrator role. The admin interface displays aggregate counts, claim decisions, and listing status controls.

The additional feature is **date sorting**, with newest-first and oldest-first options; the interface also offers name A–Z sorting. Campus location filtering is included.

### 7. Database and Sample Data

MongoDB is configured through `MONGODB_URI`. Mongoose schemas enforce required fields, enums, length limits, and references. Run `npm run seed` to create a demo student and twelve sample listings if the collection is empty. The demo account is `student@campus.edu` with password `Student123!`; rotate or disable this account for a public deployment. An administrator account is created from `ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables when the server starts.

### 8. Security and Validation

- Passwords are stored as bcrypt hashes, never in plaintext.
- Session identifiers are held in HTTP-only, same-site cookies; production should enable secure cookies over HTTPS.
- Protected routes require a session, and administrator endpoints require the admin role.
- Owners can modify only their listings unless acting as an administrator.
- Server-side validation protects listing and claim fields; database schemas validate persisted data.
- Helmet sets security-related HTTP headers.
- Deployment must use a strong, private `SESSION_SECRET` and non-demo credentials.

### 9. Testing Plan and Results

Import `postman/Campus-Lost-and-Found.postman_collection.json` into Postman. The collection includes listing retrieval, search/filter, account registration, invalid input, listing creation/retrieval/update, claim submission, unauthorized listing creation, protected dashboard access, login, and logout. Run the requests against the deployed instance and attach screenshots or a Postman run export here. Enter actual outcomes below; do not claim a request passed until it has been executed.

| Case | Expected result | Actual result |
|---|---|---|
| List items | HTTP 200 and item array | [Record after run] |
| Search/filter | HTTP 200 and filtered item array | [Record after run] |
| Register user | HTTP 201 and safe user response | [Record after run] |
| Invalid item payload | HTTP 400 | [Record after run] |
| Create item while signed in | HTTP 201 | [Record after run] |
| Retrieve item | HTTP 200 | [Record after run] |
| Update owned item | HTTP 200 | [Record after run] |
| Submit claim | HTTP 201 | [Record after run] |
| Create item without login | HTTP 401 | [Record after run] |
| Access dashboard without login | HTTP 401 | [Record after run] |

### 10. Screenshots

Insert original screenshots from the student's running instance: home page at desktop width, responsive/mobile layout, search/filter results, registration/login, report form, personal dashboard, administrator claim review, and Postman test results. Captions: [Figure number and description].

### 11. Deployment

The app is configured for a Node.js cloud service and a persistent MongoDB database. Set `MONGODB_URI`, `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SESSION_COOKIE_SECURE=true`, and the host-provided `PORT`. Build/start command: `npm start`. Seed the production database only after confirming the target database. Verify `/api/health` and key workflows after deployment.

**Deployed application URL:** [Add after deployment]  
**GitHub repository URL:** [Add after publishing repository]

### 12. Results and Limitations

The source implements the required full-stack workflows and supports persistent records, authentication, authorization, search, claims, dashboards, and administrative actions. The supplied source package has not itself been deployed or exercised against a configured MongoDB service. Photo support currently uses a URL field rather than file upload. There is no email or real-time notification service.

### 13. Conclusion and Future Work

Foundry centralizes campus reports and recovery claims in a database-backed application. It demonstrates responsive frontend development, REST API design, CRUD operations, session authentication, role-based access, and Postman test preparation. Future work could add verified university email, image storage, notifications, audit history, and automated integration tests.

### References

1. Node.js documentation, https://nodejs.org/docs/
2. Express documentation, https://expressjs.com/
3. MongoDB documentation, https://www.mongodb.com/docs/
4. Mongoose documentation, https://mongoosejs.com/docs/
5. Postman documentation, https://learning.postman.com/docs/

### AI Assistance Disclosure

**Draft disclosure:** Generative AI assistance was used to help create and organize portions of the application source and report draft. I reviewed, adapted, and am responsible for understanding and explaining the submitted work. [Edit this statement to match the University's policy and accurately describe your own use.]
