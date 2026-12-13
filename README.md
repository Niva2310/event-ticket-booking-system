# Event Ticket Booking System

A full-stack web app for events: people can browse what is on, book tickets and cancel a booking, and an admin can create and manage events. The front end is React with TypeScript, the API is Node.js with Express and TypeScript, and data is stored in SQLite through Prisma. Both halves have their own test suite.

## Features

**For users**

- Register and log in with email and password. Passwords are hashed with bcrypt and the API returns a JWT that lasts one day.
- Browse events without logging in.
- Search events by name and filter by venue, category, date range and price range.
- Open an event to see its venue, date, price, description and how many seats are left.
- Book one or more tickets. Seats are taken from the lowest free seat numbers, the price at the time of booking is stored on the booking, and the seat count is reduced.
- See your own bookings.
- Cancel a booking. The seats go back on sale and the booking is marked cancelled.

**For admins**

- Create an event with a starting list of seat numbers.
- Edit an event's details, add seats to an event, and delete an event that has no bookings.
- Admin routes are role-checked, so a normal user gets a 403.

Booking and cancellation each run in a database transaction, so the seat rows and the available-seat count stay in step. A booking cannot be cancelled after its event has started, and one user cannot cancel another user's booking.

## Tech stack

| Area | What is used |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, lucide-react icons, axios |
| Styling | Plain CSS (`src/App.css`, `src/index.css`) |
| Backend | Node.js, Express 5, TypeScript |
| Database | SQLite, accessed with Prisma |
| Auth | JWT (`jsonwebtoken`), bcrypt |
| Backend tests | Jest, Supertest |
| Frontend tests | Vitest, React Testing Library |

## Project structure

```text
event-ticket-booking-system/
├── backend/
│   ├── prisma/
│   │   ├── migrations/20261213142111_init/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/prisma.ts
│   │   ├── controllers/booking.controller.ts
│   │   ├── controllers/event.controller.ts
│   │   ├── middleware/auth.middleware.ts
│   │   ├── routes/booking.routes.ts
│   │   ├── routes/event.routes.ts
│   │   ├── validators/event.validator.ts
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   │   ├── auth.test.ts
│   │   ├── booking.test.ts
│   │   └── events.test.ts
│   └── jest.config.js
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── test/setup.ts
│   │   ├── App.tsx
│   │   ├── App.css
│   │   ├── App.test.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   └── vite.config.ts
└── README.md
```

## Getting started

You need Node.js 18 or newer and npm.

### 1. Clone the repo

```bash
git clone https://github.com/Niva2310/event-ticket-booking-system.git
cd event-ticket-booking-system
```

### 2. Backend

```bash
cd backend
npm install
```

Create a `backend/.env` file with the database location and a JWT secret:

```bash
DATABASE_URL="file:./dev.db"
JWT_SECRET="pick-a-long-random-string"
```

`PORT` is optional and defaults to 5000. Then create the SQLite database from the migrations, generate the Prisma client and start the API:

```bash
npx prisma migrate deploy
npx prisma generate
npm run dev
```

The API runs at `http://localhost:5000`.

### 3. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

The app runs at `http://localhost:5173`. The Vite dev server proxies `/api` to `http://localhost:5000`, so the two run side by side without any extra config.

### Making an admin account

Registration only creates normal users, and there is no admin sign-up. To try the admin screens, register a user and then change that user's `role` to `ADMIN` in the database, for example with `npx prisma studio` from the `backend` folder.

## API

| Method | Endpoint | What it does | Access |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Create an account, returns a JWT | Public |
| POST | `/api/auth/login` | Log in, returns a JWT | Public |
| GET | `/api/auth/protected` | Check that a token works | Any logged-in user |
| GET | `/api/admin/protected` | Check admin access | Admin |
| GET | `/api/events` | List events | Public |
| GET | `/api/events/:id` | One event with its seats left | Public |
| POST | `/api/events/:eventId/bookings` | Book tickets for an event | Logged in |
| GET | `/api/bookings/my` | The caller's bookings | Logged in |
| DELETE | `/api/bookings/:bookingId` | Cancel a booking | Booking owner |
| POST | `/api/admin/events` | Create an event | Admin |
| PUT | `/api/admin/events/:id` | Update an event | Admin |
| POST | `/api/admin/events/:id/seats` | Add seats to an event | Admin |
| DELETE | `/api/admin/events/:id` | Delete an event | Admin |

`GET /api/events` accepts these query parameters: `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice` and `maxPrice`. Logged-in and admin routes expect the token as `Authorization: Bearer <token>`.

## Data model

Prisma models in `backend/prisma/schema.prisma`:

- `User` - name, unique email, hashed password, role (`USER` or `ADMIN`).
- `Event` - unique code, name, description, venue, category, date, price, total seats and available seats.
- `Seat` - seat number, booked flag, tied to an event, unique per event.
- `Booking` - user, event, number of tickets, the price at booking time, status (`CONFIRMED` or `CANCELLED`) and timestamps.

## Tests

Backend, with Jest and Supertest against the Express app:

```bash
cd backend
npm test
```

That covers registration and login, JWT and admin middleware, event creation and updates, seat management, event search and filters, and booking and cancellation. The tests are in `backend/tests/auth.test.ts`, `backend/tests/booking.test.ts` and `backend/tests/events.test.ts`.

Frontend, with Vitest and React Testing Library:

```bash
cd frontend
npm test
```

`frontend/src/App.test.tsx` covers the event list, search, registration, login, booking, cancelling, the bookings page and the admin page.

Both halves build with `npm run build`.

## Not built yet

- No payment step: a booking is confirmed without any money changing hands.
- No email or notification on booking.
- No deployed demo or CI config; the app runs locally.
- The repo description mentions PostgreSQL. The Prisma datasource currently points at SQLite, so a move to PostgreSQL is still to do.

## Author

Niva Jain

- GitHub: [Niva2310](https://github.com/Niva2310)
- LinkedIn: [niva-jain-42b95427a](https://www.linkedin.com/in/niva-jain-42b95427a/)
