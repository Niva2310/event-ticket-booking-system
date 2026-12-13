
import { Router } from "express";
import {
  createBooking,
  getMyBookings,
  cancelBooking,
} from "../controllers/booking.controller";
import { authenticateToken } from "../middleware/auth.middleware";

const router = Router();

// Create a booking for an event
router.post(
  "/events/:eventId/bookings",
  authenticateToken,
  createBooking
);

// View the logged-in user's bookings
router.get(
  "/bookings/my",
  authenticateToken,
  getMyBookings
);

// Cancel a booking
router.delete(
  "/bookings/:bookingId",
  authenticateToken,
  cancelBooking
);

export default router;
