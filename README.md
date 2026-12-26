# QuickOps – Operations Management System

QuickOps is a request management application that helps a team organise incoming operational requests and distribute them among available agents.

Each request has a required skill, priority and estimated effort. The assignment process checks agent skills and remaining capacity before deciding who can handle each request. Requests that cannot be assigned stay in the queue with a reason.

## Features

- Dashboard showing request statistics and team workload.
- View and manage operational requests.
- Create, edit and delete requests.
- Filter requests by priority and assignment status.
- View agent skills and available capacity.
- Automatically assign requests based on priority, skills and capacity.
- Display reasons when a request cannot be assigned.
- Store requests and assignments in a local SQLite database.

## Tech Stack

- **Frontend:** Next.js, React, TypeScript, Tailwind CSS
- **Backend:** Next.js API Routes
- **Database:** SQLite
- **Database Library:** better-sqlite3
- **Testing:** Vitest
- **Icons:** Lucide React

## Getting Started

### Prerequisites

- Node.js
- npm

### Installation

Clone the repository:

```bash
git clone <https://github.com/Rishi9508/QuickOps>
cd QuickOps
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

The SQLite database is created locally in the `data` directory. On its first run, the application loads the initial agents and requests from the seed data.

## Project Structure

```text
QuickOps/
├── data/
│   ├── seed.json
│   └── quickops.db
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── agents/
│   │   │   ├── assignments/
│   │   │   ├── health/
│   │   │   └── requests/
│   │   └── page.tsx
│   └── lib/
│       ├── assignment.ts
│       ├── assignment.test.ts
│       └── db.ts
├── package.json
└── README.md
```

## Database Design

The application uses three main tables.

**Agents**

Stores each agent's ID, name, supported skills and total capacity.

**Requests**

Stores the request ID, title, priority, creation date, required skill, effort points and unassigned reason.

**Assignments**

Stores the relationship between a request and its assigned agent, along with the assignment timestamp.

A request can have one assignment. Existing assignments are preserved when the assignment process runs again.

## Assignment Logic

The assignment process follows a fixed set of rules:

1. Only requests without an existing assignment are considered.
2. Requests are sorted by priority, with priority 1 processed first.
3. Requests with the same priority are ordered by creation date and then request ID.
4. An agent must have the required skill and enough remaining capacity.
5. When multiple agents qualify, the agent with the greatest remaining capacity after taking the request is selected.
6. If capacity is tied, the agent with the lower ID is selected.
7. If no agent has the required skill, the request receives `no_matching_skill`.
8. If the skill exists but no agent has sufficient capacity, the request receives `no_capacity`.

Capacity is calculated using existing assignments as well as assignments made during the current run.

The process does not modify existing assignments, so running it again without adding new requests does not create duplicate assignments.

## API Endpoints

| Method | Endpoint               | Purpose                                  |
| ------ | ---------------------- | ---------------------------------------- |
| GET    | `/api/health`          | Check application and database status    |
| GET    | `/api/agents`          | Retrieve agents and their capacity       |
| GET    | `/api/requests`        | Retrieve requests and assignment details |
| POST   | `/api/requests`        | Create a new request                     |
| PATCH  | `/api/requests`        | Update an existing request               |
| DELETE | `/api/requests`        | Delete a request                         |
| POST   | `/api/assignments/run` | Run the assignment process               |

### Request Validation

New requests must contain:

- Title: 3–120 characters
- Priority: 1, 2 or 3
- Skill: `api`, `ui`, `data` or `security`
- Effort points: 1–5

The server generates the request ID and creation timestamp.

## Running Tests

Run the automated tests:

```bash
npm test
```

Run ESLint:

```bash
npm run lint
```

Create a production build:

```bash
npm run build
```

The assignment tests cover skill matching, request priority, insufficient capacity, tie-breaking, existing capacity usage and repeated assignment runs.

## Design Notes

SQLite was chosen because the application is small and does not need a separate database server. It keeps the setup simple while providing persistent storage.

The assignment logic is kept separate from the API route so it can be tested independently using an in-memory database.

The assignment process uses the database's existing assignments to calculate available capacity. This prevents the application from allocating more work than an agent can handle.

One improvement I would consider with more time is adding a more detailed assignment history, so coordinators can review when requests were assigned and how the team's workload changed over time.

## Current Scope

The application currently uses the three agents supplied with the initial seed data. Agent creation and editing are not part of the current implementation.

## Screenshots
DASHBOARD 1
<img width="1902" height="1047" alt="DashBoard1 png" src="https://github.com/user-attachments/assets/34f1f6b8-c585-4bfa-9767-69497b8dab50" />
DASHBOARD 2 
<img width="1901" height="1047" alt="Dashboard2  png" src="https://github.com/user-attachments/assets/875df013-8996-47c1-99c8-8bbfc45fc004" />
REQUEST WINDOW
<img width="1902" height="1051" alt="Request png" src="https://github.com/user-attachments/assets/09cccb2d-c6d7-4182-ab41-51b3352a9e97" />
TEAM
<img width="1917" height="1047" alt="Team png" src="https://github.com/user-attachments/assets/2dcd36e4-ecb9-46b6-b2cf-fd3c31322050" />


## Time Spent

[4 hours  30 minutes .]

