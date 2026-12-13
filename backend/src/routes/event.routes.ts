
import { Router } from "express";

import {
  authenticateToken,
  authorizeAdmin,
} from "../middleware/auth.middleware";

import {
  createEvent,
  updateEvent,
  addSeats,
  listEvents,
  getEventById,
  deleteEvent,
} from "../controllers/event.controller";

const router = Router();

// Admin event management
router.post(
  "/admin/events",
  authenticateToken,
  authorizeAdmin,
  createEvent
);

router.put(
  "/admin/events/:id",
  authenticateToken,
  authorizeAdmin,
  updateEvent
);

router.post(
  "/admin/events/:id/seats",
  authenticateToken,
  authorizeAdmin,
  addSeats
);

router.delete(
  "/admin/events/:id",
  authenticateToken,
  authorizeAdmin,
  deleteEvent
);

// Public event endpoints
router.get("/events", listEvents);
router.get("/events/:id", getEventById);

export default router;

