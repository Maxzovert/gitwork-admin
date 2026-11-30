# Gitwork Admin

Standalone platform ops console for Gitwork. Runs separately from the main product app (default port **3001**).

## What you can manage

| Area | Capabilities |
|------|----------------|
| **Overview** | User/project counts, indexing queue, 7-day credit spend |
| **Users** | Create DEMO/REAL, plans, credits, block/temp/perm ban, delete, full ledger |
| **Projects** | Members, webhook/index state, soft-delete / restore |
| **Indexing** | Job queue by status, failures, progress |
| **Credits** | Ledger, spend-by-reason, recent transactions |

## Setup

```bash
cd admin
cp .env.example .env
# Point DATABASE_URL / DIRECT_URL at the same Postgres as gitwork/
# Set ADMIN_SESSION_SECRET, ADMIN_PASSWORD, ADMIN_EMAILS
npm install
npm run db:generate
npm run dev
```

Open [http://localhost:3001](http://localhost:3001).

`ADMIN_EMAILS` is a comma-separated allowlist. On first successful login, that user is promoted to `platformRole=ADMIN` (or created if missing).

Schema is copied to [`prisma/schema.prisma`](./prisma/schema.prisma) (keep in sync with [`../gitwork/prisma/schema.prisma`](../gitwork/prisma/schema.prisma)).

Push new columns from the main app:

```bash
cd ../gitwork
npm run db:push
# then re-copy schema into admin/prisma and run: npm run db:generate
```
