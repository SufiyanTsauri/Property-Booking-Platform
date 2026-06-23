# Property Booking Platform API

A robust, high-performance, and secure RESTful API backend for a Property Booking Platform built with **NestJS**, **TypeScript**, **TypeORM**, and **PostgreSQL**.

The platform is designed to handle property searching with complex filters, infinite scroll (cursor-based pagination), transactional safety under high concurrency, automatic stays discounts, and promotional coupon verification.

---

## 1. System Architecture & Tech Stack

- **Framework**: [NestJS](https://nestjs.com/) (Standard modules, controllers, services, DTOs, entities, and repositories)
- **Database**: [PostgreSQL](https://www.postgresql.org/)
- **ORM**: [TypeORM](https://typeorm.io/)
- **Validation**: `class-validator` & `class-transformer` for strict request parsing
- **Documentation**: Swagger UI (`@nestjs/swagger`) accessible at `/api/docs`
- **Testing**: Jest & Supertest for E2E integration testing

### Key Patterns:
- **OOP Domain Model**: All business rules (e.g. pricing, validation, state changes) reside within the domain service layer.
- **Global Error Handling**: Custom exception filter to serialize validation and domain exceptions (`NotFoundException`, `BadRequestException`, `ConflictException`) to a unified JSON format.
- **Pessimistic Concurrency Control**: Avoids double-booking using PostgreSQL row-level locks (`SELECT ... FOR UPDATE`) inside database transactions.

---

## 2. Database Design & Entity Relationships

The schema is structured into four main tables:
1. `properties`: Listing details, city, category, and review ratings.
2. `rooms`: Inventory, pricing per night, capacity, and current available units.
3. `bookings`: Reservation records, pricing calculations, status state, and customer information.
4. `coupons`: Promotional discount records.

### Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    PROPERTIES ||--o{ ROOMS : has
    ROOMS ||--o{ BOOKINGS : receives
    COUPONS ||--o{ BOOKINGS : "applied to"

    PROPERTIES {
        uuid id PK
        varchar name
        varchar city "indexed"
        text address
        enum type "HOTEL, VILLA, APARTMENT, GUEST_HOUSE (indexed)"
        numeric rating "indexed"
        timestamp created_at
        timestamp updated_at
    }

    ROOMS {
        uuid id PK
        uuid property_id FK
        varchar name
        int capacity
        numeric price_per_night "indexed"
        int total_unit
        int available_unit
        timestamp created_at
        timestamp updated_at
    }

    BOOKINGS {
        uuid id PK
        varchar booking_code UK "indexed"
        varchar customer_name
        varchar customer_email
        uuid room_id FK
        date check_in_date
        date check_out_date
        int total_nights
        numeric subtotal
        numeric discount_amount "automatic stay discount"
        numeric coupon_discount_amount "promotional coupon discount"
        numeric final_price
        enum status "PENDING, PAID, CANCELLED, EXPIRED"
        timestamp created_at
        timestamp updated_at
    }

    COUPONS {
        uuid id PK
        varchar code UK "indexed"
        enum type "FIXED, PERCENTAGE"
        numeric value
        numeric min_transaction
        numeric max_discount
        timestamp created_at
    }
```

---

## 3. Query Performance & Optimization

### A. Indexing Strategy
To ensure quick queries under heavy search traffic, indexes have been added to columns commonly used in `WHERE` and `ORDER BY` filters:
- `properties(city)`: High-density filter in searches.
- `properties(type)`: Enum categorization filter.
- `properties(rating)`: Index on ratings for rating cutoffs.
- `rooms(price_per_night)`: Range checks (`maxPrice`).
- `bookings(booking_code)`: Fast unique lookup.
- `coupons(code)`: Fast lookup during transaction validation.

### B. Joining Strategy & Eliminating N+1 Issues
In standard ORMs, loading a list of properties and then fetching their rooms triggers $N+1$ queries (one query to list properties, and $N$ queries to fetch rooms for each). 
We eliminate this by using **TypeORM Query Builders** with explicit `leftJoinAndSelect` statements. This fetches properties and rooms in optimized SQL joins. 

To paginate accurately, we use a **two-step query pipeline**:
1. Get the list of matching unique property IDs using lightweight indexes.
2. Select all full properties and rooms whose ID is within that batch list (`WHERE property.id IN (:...ids)`).
This results in exactly **two SQL statements** regardless of page size.

### C. Cursor-Based Pagination vs. Offset Pagination
Offset-based pagination (`LIMIT 10 OFFSET 1000`) has two major issues:
1. **Inefficient Database Scans**: The database has to scan and discard all rows up to the offset value ($O(N)$ time complexity). When the offset is high (e.g. page 10,000), queries become extremely slow.
2. **Drifting / Duplicate Records**: If a new property is created while a user is scrolling, items shift down, causing the user to see duplicate items on the next page.

**Cursor-based pagination** solves this ($O(1)$ time complexity):
- Instead of using offsets, it queries items greater than a stable checkpoint (the cursor, which is a base64 encoded string containing the last seen record's UUID).
- Example Query: `WHERE property.id > :lastSeenId ORDER BY property.id LIMIT 11`.
- It performs index scans on the primary key, avoiding table scans and remaining immune to record drifts.

---

## 4. Setup & Running the Application

### Prerequisites
- Node.js (v18 or newer recommended)
- PostgreSQL running locally (defaulting to port `5433` based on local configuration, or port `5432`)

### Step 1: Environment Variables
Create a `.env` file in the root directory:
```env
PORT=3000
DB_HOST=localhost
DB_PORT=5433
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=property_booking
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Seed Database
This script automatically runs any pending schema synchronizations, purges old mock data, and seeds the required promotional coupons (`NEWUSER10` and `STAYCATION50`) along with 5 properties and rooms.
```bash
npm run seed
```

### Step 4: Run the Application
```bash
# Development mode
npm run start:dev

# Production build & run
npm run build
npm run start:prod
```

### Step 5: API Documentation
Once the server is running, open your browser and navigate to:
👉 **[http://localhost:3000/api/docs](http://localhost:3000/api/docs)**

This loads the interactive Swagger UI where you can inspect and execute requests on all endpoints.

---

## 5. Booking Transaction Flow

When `POST /bookings` is requested, the system wraps execution inside a **Database Transaction** using PostgreSQL row-level locks:

1. **Lock room inventory**: The room is selected using a `SELECT ... FOR UPDATE` statement. This holds a lock on the specific row in the database, blocking other concurrent threads from modifying this room's available unit.
2. **Verify dates**: Check-out date is confirmed to be after the check-in date.
3. **Availability check**: If `available_unit <= 0`, transaction rollbacks and a bad request exception is returned.
4. **Price calculation**:
   - Stay length calculation.
   - Automatic 10% discount applied if stay is 3 nights or longer.
   - Optional coupon validation (`NEWUSER10` or `STAYCATION50`).
5. **Deduct Inventory**: available unit decremented by 1.
6. **Save Booking**: Saved in `PENDING` status.

### Payment & Cancellation:
- `PATCH /bookings/:id/pay`: Transitions booking status from `PENDING` to `PAID`.
- `PATCH /bookings/:id/cancel`: Restores room available units (+1) and sets status to `CANCELLED` within a transaction. Blocked for `PAID` bookings.

---

## 6. Running Tests

The E2E test suite validates standard CRUD operations, discount math, coupon minimum transactions, status states, and concurrent booking isolation:
```bash
npm run test:e2e
```
