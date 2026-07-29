# ImpactPath Africa — Build Specification

> Context file for Claude Code. This is the buildable spec derived from the project's SRS (v1.0). It contains the tech stack, data model, API surface, feature requirements, non-functional constraints, and a suggested build order. Rename to `CLAUDE.md` if you want Claude Code to auto-load it as project context.

---

## 1. What we're building

ImpactPath Africa is a web-based career and internship matching platform for African Leadership University (ALU) students. Unlike keyword-based job boards, it matches students to opportunities on **mission alignment** — a student's impact goals, target sectors, and skills — scored by a weighted matching engine.

Three user roles:
- **Student** — builds a mission profile, browses ranked matched opportunities, applies, tracks application status.
- **Employer** — posts opportunities, views ranked matched students, reviews applications, updates their status.
- **Administrator** (ALU career services) — verifies employers, moderates content, views analytics, exports reports.

The MVP scope is: authentication, student profiles, employer opportunity management, the matching engine, application management, notifications, and an admin dashboard. Out of scope for MVP (future): AI resume analysis, video interviews, alumni mentorship.

---

## 2. Tech stack

| Layer | Technology |
|---|---|
| Frontend | React.js (single-page app), responsive |
| Backend | Node.js + Express (REST API) |
| Database | PostgreSQL |
| Auth | Session or JWT with 24-hour expiry (see §7) |
| Email | SMTP (ALU email system) for verification + notifications |
| Hosting | Cloud (AWS or Render) |

Architecture is three-tier: a React client tier calling a Node/Express application tier over HTTPS/JSON, backed by PostgreSQL. A REST API Gateway in the app tier handles auth and role-based access control (RBAC) and fronts the service modules (Profile, Opportunity, Application, Matching, Notification, Analytics). The Notification service reaches the ALU email system over SMTP.

---

## 3. Data model

Derived from the class diagram. All IDs are UUIDs unless noted. Suggested Postgres design: one `users` table with a `role` discriminator, plus profile-extension tables for students and employers.

```mermaid
erDiagram
    users ||--o| student_profiles : "is-a"
    users ||--o| employer_profiles : "is-a"
    users ||--o{ notifications : receives
    student_profiles ||--o{ applications : submits
    opportunities ||--o{ applications : "receives"
    employer_profiles ||--o{ opportunities : posts
    student_profiles ||--o{ matches : "matched"
    opportunities ||--o{ matches : "matched"
    student_profiles ||--o{ student_skills : has
    skills ||--o{ student_skills : "used-in"
    student_profiles ||--o{ student_sectors : "targets 1..3"
    impact_sectors ||--o{ student_sectors : "used-in"
    opportunities ||--o{ opportunity_sectors : "tagged 1..*"
    impact_sectors ||--o{ opportunity_sectors : "used-in"
    opportunities ||--o{ opportunity_skills : requires
    skills ||--o{ opportunity_skills : "used-in"

    users {
        uuid user_id PK
        text email UK
        text password_hash
        enum role
        boolean is_verified
        timestamptz created_at
    }
    student_profiles {
        uuid student_id PK "FK users"
        text full_name
        text mission_statement
        int profile_completeness
    }
    employer_profiles {
        uuid employer_id PK "FK users"
        text company_name
        text sector
        text description
        boolean is_approved
    }
    opportunities {
        uuid opportunity_id PK
        uuid employer_id FK
        text title
        enum type
        enum location
        date deadline
        enum status
    }
    applications {
        uuid application_id PK
        uuid student_id FK
        uuid opportunity_id FK
        enum status
        text cover_note
        timestamptz submitted_at
    }
    matches {
        uuid match_id PK
        uuid student_id FK
        uuid opportunity_id FK
        int match_score
        timestamptz computed_at
    }
    impact_sectors {
        serial sector_id PK
        text name
    }
    skills {
        serial skill_id PK
        text name
    }
    student_skills {
        uuid student_id FK
        int skill_id FK
        enum proficiency
    }
    student_sectors {
        uuid student_id FK
        int sector_id FK
    }
    opportunity_sectors {
        uuid opportunity_id FK
        int sector_id FK
    }
    opportunity_skills {
        uuid opportunity_id FK
        int skill_id FK
    }
    notifications {
        uuid notification_id PK
        uuid user_id FK
        enum type
        boolean is_read
        timestamptz timestamp
    }
```

### users
| Field | Type | Notes |
|---|---|---|
| user_id | UUID PK | |
| email | TEXT UNIQUE NOT NULL | students must be `@alueducation.com` |
| password_hash | TEXT NOT NULL | bcrypt, ≥10 salt rounds |
| role | ENUM(`STUDENT`,`EMPLOYER`,`ADMIN`) | |
| is_verified | BOOLEAN DEFAULT false | |
| created_at | TIMESTAMPTZ DEFAULT now() | |

### student_profiles
| Field | Type | Notes |
|---|---|---|
| student_id | UUID PK, FK → users.user_id | |
| full_name | TEXT | |
| mission_statement | TEXT | 50–300 words (FR2.1) |
| profile_completeness | INT | computed 0–100 |

### employer_profiles
| Field | Type | Notes |
|---|---|---|
| employer_id | UUID PK, FK → users.user_id | |
| company_name | TEXT | |
| sector | TEXT | |
| description | TEXT | |
| is_approved | BOOLEAN DEFAULT false | admin verification (FR7.1) |

### opportunities
| Field | Type | Notes |
|---|---|---|
| opportunity_id | UUID PK | |
| employer_id | UUID FK → employer_profiles | |
| title | TEXT | |
| description | TEXT | |
| type | ENUM(`INTERNSHIP`,`FULL_TIME`,`PART_TIME`) | |
| location | ENUM(`ONSITE`,`REMOTE`,`HYBRID`) | |
| compensation | TEXT | |
| deadline | DATE | |
| status | ENUM(`ACTIVE`,`CLOSED`,`UNDER_REVIEW`) | UNDER_REVIEW for first-time employers (FR3.3) |

### applications
| Field | Type | Notes |
|---|---|---|
| application_id | UUID PK | |
| student_id | UUID FK → student_profiles | |
| opportunity_id | UUID FK → opportunities | |
| status | ENUM(`SUBMITTED`,`UNDER_REVIEW`,`SHORTLISTED`,`INTERVIEW`,`ACCEPTED`,`REJECTED`) | |
| cover_note | TEXT | up to 500 words (FR5.1) |
| submitted_at | TIMESTAMPTZ DEFAULT now() | |
| | UNIQUE(student_id, opportunity_id) | prevents duplicate applications (see sequence diagram) |

### matches
| Field | Type | Notes |
|---|---|---|
| match_id | UUID PK | |
| student_id | UUID FK → student_profiles | |
| opportunity_id | UUID FK → opportunities | |
| match_score | INT | 0–100 |
| computed_at | TIMESTAMPTZ | |

### impact_sectors (controlled vocabulary)
| Field | Type | Notes |
|---|---|---|
| sector_id | SERIAL PK | |
| name | TEXT | e.g. Healthcare, FinTech, AgriTech, Education, Clean Energy, Governance |

### skills (controlled vocabulary)
| Field | Type | Notes |
|---|---|---|
| skill_id | SERIAL PK | |
| name | TEXT | |

### student_skills (association with proficiency)
| Field | Type | Notes |
|---|---|---|
| student_id | UUID FK | |
| skill_id | INT FK | |
| proficiency | ENUM(`BEGINNER`,`INTERMEDIATE`,`ADVANCED`) | |
| | PK(student_id, skill_id) | |

### student_sectors (student ↔ sector, **1 to 3**)
`PK(student_id, sector_id)` — enforce a max of 3 rows per student in application logic (FR2.2).

### opportunity_sectors (opportunity ↔ sector, 1..*)
`PK(opportunity_id, sector_id)`

### opportunity_skills (opportunity ↔ skill, 0..*)
`PK(opportunity_id, skill_id)`

### notifications
| Field | Type | Notes |
|---|---|---|
| notification_id | UUID PK | |
| user_id | UUID FK → users | |
| type | ENUM(`NEW_MATCH`,`APP_STATUS`,`NEW_APPLICATION`) | |
| message | TEXT | |
| timestamp | TIMESTAMPTZ DEFAULT now() | |
| is_read | BOOLEAN DEFAULT false | |

Optional but recommended for NFR17 (auditability): an `audit_log` table capturing auth events, application submissions, and admin actions with timestamp + user_id.

---

## 4. Matching engine

The core service. Given a student, compute a `match_score` (0–100) against each active opportunity as a weighted sum (FR4.1):

| Factor | Weight | MVP computation |
|---|---|---|
| Mission keyword overlap | 40% | overlap between keywords/tags in the student's mission statement & sectors and the opportunity's mission alignment tags |
| Impact sector match | 25% | proportion of the opportunity's sectors that intersect the student's 1–3 sectors |
| Skills match | 25% | proportion of the opportunity's required skills the student has (optionally weighted by proficiency) |
| Location preference | 10% | match between student's location preference and the opportunity's location type |

Rules:
- Return each student's ranked feed sorted by score, highest first (FR4.2). Same for the employer-facing ranked student list per opportunity (FR4.3).
- Support filtering by sector, location, opportunity type, and minimum match score (FR4.4).
- Fire a **New Match** notification to a student when a newly posted opportunity scores **≥ 70** for them (FR6.1).

> Note: the SRS doesn't specify how "mission keyword overlap" is computed. For the MVP, implement it as normalized keyword/tag set overlap (e.g. Jaccard-style). Leave the scorer behind a single interface so it can later be swapped for embeddings/semantic similarity without touching callers.

---

## 5. API surface

Suggested REST endpoints, grouped by service. All under `/api`. All protected routes enforce RBAC at the gateway.

**Auth**
- `POST /auth/register/student` — email (must be @alueducation.com), password → sends verification email
- `POST /auth/register/employer` — company name, email, sector, description
- `GET  /auth/verify?token=` — verify email; account stays inactive until verified (FR1.3)
- `POST /auth/login` — email + password → session/JWT (24h expiry, FR1.4)
- `POST /auth/password/forgot` — sends time-limited reset link (valid 1h, FR1.5)
- `POST /auth/password/reset` — token + new password

**Student profile**
- `GET  /students/me`
- `PUT  /students/me` — mission statement, 1–3 sectors, skills + proficiency, portfolio/GitHub/LinkedIn links
- completeness percentage returned on the profile object (FR2.5)

**Opportunities (employer)**
- `POST   /opportunities` — create (FR3.1)
- `PUT    /opportunities/:id` — edit before deadline (FR3.2)
- `PATCH  /opportunities/:id/deactivate` — deactivate (FR3.2)
- `GET    /opportunities/:id`

**Matching**
- `GET /matches` — current student's ranked feed; query params: `sector`, `location`, `type`, `minScore` (FR4.2, FR4.4)
- `GET /opportunities/:id/matches` — ranked student list for an employer's posting (FR4.3)

**Applications**
- `POST  /applications` — apply with optional cover note; reject duplicates (FR5.1)
- `GET   /applications/me` — student's applications + statuses (FR5.2)
- `GET   /opportunities/:id/applications` — employer review list (FR5.3)
- `PATCH /applications/:id/status` — employer updates status + internal notes (FR5.3)

**Notifications**
- `GET   /notifications`
- `PATCH /notifications/:id/read`

**Admin**
- `GET   /admin/employers/pending` — pending registrations (FR7.1)
- `PATCH /admin/employers/:id` — approve/reject
- `GET   /admin/flagged` — flagged content (FR7.2)
- `DELETE /admin/listings/:id` — remove inappropriate listing/profile
- `GET   /admin/analytics` — totals: students, employers, active opportunities, applications, match rate, placement rate (FR7.3)
- `GET   /admin/reports?from=&to=` — CSV export for a date range (FR7.4)

The central flow to get right first (from the sequence diagram): student opens feed → `GET /matches` → engine queries Postgres → ranked list. Then apply → `POST /applications` → on valid+non-duplicate, insert with status `SUBMITTED`, notify the employer, return `201`; on duplicate/invalid, return `409`/`400`.

---

## 6. Functional requirements checklist

Use as acceptance criteria.

- **FR1 Auth** — registration + secure login for all roles.
  - FR1.1 Student registers with ALU email; password ≥8 chars, 1 uppercase, 1 number.
  - FR1.2 Employer registers with company name, email, sector, description.
  - FR1.3 Verification email; account inactive until verified.
  - FR1.4 Login via email+password; session expires after 24h inactivity.
  - FR1.5 Password reset via 1-hour email link.
- **FR2 Student profile**
  - FR2.1 Mission statement, 50–300 words.
  - FR2.2 Select up to 3 impact sectors.
  - FR2.3 Skills from taxonomy + proficiency level.
  - FR2.4 Portfolio / GitHub / LinkedIn links.
  - FR2.5 Profile completeness indicator.
- **FR3 Opportunity management**
  - FR3.1 Create opportunity (title, description, type, skills, mission tags, location, compensation, deadline).
  - FR3.2 Edit/deactivate before deadline.
  - FR3.3 Status Active / Closed / Under Review (first-time employers).
- **FR4 Matching** — FR4.1 weighted score; FR4.2 student ranked feed; FR4.3 employer ranked student feed; FR4.4 filters.
- **FR5 Applications** — FR5.1 submit with cover note; FR5.2 status tracking; FR5.3 employer review + notes.
- **FR6 Notifications** — FR6.1 new match ≥70; FR6.2 application status change; FR6.3 new application to employer. Email + in-app.
- **FR7 Admin** — FR7.1 employer verification; FR7.2 content moderation; FR7.3 analytics dashboard; FR7.4 CSV report export.

---

## 7. Non-functional requirements

Constraints that shape implementation.

- **Security**: bcrypt ≥10 salt rounds, never store/transmit plaintext passwords (NFR5); HTTPS/TLS 1.2+ everywhere (NFR6); RBAC so each role only accesses its features (NFR7).
- **Auth specifics**: 24h session expiry (FR1.4); reset link valid 1h (FR1.5); password policy 8+/1 upper/1 number (FR1.1). Pick one mechanism — JWT with 24h expiry or `express-session` — and apply RBAC middleware at the gateway.
- **Performance**: pages load < 3s on 4G/broadband (NFR1); match feed returns within 5s for up to 500 active opportunities (NFR2).
- **Scalability**: ≥500 concurrent users (NFR3); schema handles 10,000 students + 2,000 opportunities without changes (NFR4).
- **Usability**: responsive 360px–1920px (NFR8); registration + profile setup completable in under 10 minutes unaided (NFR9); plain-language English error messages (NFR10).
- **Availability**: 99% uptime target (NFR11).
- **Accessibility**: WCAG 2.1 AA — keyboard navigation, screen-reader support (NFR12).
- **Cross-browser**: latest Chrome, Firefox, Safari, Edge (NFR13).
- **Data privacy**: comply with Rwanda's Data Protection and Privacy Law (2021); allow personal-data deletion requests within 30 days (NFR14).
- **Maintainability**: modular architecture with documented APIs (NFR15).
- **Backup**: automated daily DB backups, 30-day retention, geographically separate (NFR16).
- **Auditability**: log auth events, application submissions, admin actions with timestamps + user IDs (NFR17).

---

## 8. Suggested build order

Mirrors the project's Scrum sprints. Build vertical slices so each stage is demoable.

0. **Setup** — repo scaffold (client + server), PostgreSQL schema/migrations, seed the `impact_sectors` and `skills` taxonomies, env config, HTTPS in dev.
1. **Auth + profiles** — registration (student/employer), email verification, login, password reset, RBAC middleware; student profile CRUD with sectors/skills/links + completeness; employer profile.
2. **Matching engine** — scorer behind an interface, `matches` computation + persistence, `GET /matches`, ranked feeds, filters, ≥70 new-match notification hook.
3. **Opportunity management + dashboards** — employer create/edit/deactivate + status; student browse/apply UI; employer review UI.
4. **Notifications + analytics** — in-app + SMTP email notifications (new match, status change, new application); admin analytics dashboard + CSV export; audit logging.
5. **Testing, UAT, deploy** — tests, accessibility pass (WCAG 2.1 AA), fix defects, deploy MVP to cloud, wire daily backups.

Suggested first milestone to hand Claude Code: **Stage 0 + Stage 1**, ending with a working auth flow and a student able to create a complete mission profile.

---

## 9. Open decisions to confirm before/while coding

- **Auth mechanism**: JWT vs server sessions (both satisfy the 24h requirement — pick one and note it).
- **Mission-overlap scoring**: keyword/tag set overlap for MVP vs semantic embeddings later (interface it either way).
- **Email/SMTP provider**: exact ALU SMTP credentials/host, or a dev stand-in (e.g. Mailtrap) until available.
- **Hosting target**: AWS vs Render — affects deploy scripts and backup wiring.
- **Location preference on the student profile**: the matching engine weights location (10%), so add a location-preference field to the student profile if you want that factor to be non-trivial.

---

## Appendix A — UML diagrams (from SRS Appendix B)

The four diagrams from the SRS, reproduced as Mermaid so they render in the repo and are readable by tooling. These are the same models that Sections 2–5 are built from.

### A.1 Use Case Diagram (behavioral)

Actors, their use cases, and the include/extend relationships. Student, Employer, and Administrator all inherit Register / Log In / Recover Password from a generalized Registered User (shown as `inherits`).

```mermaid
flowchart LR
    Student([Student])
    Employer([Employer])
    Admin([Administrator])
    Email([Email / Notification Service])

    subgraph System[ImpactPath Africa]
        UC_reg[Register Account]
        UC_login[Log In]
        UC_recover[Recover Password]
        UC_verify[Verify Email]
        UC_profile[Manage Mission Profile]
        UC_browse[Browse Matched Opportunities]
        UC_filter[Filter Matches]
        UC_apply[Apply to Opportunity]
        UC_track[Track Application Status]
        UC_post[Post Opportunity]
        UC_editopp[Edit / Deactivate Opportunity]
        UC_viewstu[View Matched Students]
        UC_review[Review Applications]
        UC_updstatus[Update Application Status]
        UC_moderate[Moderate Content]
        UC_verifyemp[Verify Employer Account]
        UC_analytics[View Analytics]
        UC_report[Generate Report]
        UC_score[Compute Mission Alignment Score]
        UC_notify[Send Notification]
    end

    Student --- UC_profile & UC_browse & UC_filter & UC_apply & UC_track
    Employer --- UC_post & UC_editopp & UC_viewstu & UC_review & UC_updstatus
    Admin --- UC_moderate & UC_verifyemp & UC_analytics & UC_report
    Student -.->|inherits| UC_login
    Employer -.->|inherits| UC_login
    Admin -.->|inherits| UC_login

    UC_reg -.->|include| UC_verify
    UC_browse -.->|include| UC_score
    UC_viewstu -.->|include| UC_score
    UC_post -.->|extend| UC_score
    UC_apply -.->|include| UC_notify
    UC_updstatus -.->|include| UC_notify
    UC_report -.->|include| UC_analytics
    UC_notify --> Email
```

### A.2 Class Diagram (structural)

The OO domain model. `User` is abstract; Student/Employer/Administrator specialize it. `MatchingEngine` is a stateless service. `StudentSkill` is the association class carrying proficiency on the Student–Skill link.

```mermaid
classDiagram
    class User {
        <<abstract>>
        -UUID userId
        -String email
        -String passwordHash
        -Role role
        -Boolean isVerified
        -DateTime createdAt
        +register() void
        +login() Session
        +verifyEmail(token) Boolean
        +resetPassword(token, pwd) void
    }
    class Student {
        -UUID studentId
        -String fullName
        -String missionStatement
        -int profileCompleteness
        +createProfile() void
        +updateProfile() void
        +viewMatches() List~Match~
        +applyToOpportunity(opp, note) Application
    }
    class Employer {
        -UUID employerId
        -String companyName
        -String sector
        -String description
        -Boolean isApproved
        +postOpportunity() Opportunity
        +reviewApplications() List~Application~
        +updateApplicationStatus(app, st) void
    }
    class Administrator {
        -UUID adminId
        +approveEmployer(emp) void
        +moderateContent(item) void
        +viewAnalytics() Report
        +generateReport(range) File
    }
    class Opportunity {
        -UUID opportunityId
        -String title
        -OppType type
        -LocationType location
        -Date deadline
        -OppStatus status
        +create() void
        +edit() void
        +deactivate() void
    }
    class Application {
        -UUID applicationId
        -AppStatus status
        -String coverNote
        -DateTime submittedAt
        +submit() void
        +updateStatus(st) void
    }
    class Match {
        -UUID matchId
        -int matchScore
        -DateTime computedAt
    }
    class MatchingEngine {
        <<service>>
        +computeScore(student, opp) int
        +rankMatches(student) List~Match~
    }
    class Notification {
        -UUID notificationId
        -NotifType type
        -String message
        -Boolean isRead
        +send() void
    }
    class ImpactSector {
        -int sectorId
        -String name
    }
    class Skill {
        -int skillId
        -String name
    }
    class StudentSkill {
        -Level proficiency
    }
    class AppStatus {
        <<enumeration>>
        SUBMITTED
        UNDER_REVIEW
        SHORTLISTED
        INTERVIEW
        ACCEPTED
        REJECTED
    }

    User <|-- Student
    User <|-- Employer
    User <|-- Administrator
    Student "1" --> "0..*" Application : submits
    Application "0..*" --> "1" Opportunity : for
    Employer "1" --> "0..*" Opportunity : posts
    Administrator "1" --> "0..*" Employer : approves
    MatchingEngine ..> Match : creates
    Student "1" --> "0..*" Match
    Opportunity "1" --> "0..*" Match
    User "1" --> "0..*" Notification : receives
    Student "1" --> "1..3" ImpactSector : targets
    Opportunity "1" --> "1..*" ImpactSector : "tagged with"
    Opportunity "1" --> "0..*" Skill : requires
    Student .. StudentSkill
    Skill .. StudentSkill
    Application ..> AppStatus
```

### A.3 Sequence Diagram (behavioral)

The central scenario: browse ranked matches, then apply. The `alt` fragment handles the valid vs. duplicate/invalid paths.

```mermaid
sequenceDiagram
    actor Student
    participant SP as Student Portal (React)
    participant API as API Server (Node/Express)
    participant ME as Matching Engine
    participant DB as PostgreSQL
    participant NS as Notification Service
    actor Employer

    Note over Student,Employer: Browse mission-aligned matches
    Student->>SP: open match feed
    SP->>API: GET /api/matches
    API->>ME: getRankedMatches(studentId)
    ME->>DB: query opportunities + profile
    DB-->>ME: opportunity & profile data
    ME-->>API: ranked matches (scores 0-100)
    API-->>SP: 200 OK [matches]
    SP-->>Student: display ranked opportunities

    Note over Student,Employer: Apply to a selected opportunity
    Student->>SP: apply (select opp + cover note)
    SP->>API: POST /api/applications
    alt valid & not a duplicate
        API->>DB: INSERT application (status = SUBMITTED)
        DB-->>API: application saved
        API->>NS: trigger "New Application"
        NS->>Employer: email + in-app notification
        NS-->>API: queued
        API-->>SP: 201 Created
        SP-->>Student: confirmation (status: Submitted)
    else duplicate or invalid input
        API-->>SP: 409 / 400 error
        SP-->>Student: show error message
    end
```

### A.4 Component Diagram (structural)

Deployment tiers and interfaces. React SPA consumes the REST API; the gateway (Auth/RBAC) fronts the services; all services use PostgreSQL; the Notification service reaches the ALU email system over SMTP.

```mermaid
flowchart TB
    User([User - Web Browser])

    subgraph Client[Client Tier - React.js SPA]
        SP[Student Portal]
        EP[Employer Portal]
        AD[Admin Dashboard]
    end

    subgraph App[Application Tier - Node.js + Express]
        GW[REST API Gateway - Auth / RBAC]
        PS[Profile Service]
        OS[Opportunity Service]
        ME[Matching Engine]
        AS[Application Service]
        AR[Analytics & Reporting Service]
        NS[Notification Service]
    end

    DB[(PostgreSQL)]
    EMAIL[ALU Email System - SMTP]

    User -->|uses| Client
    Client -->|REST API HTTPS/JSON| GW
    GW --> PS & OS & ME & AS & AR & NS
    PS & OS & ME & AS & AR & NS -->|SQL| DB
    NS -->|SMTP| EMAIL
```
