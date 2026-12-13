
import { PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";
import request from "supertest";
import app from "../src/app";

const prisma = new PrismaClient();

let userId: string;
let anotherUserId: string;
let userToken: string;
let anotherUserToken: string;

const createToken = (id: string) => {
  return jwt.sign(
    { userId: id, role: "USER" },
    process.env.JWT_SECRET as string,
    { expiresIn: "1d" }
  );
};

const createEvent = async (
  options: {
    date?: Date;
    totalSeats?: number;
    price?: number;
  } = {}
) => {
  const totalSeats = options.totalSeats ?? 5;

  const event = await prisma.event.create({
    data: {
      code: `BOOK-${Date.now()}-${Math.random()}`,
      name: "Booking Test Event",
      description: "Event created for booking tests",
      venue: "Pune Convention Centre",
      category: "Technology",
      date:
        options.date ??
        new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      price: options.price ?? 500,
      totalSeats,
      availableSeats: totalSeats,
      seats: {
        create: Array.from(
          { length: totalSeats },
          (_, index) => ({
            seatNumber: `S${index + 1}`,
          })
        ),
      },
    },
  });

  return event;
};

const createBooking = async (
  eventId: string,
  token = userToken,
  tickets = 2
) => {
  return request(app)
    .post(`/api/events/${eventId}/bookings`)
    .set("Authorization", `Bearer ${token}`)
    .send({ tickets });
};

describe("Event Ticket Booking", () => {
  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        name: "Booking Test User",
        email: "booking-user@test.com",
        password: "hashed-test-password",
      },
    });

    const anotherUser = await prisma.user.create({
      data: {
        name: "Another Booking User",
        email: "another-booking-user@test.com",
        password: "hashed-test-password",
      },
    });

    userId = user.id;
    anotherUserId = anotherUser.id;

    userToken = createToken(userId);
    anotherUserToken = createToken(anotherUserId);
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

    await prisma.user.deleteMany({
      where: {
        id: {
          in: [userId, anotherUserId],
        },
      },
    });

    await prisma.$disconnect();
  });

  describe("Creating bookings", () => {
    it("should reject booking without authentication", async () => {
      const event = await createEvent();

      const response = await request(app)
        .post(`/api/events/${event.id}/bookings`)
        .send({ tickets: 2 });

      expect(response.status).toBe(401);
    });

    it("should reject a booking with missing ticket quantity", async () => {
      const event = await createEvent();

      const response = await request(app)
        .post(`/api/events/${event.id}/bookings`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({});

      expect(response.status).toBe(400);
    });

    it.each([0, -1, 1.5, "2", null])(
      "should reject invalid ticket quantity: %s",
      async (tickets) => {
        const event = await createEvent();

        const response = await request(app)
          .post(`/api/events/${event.id}/bookings`)
          .set("Authorization", `Bearer ${userToken}`)
          .send({ tickets });

        expect(response.status).toBe(400);
      }
    );

    it("should return 404 when the event does not exist", async () => {
      const response = await request(app)
        .post("/api/events/nonexistent-event/bookings")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(response.status).toBe(404);
    });

    it("should reject bookings for past events", async () => {
      const event = await createEvent({
        date: new Date(Date.now() - 24 * 60 * 60 * 1000),
      });

      const response = await createBooking(event.id);

      expect(response.status).toBe(400);
    });

    it("should reject booking more tickets than available", async () => {
      const event = await createEvent({ totalSeats: 2 });

      const response = await createBooking(event.id, userToken, 3);

      expect(response.status).toBe(409);
    });

    it("should create a booking successfully", async () => {
      const event = await createEvent();

      const response = await createBooking(event.id, userToken, 2);

      expect(response.status).toBe(201);
      expect(response.body.booking).toBeDefined();
      expect(response.body.booking.tickets).toBe(2);
      expect(response.body.booking.userId).toBe(userId);
      expect(response.body.booking.eventId).toBe(event.id);
      expect(response.body.booking.status).toBe("CONFIRMED");
    });

    it("should save the event price as a booking price snapshot", async () => {
      const event = await createEvent({ price: 750 });

      const response = await createBooking(event.id, userToken, 2);

      expect(response.status).toBe(201);
      expect(response.body.booking.priceSnapshot).toBe(750);
    });

    it("should decrease available seats after booking", async () => {
      const event = await createEvent({ totalSeats: 5 });

      const response = await createBooking(event.id, userToken, 2);

      expect(response.status).toBe(201);

      const updatedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });

      expect(updatedEvent?.availableSeats).toBe(3);
    });

    it("should mark the booked seats as unavailable", async () => {
      const event = await createEvent({ totalSeats: 5 });

      const response = await createBooking(event.id, userToken, 2);

      expect(response.status).toBe(201);

      const bookedSeats = await prisma.seat.count({
        where: {
          eventId: event.id,
          isBooked: true,
        },
      });

      expect(bookedSeats).toBe(2);
    });
  });

  describe("Viewing my bookings", () => {
    it("should reject requests without authentication", async () => {
      const response = await request(app).get("/api/bookings/my");

      expect(response.status).toBe(401);
    });

    it("should return only the logged-in user's bookings", async () => {
      const event1 = await createEvent();
      const event2 = await createEvent();

      await createBooking(event1.id, userToken, 1);
      await createBooking(event2.id, anotherUserToken, 2);

      const response = await request(app)
        .get("/api/bookings/my")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.bookings).toHaveLength(1);
      expect(response.body.bookings[0].userId).toBe(userId);
    });

    it("should return an empty array when the user has no bookings", async () => {
      const response = await request(app)
        .get("/api/bookings/my")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.bookings).toEqual([]);
    });
  });

  describe("Cancelling bookings", () => {
    it("should reject cancellation without authentication", async () => {
      const event = await createEvent();
      const bookingResponse = await createBooking(event.id);

      const response = await request(app)
        .delete(`/api/bookings/${bookingResponse.body.booking.id}`);

      expect(response.status).toBe(401);
    });

    it("should reject cancellation by another user", async () => {
      const event = await createEvent();
      const bookingResponse = await createBooking(event.id);

      const response = await request(app)
        .delete(`/api/bookings/${bookingResponse.body.booking.id}`)
        .set("Authorization", `Bearer ${anotherUserToken}`);

      expect(response.status).toBe(403);
    });

    it("should restore available seats after cancellation", async () => {
      const event = await createEvent({ totalSeats: 5 });
      const bookingResponse = await createBooking(event.id, userToken, 2);

      const bookingId = bookingResponse.body.booking.id;

      const response = await request(app)
        .delete(`/api/bookings/${bookingId}`)
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(200);

      const updatedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });

      expect(updatedEvent?.availableSeats).toBe(5);
    });

    it("should mark the booking as cancelled", async () => {
      const event = await createEvent();
      const bookingResponse = await createBooking(event.id);

      const bookingId = bookingResponse.body.booking.id;

      const response = await request(app)
        .delete(`/api/bookings/${bookingId}`)
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(200);

      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
      });

      expect(booking?.status).toBe("CANCELLED");
      expect(booking?.cancelledAt).not.toBeNull();
    });

    it("should make the seats available again after cancellation", async () => {
      const event = await createEvent({ totalSeats: 5 });
      const bookingResponse = await createBooking(event.id, userToken, 2);

      const bookingId = bookingResponse.body.booking.id;

      await request(app)
        .delete(`/api/bookings/${bookingId}`)
        .set("Authorization", `Bearer ${userToken}`);

      const bookedSeats = await prisma.seat.count({
        where: {
          eventId: event.id,
          isBooked: true,
        },
      });

      expect(bookedSeats).toBe(0);
    });

    it("should reject cancellation of an already cancelled booking", async () => {
      const event = await createEvent();
      const bookingResponse = await createBooking(event.id);

      const bookingId = bookingResponse.body.booking.id;

      await request(app)
        .delete(`/api/bookings/${bookingId}`)
        .set("Authorization", `Bearer ${userToken}`);

      const response = await request(app)
        .delete(`/api/bookings/${bookingId}`)
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(409);
    });

    it("should reject cancellation after the event has started", async () => {
      const event = await createEvent();
      const bookingResponse = await createBooking(event.id);

      const bookingId = bookingResponse.body.booking.id;

      await prisma.event.update({
        where: { id: event.id },
        data: {
          date: new Date(Date.now() - 60 * 1000),
        },
      });

      const response = await request(app)
        .delete(`/api/bookings/${bookingId}`)
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(400);
    });

    it("should return 404 when the booking does not exist", async () => {
      const response = await request(app)
        .delete("/api/bookings/nonexistent-booking")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.status).toBe(404);
    });
  });
});
