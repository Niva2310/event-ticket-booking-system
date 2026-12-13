



# Event Ticket Booking System



A full-stack web application that allows users to discover events, book tickets, manage reservations, and cancel bookings. Administrators can create and manage events through a dedicated dashboard.



## Features



### User Features

\- User registration and login.

\- Browse available events.

\- Search and filter events.

\- View event details and ticket availability.

\- Book multiple tickets.

\- View personal booking history.

\- Cancel existing bookings.

\- Automatic seat availability updates after booking and cancellation.



### Admin Features

\- Role-based access control.

\- Create new events.

\- Update event information.

\- Add additional seats.

\- Delete events.

\- Manage event inventory.



## Technology Stack



| Layer | Technologies |

|---|---|

| Frontend | React, TypeScript, Vite |

| Styling | CSS |

| Backend | Node.js, Express.js |

| Language | TypeScript |

| Database | SQLite |

| ORM | Prisma |

| Authentication | JWT, bcrypt |

| Frontend Testing | Vitest, React Testing Library |

| Backend Testing | Jest, Supertest |

| Version Control | Git |



## Project Structure



```text

event-ticket-booking-system/

â”œâ”€â”€ backend/

â”‚   â”œâ”€â”€ prisma/

â”‚   â”œâ”€â”€ src/

â”‚   â”‚   â”œâ”€â”€ config/

â”‚   â”‚   â”œâ”€â”€ controllers/

â”‚   â”‚   â”œâ”€â”€ middleware/

â”‚   â”‚   â”œâ”€â”€ routes/

â”‚   â”‚   â”œâ”€â”€ app.ts

â”‚   â”‚   â””â”€â”€ server.ts

â”‚   â””â”€â”€ tests/

â”œâ”€â”€ frontend/

â”‚   â”œâ”€â”€ public/

â”‚   â””â”€â”€ src/

â”‚       â”œâ”€â”€ assets/

â”‚       â”œâ”€â”€ test/

â”‚       â”œâ”€â”€ App.tsx

â”‚       â”œâ”€â”€ App.css

â”‚       â””â”€â”€ App.test.tsx

â””â”€â”€ README.md

```



## Getting Started



### Prerequisites

\- Node.js

\- npm

\- Git



### 1. Clone the Repository



```bash

git clone YOUR\_GITHUB\_REPOSITORY\_URL

cd event-ticket-booking-system

```



### 2. Backend Setup



```bash

cd backend

npm install

```



Configure the required environment variables in the backend `.env` file.



Generate the Prisma client:



```bash

npx prisma generate

```



Apply database migrations:



```bash

npx prisma migrate deploy

```



Start the backend:



```bash

npm run dev

```



Backend URL: `http://localhost:5000`



### 3. Frontend Setup



Open another terminal:



```bash

cd frontend

npm install

npm run dev

```



Frontend URL: `http://localhost:5173`



## API Endpoints



### Authentication



| Method | Endpoint | Description |

|---|---|---|

| POST | `/api/auth/register` | Register a user |

| POST | `/api/auth/login` | User login |



### Events



| Method | Endpoint | Description |

|---|---|---|

| GET | `/api/events` | Retrieve events |

| GET | `/api/events/:id` | Retrieve event details |

| POST | `/api/admin/events` | Create an event |

| PUT | `/api/admin/events/:id` | Update an event |

| POST | `/api/admin/events/:id/seats` | Add seats |

| DELETE | `/api/admin/events/:id` | Delete an event |



### Bookings



| Method | Endpoint | Description |

|---|---|---|

| POST | `/api/events/:eventId/bookings` | Book tickets |

| GET | `/api/bookings/my` | View personal bookings |

| DELETE | `/api/bookings/:bookingId` | Cancel a booking |



Protected routes require JWT authentication. Administrative routes additionally require admin authorization.



## Testing



### Backend Tests



```bash

cd backend

npm test

npm run build

```



### Frontend Tests



```bash

cd frontend

npm test

npm run build

```



The frontend test suite contains 9 passing tests covering authentication, event discovery, ticket booking, cancellation, and admin functionality.



## Database



The application uses SQLite with Prisma ORM for database management.



The database stores user accounts, event information, and ticket bookings.



## Screenshots



Application screenshots will be added here.



## Future Enhancements



\- Payment gateway integration.

\- Email booking confirmations.

\- Event image uploads.

\- Event pagination.

\- Cloud deployment.



## Author



\*\*Niva Jain\*\*



\- GitHub: https://github.com/Niva2310

\- LinkedIn: https://www.linkedin.com/in/niva-jain-42b95427a/




