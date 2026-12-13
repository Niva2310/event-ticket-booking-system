
import { Response } from "express";
import prisma from "../config/prisma";
import { AuthRequest } from "../middleware/auth.middleware";

class BookingError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "BookingError";
  }
}

// Safely extracts a single Express route parameter.
const getRouteParam = (
  param: string | string[] | undefined
): string | null => {
  if (typeof param === "string" && param.trim()) {
    return param;
  }

  return null;
};

// ======================================
// CREATE BOOKING
// ======================================

export const createBooking = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const eventId = getRouteParam(req.params.eventId);
    const tickets: unknown = req.body?.tickets;

    if (!eventId) {
      res.status(400).json({ message: "Invalid event ID" });
      return;
    }

    if (
      typeof tickets !== "number" ||
      !Number.isInteger(tickets) ||
      tickets < 1
    ) {
      res.status(400).json({
        message: "Ticket quantity must be a positive integer",
      });
      return;
    }

    if (!req.user) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const userId = req.user.userId;

    const booking = await prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({
        where: { id: eventId },
      });

      if (!event) {
        throw new BookingError(404, "Event not found");
      }

      if (event.date <= new Date()) {
        throw new BookingError(
          400,
          "Cannot book tickets for an event that has already started"
        );
      }

      if (event.availableSeats < tickets) {
        throw new BookingError(409, "Not enough tickets available");
      }

      const availableSeats = await tx.seat.findMany({
        where: {
          eventId,
          isBooked: false,
        },
        orderBy: {
          seatNumber: "asc",
        },
        take: tickets,
      });

      if (availableSeats.length < tickets) {
        throw new BookingError(409, "Not enough seats available");
      }

      const updatedEvent = await tx.event.updateMany({
        where: {
          id: eventId,
          availableSeats: {
            gte: tickets,
          },
        },
        data: {
          availableSeats: {
            decrement: tickets,
          },
        },
      });

      if (updatedEvent.count !== 1) {
        throw new BookingError(409, "Not enough tickets available");
      }

      const updatedSeats = await tx.seat.updateMany({
        where: {
          id: {
            in: availableSeats.map((seat) => seat.id),
          },
          isBooked: false,
        },
        data: {
          isBooked: true,
        },
      });

      if (updatedSeats.count !== tickets) {
        throw new BookingError(
          409,
          "Some seats are no longer available"
        );
      }

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          priceSnapshot: event.price,
        },
      });
    });

    res.status(201).json({
      message: "Booking created successfully",
      booking,
    });
  } catch (error) {
    if (error instanceof BookingError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    console.error("Create booking error:", error);

    res.status(500).json({
      message: "Something went wrong while creating the booking",
    });
  }
};

// ======================================
// GET LOGGED-IN USER'S BOOKINGS
// ======================================

export const getMyBookings = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const bookings = await prisma.booking.findMany({
      where: {
        userId: req.user.userId,
      },
      orderBy: {
        bookedAt: "desc",
      },
    });

    res.status(200).json({
      bookings,
    });
  } catch (error) {
    console.error("Get bookings error:", error);

    res.status(500).json({
      message: "Something went wrong while retrieving bookings",
    });
  }
};

// ======================================
// CANCEL BOOKING
// ======================================

export const cancelBooking = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const bookingId = getRouteParam(req.params.bookingId);

    if (!bookingId) {
      res.status(400).json({
        message: "Invalid booking ID",
      });
      return;
    }

    if (!req.user) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const userId = req.user.userId;

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: {
          id: bookingId,
        },
      });

      if (!booking) {
        throw new BookingError(404, "Booking not found");
      }

      if (booking.userId !== userId) {
        throw new BookingError(
          403,
          "You are not allowed to cancel this booking"
        );
      }

      if (booking.status === "CANCELLED") {
        throw new BookingError(
          409,
          "This booking has already been cancelled"
        );
      }

      const event = await tx.event.findUnique({
        where: {
          id: booking.eventId,
        },
      });

      if (!event) {
        throw new BookingError(404, "Event not found");
      }

      if (event.date <= new Date()) {
        throw new BookingError(
          400,
          "Bookings cannot be cancelled after the event has started"
        );
      }

      const bookedSeats = await tx.seat.findMany({
        where: {
          eventId: booking.eventId,
          isBooked: true,
        },
        orderBy: {
          seatNumber: "asc",
        },
        take: booking.tickets,
      });

      if (bookedSeats.length !== booking.tickets) {
        throw new BookingError(
          409,
          "Unable to restore the booked seats"
        );
      }

      const updatedBooking = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: "CONFIRMED",
        },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
        },
      });

      if (updatedBooking.count !== 1) {
        throw new BookingError(
          409,
          "This booking has already been cancelled"
        );
      }

      await tx.event.update({
        where: {
          id: booking.eventId,
        },
        data: {
          availableSeats: {
            increment: booking.tickets,
          },
        },
      });

      const restoredSeats = await tx.seat.updateMany({
        where: {
          id: {
            in: bookedSeats.map((seat) => seat.id),
          },
          isBooked: true,
        },
        data: {
          isBooked: false,
        },
      });

      if (restoredSeats.count !== booking.tickets) {
        throw new BookingError(
          409,
          "Unable to restore the booked seats"
        );
      }

      return tx.booking.findUnique({
        where: {
          id: bookingId,
        },
      });
    });

    res.status(200).json({
      message: "Booking cancelled successfully",
      booking: result,
    });
  } catch (error) {
    if (error instanceof BookingError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    console.error("Cancel booking error:", error);

    res.status(500).json({
      message: "Something went wrong while cancelling the booking",
    });
  }
};
