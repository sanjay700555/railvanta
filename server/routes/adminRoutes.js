import express from "express";
import {
  getStats,
  listStations,
  createStation,
  listTrains,
  createTrain,
  generateSchedules,
} from "../controllers/adminController.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";

const router = express.Router();

// Every admin route needs a logged-in admin
router.use(protect, adminOnly);

router.get("/stats", getStats);
router.get("/stations", listStations);
router.post("/stations", createStation);
router.get("/trains", listTrains);
router.post("/trains", createTrain);
router.post("/schedules/generate", generateSchedules);

export default router;