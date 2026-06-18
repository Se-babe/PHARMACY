# Pharmacy Management System

Complete pharmacy management platform with **8 core modules**, **60+ features**, and **24 inter-module data links** — built for East African pharmacies.

## Stack

| Layer | Technology |
|-------|------------|
| Frontend / Admin | **Next.js 15** (App Router, Tailwind CSS) |
| Backend API | **NestJS** (TypeScript, Swagger) |
| Database | **PostgreSQL 16** + **Prisma ORM** |
| Cache / Queues | **Redis** + **BullMQ** |
| Mobile | **React Native** + **Expo** |
| SMS | **Africa's Talking** |
| Deployment | **Docker** (Railway / Render ready) |

## Modules

1. **Inventory & Stock** — expiry alerts (30/60/90d), FEFO, cold chain, controlled register, auto-reorder
2. **Dispensing & POS** — drug interactions, dosage checks, partial dispensing, counselling, insurance
3. **Patient Records** — allergies, medication history, chronic flags, adherence, SMS reminders
4. **Procurement** — PO workflow, GRN, three-way invoice match, supplier scoring
5. **Finance & Billing** — MTN/Airtel mobile money, NHIF claims, till reconciliation, VAT
6. **Regulatory & Compliance** — NDA registers, drug recalls, immutable audit trail
7. **Analytics & Reports** — fast/slow movers, prescriber patterns, claim rejection rates
8. **Staff & HR** — RBAC (6 roles), licence tracking, CPD, activity logs

## Quick Start

### 1. Start infrastructure

```bash
docker compose up -d
cp .env.example .env
```

### 2. Install dependencies

```bash
npm install
```

### 3. Setup database

```bash
cd apps/api
npx prisma db push
npm run db:seed
```

### 4. Run development servers

```bash
# From project root
npm run dev
```

- **Web dashboard:** http://localhost:3000
- **API:** http://localhost:3001/api/v1
- **Swagger docs:** http://localhost:3001/api/docs

### 5. Mobile app (optional)

```bash
npm run dev:mobile
```

## Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@pharmacy.ug | Admin@123 |
| Pharmacist | pharmacist@pharmacy.ug | Admin@123 |
| Cashier | cashier@pharmacy.ug | Admin@123 |

## Inter-Module Flows

```
Dispense → Inventory (deduct) → Procurement (auto PO if low) → Finance (payable)
Dispense → Patient Records (history) → Compliance (audit + controlled register)
GRN → Inventory (stock in) → Finance (three-way match)
Expiry alert → Compliance → Analytics → Finance (discount strategy)
```

## Deployment (Railway / Render)

1. Provision **PostgreSQL** and **Redis** add-ons
2. Set environment variables from `.env.example`
3. Deploy API: `docker build --target api -t pharmacy-api .`
4. Deploy Web: `docker build --target web -t pharmacy-web .`
5. Run `prisma migrate deploy` on first deploy

## API Endpoints

All endpoints require JWT auth (except `/auth/login`). Key routes:

- `GET /dashboard` — aggregated module stats
- `GET /inventory/*` — products, stock, expiry alerts, wastage
- `POST /dispensing/dispense` — full dispensing workflow
- `POST /dispensing/otc-sale` — POS sales
- `GET /patients/:id/medication-history`
- `POST /procurement/goods-received` — GRN + stock update
- `POST /finance/till-reconciliation`
- `GET /compliance/inspection-pack` — NDA inspection readiness
- `GET /analytics/overview`

## License

Proprietary — Pharmacy Management System v1.0 · June 2026
