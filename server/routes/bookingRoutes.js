import express from "express";
import {
  createBooking,
  getMyBookings,
  getPnrStatus,
  cancelBooking,
} from "../controllers/bookingController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", protect, createBooking);
router.get("/my", protect, getMyBookings);
router.get("/pnr/:pnr", getPnrStatus);
router.patch("/:id/cancel", protect, cancelBooking);

export default router;