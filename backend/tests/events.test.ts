
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import request from "supertest";
import app from "../src/app";

const prisma = new PrismaClient();

let adminToken: string;
let userToken: string;
let eventId: string;

const futureDate = (days = 10) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString();
};

const eventPayload = {
  code: "EVT001",
  name: "Tech Conference",
  description: "Annual technology conference",
  venue: "Pune Convention Centre",
  category: "Technology",
  date: futureDate(),
  price: 500,
  totalSeats: 3,
};

const createTestUser = async (
  email: string,
  role: "USER" | "ADMIN"
) => {
  return prisma.user.create({
    data: {
      name: role === "ADMIN" ? "Admin User" : "Normal User",
      email,
      password: await bcrypt.hash("Password123!", 10),
      role,
    },
  });
};

const generateToken = (
  userId: string,
  role: "USER" | "ADMIN"
) => {
  return jwt.sign(
    { userId, role },
    process.env.JWT_SECRET!,
    { expiresIn: "1d" }
  );
};

beforeAll(async () => {
  const admin = await createTestUser("admin-events@example.com", "ADMIN");
  const user = await createTestUser("user-events@example.com", "USER");

  adminToken = generateToken(admin.id, admin.role);
  userToken = generateToken(user.id, user.role);
});

beforeEach(async () => {
  await prisma.booking.deleteMany();
  await prisma.seat.deleteMany();
  await prisma.event.deleteMany();
});

afterAll(async () => {
  await prisma.booking.deleteMany();
  await prisma.seat.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

describe("Admin Event Creation", () => {
  it("should reject event creation without authentication", async () => {
    const response = await request(app)
      .post("/api/admin/events")
      .send(eventPayload);

    expect(response.status).toBe(401);
  });

  it("should reject event creation by a normal user", async () => {
    const response = await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${userToken}`)
      .send(eventPayload);

    expect(response.status).toBe(403);
  });

  it("should reject event creation when required fields are missing", async () => {
    const response = await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(response.status).toBe(400);
  });

  it("should reject an invalid event date", async () => {
    const response = await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...eventPayload,
        code: "EVT002",
        date: "invalid-date",
      });

    expect(response.status).toBe(400);
  });

  it("should reject an event scheduled in the past", async () => {
    const pastDate = new Date(Date.now() - 86400000).toISOString();

    const response = await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...eventPayload,
        code: "EVT003",
        date: pastDate,
      });

    expect(response.status).toBe(400);
  });

  it("should reject a negative event price", async () => {
    const response = await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...eventPayload,
        code: "EVT004",
        price: -100,
      });

    expect(response.status).toBe(400);
  });

  it("should reject an invalid seat count", async () => {
    const response = await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...eventPayload,
        code: "EVT005",
        totalSeats: 0,
      });

    expect(response.status).toBe(400);
  });

  it("should create an event successfully with initial seats", async () => {
    const response = await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventPayload);

    expect(response.status).toBe(201);
    expect(response.body.event.code).toBe("EVT001");
    expect(response.body.event.totalSeats).toBe(3);
    expect(response.body.event.availableSeats).toBe(3);

    const savedEvent = await prisma.event.findUnique({
      where: { code: "EVT001" },
      include: { seats: true },
    });

    expect(savedEvent).not.toBeNull();
    expect(savedEvent!.seats).toHaveLength(3);
    expect(savedEvent!.seats.every((seat) => !seat.isBooked)).toBe(true);
  });

  it("should reject an event with a duplicate code", async () => {
    await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventPayload);

    const response = await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...eventPayload,
        name: "Another Conference",
      });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("Event code already exists");
  });
});

describe("Admin Event Updates", () => {
  beforeEach(async () => {
    const response = await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventPayload);

    if (response.status === 201) {
      eventId = response.body.event.id;
    }
  });

  it("should allow an admin to update event details", async () => {
    const response = await request(app)
      .put(`/api/admin/events/${eventId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Updated Tech Conference",
        venue: "Mumbai Convention Centre",
        price: 750,
      });

    expect(response.status).toBe(200);
    expect(response.body.event.name).toBe("Updated Tech Conference");
    expect(response.body.event.venue).toBe("Mumbai Convention Centre");
    expect(response.body.event.price).toBe(750);
  });

  it("should reject updates by a normal user", async () => {
    const response = await request(app)
      .put(`/api/admin/events/${eventId}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "Unauthorized Update" });

    expect(response.status).toBe(403);
  });

  it("should reject updates with an invalid price", async () => {
    const response = await request(app)
      .put(`/api/admin/events/${eventId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ price: -10 });

    expect(response.status).toBe(400);
  });

  it("should return 404 when updating a nonexistent event", async () => {
    const response = await request(app)
      .put("/api/admin/events/nonexistent")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Updated Event" });

    expect(response.status).toBe(404);
  });
});

describe("Admin Seat Management", () => {
  beforeEach(async () => {
    const response = await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventPayload);

    if (response.status === 201) {
      eventId = response.body.event.id;
    }
  });

  it("should allow an admin to add seats", async () => {
    const response = await request(app)
      .post(`/api/admin/events/${eventId}/seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        seatNumbers: ["A1", "A2"],
      });

    expect(response.status).toBe(201);
    expect(response.body.event.totalSeats).toBe(5);
    expect(response.body.event.availableSeats).toBe(5);

    const seats = await prisma.seat.findMany({
      where: { eventId },
    });

    expect(seats).toHaveLength(5);
  });

  it("should reject adding seats by a normal user", async () => {
    const response = await request(app)
      .post(`/api/admin/events/${eventId}/seats`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        seatNumbers: ["A1"],
      });

    expect(response.status).toBe(403);
  });

  it("should reject duplicate seat numbers", async () => {
    const response = await request(app)
      .post(`/api/admin/events/${eventId}/seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        seatNumbers: ["1"],
      });

    expect(response.status).toBe(409);
  });

  it("should reject an empty seat list", async () => {
    const response = await request(app)
      .post(`/api/admin/events/${eventId}/seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        seatNumbers: [],
      });

    expect(response.status).toBe(400);
  });
});

describe("Public Event Listing and Search", () => {
  beforeEach(async () => {
    await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventPayload);

    await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...eventPayload,
        code: "EVT006",
        name: "Music Festival",
        venue: "Mumbai Arena",
        category: "Music",
        price: 1000,
      });
  });

  it("should list upcoming events without authentication", async () => {
    const response = await request(app).get("/api/events");

    expect(response.status).toBe(200);
    expect(response.body.events.length).toBeGreaterThanOrEqual(2);
  });

  it("should search events by name", async () => {
    const response = await request(app)
      .get("/api/events")
      .query({ name: "Tech" });

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].name).toBe("Tech Conference");
  });

  it("should filter events by venue and category", async () => {
    const response = await request(app)
      .get("/api/events")
      .query({
        venue: "Mumbai",
        category: "Music",
      });

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].category).toBe("Music");
  });

  it("should filter events by price range", async () => {
    const response = await request(app)
      .get("/api/events")
      .query({
        minPrice: 700,
        maxPrice: 1200,
      });

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].price).toBe(1000);
  });

  it("should reject an invalid price range", async () => {
    const response = await request(app)
      .get("/api/events")
      .query({
        minPrice: 1000,
        maxPrice: 500,
      });

    expect(response.status).toBe(400);
  });

  it("should return event details by ID", async () => {
    const event = await prisma.event.findUnique({
      where: { code: "EVT001" },
    });

    const response = await request(app)
      .get(`/api/events/${event!.id}`);

    expect(response.status).toBe(200);
    expect(response.body.event.code).toBe("EVT001");
  });

  it("should return 404 for a nonexistent event", async () => {
    const response = await request(app)
      .get("/api/events/nonexistent");

    expect(response.status).toBe(404);
  });
});

describe("Admin Event Deletion", () => {
  beforeEach(async () => {
    const response = await request(app)
      .post("/api/admin/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(eventPayload);

    if (response.status === 201) {
      eventId = response.body.event.id;
    }
  });

  it("should allow an admin to delete an event without bookings", async () => {
    const response = await request(app)
      .delete(`/api/admin/events/${eventId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(200);

    const deletedEvent = await prisma.event.findUnique({
      where: { id: eventId },
    });

    expect(deletedEvent).toBeNull();
  });

  it("should reject deletion by a normal user", async () => {
    const response = await request(app)
      .delete(`/api/admin/events/${eventId}`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(403);
  });

  it("should reject deletion of an event with bookings", async () => {
    const user = await prisma.user.findUnique({
      where: { email: "user-events@example.com" },
    });

    await prisma.booking.create({
      data: {
        userId: user!.id,
        eventId,
        tickets: 1,
        priceSnapshot: 500,
      },
    });

    const response = await request(app)
      .delete(`/api/admin/events/${eventId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "Cannot delete an event that has bookings"
    );
  });
});
