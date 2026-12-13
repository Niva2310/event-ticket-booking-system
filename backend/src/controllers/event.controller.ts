
import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import prisma from "../config/prisma";

import {
  validateCreateEvent,
  validateUpdateEvent,
  validateSeatNumbers,
} from "../validators/event.validator";

type CreateEventData = {
  code: string;
  name: string;
  description?: string | null;
  venue: string;
  category: string;
  date: string;
  price: number;
  totalSeats: number;
};

const getId = (value: unknown): string | null => {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : null;
};

const getQueryString = (value: unknown): string | undefined => {
  return typeof value === "string" ? value.trim() : undefined;
};

// CREATE EVENT
export const createEvent = async (req: Request, res: Response) => {
  try {
    const validation = validateCreateEvent(req.body);

    if (validation) {
      return res.status(400).json({ message: validation });
    }

    const data = req.body as CreateEventData;
    const eventDate = new Date(data.date);

    const event = await prisma.$transaction(async (tx) => {
      const createdEvent = await tx.event.create({
        data: {
          code: data.code.trim(),
          name: data.name.trim(),
          description: data.description ?? null,
          venue: data.venue.trim(),
          category: data.category.trim(),
          date: eventDate,
          price: data.price,
          totalSeats: data.totalSeats,
          availableSeats: data.totalSeats,
        },
      });

      await tx.seat.createMany({
        data: Array.from({ length: data.totalSeats }, (_, index) => ({
          seatNumber: String(index + 1),
          eventId: createdEvent.id,
        })),
      });

      return createdEvent;
    });

    return res.status(201).json({
      message: "Event created successfully",
      event,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        message: "Event code already exists",
      });
    }

    console.error("Create event error:", error);

    return res.status(500).json({
      message: "Failed to create event",
    });
  }
};

// UPDATE EVENT
export const updateEvent = async (req: Request, res: Response) => {
  try {
    const eventId = getId(req.params.id);

    if (!eventId) {
      return res.status(400).json({ message: "Invalid event ID" });
    }

    const validation = validateUpdateEvent(req.body);

    if (validation) {
      return res.status(400).json({ message: validation });
    }

    const existingEvent = await prisma.event.findUnique({
      where: { id: eventId },
    });

    if (!existingEvent) {
      return res.status(404).json({ message: "Event not found" });
    }

    const body = req.body as Record<string, unknown>;
    const updateData: Prisma.EventUpdateInput = {};

    if (typeof body.code === "string") {
      updateData.code = body.code.trim();
    }

    if (typeof body.name === "string") {
      updateData.name = body.name.trim();
    }

    if (typeof body.description === "string" || body.description === null) {
      updateData.description = body.description;
    }

    if (typeof body.venue === "string") {
      updateData.venue = body.venue.trim();
    }

    if (typeof body.category === "string") {
      updateData.category = body.category.trim();
    }

    if (typeof body.date === "string") {
      updateData.date = new Date(body.date);
    }

    if (typeof body.price === "number") {
      updateData.price = body.price;
    }

    const event = await prisma.event.update({
      where: { id: eventId },
      data: updateData,
    });

    return res.status(200).json({
      message: "Event updated successfully",
      event,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        message: "Event code already exists",
      });
    }

    console.error("Update event error:", error);

    return res.status(500).json({
      message: "Failed to update event",
    });
  }
};

// ADD SEATS
export const addSeats = async (req: Request, res: Response) => {
  try {
    const eventId = getId(req.params.id);

    if (!eventId) {
      return res.status(400).json({ message: "Invalid event ID" });
    }

    const validation = validateSeatNumbers(req.body);

    if (validation) {
      return res.status(400).json({ message: validation });
    }

    const body = req.body as { seatNumbers: string[] };

    const seatNumbers = body.seatNumbers.map((seat) =>
      seat.trim().toUpperCase()
    );

    const event = await prisma.event.findUnique({
      where: { id: eventId },
    });

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const existingSeats = await prisma.seat.findMany({
      where: {
        eventId,
        seatNumber: { in: seatNumbers },
      },
    });

    if (existingSeats.length > 0) {
      return res.status(409).json({
        message: "One or more seat numbers already exist",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.seat.createMany({
        data: seatNumbers.map((seatNumber) => ({
          seatNumber,
          eventId,
        })),
      });

      await tx.event.update({
        where: { id: eventId },
        data: {
          totalSeats: { increment: seatNumbers.length },
          availableSeats: { increment: seatNumbers.length },
        },
      });
    });

    const updatedEvent = await prisma.event.findUnique({
      where: { id: eventId },
    });

    return res.status(201).json({
      message: "Seats added successfully",
      event: updatedEvent,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        message: "One or more seat numbers already exist",
      });
    }

    console.error("Add seats error:", error);

    return res.status(500).json({
      message: "Failed to add seats",
    });
  }
};

// LIST UPCOMING EVENTS AND SEARCH
export const listEvents = async (req: Request, res: Response) => {
  try {
    const name = getQueryString(req.query.name);
    const venue = getQueryString(req.query.venue);
    const category = getQueryString(req.query.category);
    const startDate = getQueryString(req.query.startDate);
    const endDate = getQueryString(req.query.endDate);
    const minPriceValue = getQueryString(req.query.minPrice);
    const maxPriceValue = getQueryString(req.query.maxPrice);

    const where: Prisma.EventWhereInput = {
      date: { gt: new Date() },
    };

    if (name) {
      where.name = { contains: name };
    }

    if (venue) {
      where.venue = { contains: venue };
    }

    if (category) {
      where.category = { contains: category };
    }

    let minPrice: number | undefined;
    let maxPrice: number | undefined;

    if (minPriceValue !== undefined) {
      minPrice = Number(minPriceValue);

      if (!Number.isFinite(minPrice) || minPrice < 0) {
        return res.status(400).json({
          message: "Invalid minimum price",
        });
      }
    }

    if (maxPriceValue !== undefined) {
      maxPrice = Number(maxPriceValue);

      if (!Number.isFinite(maxPrice) || maxPrice < 0) {
        return res.status(400).json({
          message: "Invalid maximum price",
        });
      }
    }

    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      return res.status(400).json({
        message: "Minimum price cannot exceed maximum price",
      });
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {
        ...(minPrice !== undefined ? { gte: minPrice } : {}),
        ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
      };
    }

    let start: Date | undefined;
    let end: Date | undefined;

    if (startDate !== undefined) {
      start = new Date(startDate);

      if (Number.isNaN(start.getTime())) {
        return res.status(400).json({
          message: "Invalid start date",
        });
      }
    }

    if (endDate !== undefined) {
      end = new Date(endDate);

      if (Number.isNaN(end.getTime())) {
        return res.status(400).json({
          message: "Invalid end date",
        });
      }

      // Include the entire end date when YYYY-MM-DD is supplied.
      if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
        end.setHours(23, 59, 59, 999);
      }
    }

    if (start && end && start > end) {
      return res.status(400).json({
        message: "Start date cannot be after end date",
      });
    }

    const currentDateFilter = where.date as Prisma.DateTimeFilter;

    where.date = {
      ...currentDateFilter,
      ...(start && start > new Date() ? { gte: start } : {}),
      ...(end ? { lte: end } : {}),
    };

    const events = await prisma.event.findMany({
      where,
      orderBy: { date: "asc" },
    });

    return res.status(200).json({ events });
  } catch (error) {
    console.error("List events error:", error);

    return res.status(500).json({
      message: "Failed to retrieve events",
    });
  }
};

// GET EVENT DETAILS
export const getEventById = async (req: Request, res: Response) => {
  try {
    const eventId = getId(req.params.id);

    if (!eventId) {
      return res.status(400).json({ message: "Invalid event ID" });
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        seats: {
          orderBy: { seatNumber: "asc" },
        },
      },
    });

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    return res.status(200).json({ event });
  } catch (error) {
    console.error("Get event error:", error);

    return res.status(500).json({
      message: "Failed to retrieve event",
    });
  }
};

// DELETE EVENT
export const deleteEvent = async (req: Request, res: Response) => {
  try {
    const eventId = getId(req.params.id);

    if (!eventId) {
      return res.status(400).json({ message: "Invalid event ID" });
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        _count: {
          select: { bookings: true },
        },
      },
    });

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    if (event._count.bookings > 0) {
      return res.status(409).json({
        message: "Cannot delete an event that has bookings",
      });
    }

    await prisma.event.delete({
      where: { id: eventId },
    });

    return res.status(200).json({
      message: "Event deleted successfully",
    });
  } catch (error) {
    console.error("Delete event error:", error);

    return res.status(500).json({
      message: "Failed to delete event",
    });
  }
};
