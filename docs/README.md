# KhetBhav — Technical Documentation

KhetBhav is an agricultural financial management platform for Indian farmers. This
`docs/` directory is the technical reference for the **KhetBhav web application**
(`khetbhav-web/frontend-web`, React + Vite) and the **KhetBhav backend API**
(`khetbhav-backend`, Node.js + Express + PostgreSQL/Supabase), and the reference
for building the Flutter mobile application.

> **Accuracy policy.** Every statement in these documents describes code that
> currently exists. Functionality that is demonstration-only, not configured, or
> not yet implemented is explicitly labelled as such. No planned capability is
> described as implemented, and no API/database artefact is claimed to exist
> unless it is present in the repository.

## Document index

| Document | Purpose | Primary audience |
| --- | --- | --- |
| [WEB_APPLICATION_OVERVIEW.md](./WEB_APPLICATION_OVERVIEW.md) | Product overview, technology stack, modules, routing, state management, directory structure, implementation status | Everyone |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | System/frontend/backend architecture diagrams, service layer, auth flow, Firebase/Supabase responsibilities | Architects, backend developers |
| [FUNCTIONALITY_DOCUMENTATION.md](./FUNCTIONALITY_DOCUMENTATION.md) | Screen-by-screen and feature-by-feature description of implemented functionality | Product, frontend, backend, mobile |
| [BUSINESS_LOGIC.md](./BUSINESS_LOGIC.md) | Business rules, financial formulas, calculation sequences, edge cases | Backend developers, analysts |
| [DATABASE_REQUIREMENTS.md](./DATABASE_REQUIREMENTS.md) | Entities, fields, relationships, validation, ER diagrams | Backend developers, DBAs |
| [API_REQUIREMENTS.md](./API_REQUIREMENTS.md) | Implemented REST contract for the Express backend, per module | Backend developers |
| [DATA_FLOW.md](./DATA_FLOW.md) | Sequence diagrams for key user operations; HTTP vs. test-provider boundaries | Frontend, backend, mobile |
| [VALIDATION_AND_ERROR_HANDLING.md](./VALIDATION_AND_ERROR_HANDLING.md) | Form validation rules, error messages, loading/empty/error states | Frontend, backend, QA |
| [AUTHENTICATION_AND_AUTHORIZATION.md](./AUTHENTICATION_AND_AUTHORIZATION.md) | Auth modes (Firebase + local dev tokens), token plumbing, protected routes, outstanding work | Backend developers, security |
| [FIREBASE_SUPABASE_INTEGRATION.md](./FIREBASE_SUPABASE_INTEGRATION.md) | Integration boundaries, environment variables, pending work | Backend developers, DevOps |
| [TESTING_DOCUMENTATION.md](./TESTING_DOCUMENTATION.md) | Test framework, test files, covered functionality, execution results, gaps | QA, frontend developers |
| [FUTURE_BACKEND_IMPLEMENTATION.md](./FUTURE_BACKEND_IMPLEMENTATION.md) | What remains to make the implemented backend production-ready | Backend developers |

## Implementation status at a glance

| Area | Status |
| --- | --- |
| React web application (all 7 sidebar modules) | Implemented |
| Financial calculation utilities (frontend + backend) | Implemented and unit tested |
| Express backend API (`khetbhav-backend`) | Implemented |
| PostgreSQL schema + migrations (11 tables, RLS) | Implemented (applies to a live Supabase/PostgreSQL database) |
| HTTP data provider (React → Express API) | Implemented (default) |
| Local dev authentication (HMAC dev tokens) | Implemented for local development/testing only |
| Firebase authentication (Admin SDK token verification) | Implemented but not configured (no credentials) |
| Supabase/PostgreSQL (host) | Configured via `DATABASE_URL`; not provisioned in this environment |
| Mandi price ingestion from a real external source | Not implemented (demonstration + manual entry only) |
| Notification delivery (FCM push) for price alerts | Not implemented (records created; push returns `delivered:false`) |
| Role-based access control | Not implemented (per-user ownership only) |

## Repository layout

```text
KhetBhav/
├── README.md                 # "# KhetBhav" only
├── docs/                     # this documentation set
├── khetbhav-web/
│   └── frontend-web/         # React + Vite web application
├── khetbhav-app/
│   └── frontend-mobile/      # Flutter mobile application (not covered)
└── khetbhav-backend/         # Node.js + Express API (implemented)
```

## How to read these documents

1. Start with [WEB_APPLICATION_OVERVIEW.md](./WEB_APPLICATION_OVERVIEW.md) for context.
2. Read [FUNCTIONALITY_DOCUMENTATION.md](./FUNCTIONALITY_DOCUMENTATION.md) for what the app does.
3. Read [BUSINESS_LOGIC.md](./BUSINESS_LOGIC.md) for the exact formulas implemented in the backend and frontend.
4. Use [DATABASE_REQUIREMENTS.md](./DATABASE_REQUIREMENTS.md) and [API_REQUIREMENTS.md](./API_REQUIREMENTS.md) as the data and API contract.
5. Use [FUTURE_BACKEND_IMPLEMENTATION.md](./FUTURE_BACKEND_IMPLEMENTATION.md) for the remaining production-readiness work.

## Maintenance

These documents describe the state of the repository at the time of writing. When a
corresponding screen, utility, service, endpoint or formula changes, update the matching
section so the diagrams and tables stay consistent with the code.
