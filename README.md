# FF Platform — Deterministic Feature Flag & Remote Config Service

A production-minded feature flag evaluation service focused on correctness, determinism, and safety.

This project models real-world release practices:

- Environment-scoped flags (`dev`, `staging`, `prod`)
- Attribute-based targeting
- Deterministic percentage rollouts
- API key authentication (hashed at rest)
- Explainable evaluation (`reason` + `ruleId`)

---

# Why This Exists

Modern teams ship safely using feature flags to:

- Gradually roll out features
- Reduce deployment risk
- Enable fast rollback
- Target specific user cohorts

This project focuses on the **evaluation engine**, the most critical and correctness-sensitive part of a flag system.

The goal: stable, predictable, inspectable behavior.

---

# Core Design Principles

### 1. Determinism

Rollouts use SHA-256 hashing:

```
bucket = sha256(userId + flagKey + seed) % 100
```

This guarantees:

- Stable results per user
- No random flipping between requests
- Safe percentage-based deployments

### 2. Explicit Evaluation Order

For each flag:

1. If disabled → return default
2. Evaluate targeting rules (priority order)
3. Evaluate rollout rule (percentage-based)
4. Fallback to default

The API returns:

- `value`
- `reason`
- `ruleId` (if matched)

This improves debuggability and operational safety.

### 3. Secure by Default

- API keys are SHA-256 hashed before storage
- Plaintext keys are shown only once
- Project scoping enforced per request
- Optional environment scoping supported

---

# Tech Stack

- **Runtime:** Node.js 20
- **API:** Fastify (v5)
- **ORM:** Prisma (v6)
- **Database:** PostgreSQL
- **Monorepo:** pnpm workspaces
- **Shared Package:** `@ff/shared` (hashing + types)

---

# System Architecture

```
                    ┌─────────────────────────────┐
                    │         Client / SDK        │
                    │ (sends user + flag keys)    │
                    └──────────────┬──────────────┘
                                   │
                                   ▼
                    ┌─────────────────────────────┐
                    │        Fastify API          │
                    │  /v1/evaluate               │
                    │                             │
                    │  - API Key Auth             │
                    │  - Request Validation       │
                    └──────────────┬──────────────┘
                                   │
                                   ▼
                    ┌─────────────────────────────┐
                    │    Evaluation Engine        │
                    │                             │
                    │ 1. Disabled check           │
                    │ 2. Targeting rules          │
                    │ 3. Rollout bucketing        │
                    │ 4. Default fallback         │
                    └──────────────┬──────────────┘
                                   │
                                   ▼
                    ┌─────────────────────────────┐
                    │        PostgreSQL           │
                    │                             │
                    │  Projects                   │
                    │  Environments               │
                    │  Flags                      │
                    │  Rules                      │
                    │  API Keys (hashed)          │
                    └─────────────────────────────┘
```

---

# Quick Start

### 1. Start Postgres

```bash
docker compose up -d
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Configure environment

```bash
cp apps/api/.env.example apps/api/.env
```

### 4. Migrate and seed

```bash
pnpm -C apps/api prisma migrate dev
pnpm -C apps/api seed
```

The seed script prints:

- `projectId`
- `apiKey`

### 5. Start API

```bash
pnpm -C apps/api dev
```

API runs at:

```
http://localhost:3001
```

---

# Evaluate a Flag

```bash
curl -X POST http://localhost:3001/v1/evaluate \
  -H "Content-Type: application/json" \
  -H "Authorization: ApiKey <API_KEY>" \
  -d '{
    "projectId": "<PROJECT_ID>",
    "environment": "prod",
    "user": { "id": "u123", "country": "CA" },
    "keys": ["new_checkout"]
  }'
```

Example response:

```json
{
  "results": {
    "new_checkout": {
      "value": true,
      "reason": "targeting",
      "ruleId": "..."
    }
  }
}
```

---

# What This Demonstrates

- Deterministic rollout logic
- Rule prioritization and evaluation correctness
- Secure API key handling
- Clean relational modeling with Prisma
- Modular monorepo structure

---

# Next Iterations

- Redis caching layer for hot-path evaluation
- Audit logging for rule changes
- Admin dashboard (React)
- CI with Postgres service container
