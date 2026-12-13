import mongoose from "mongoose";
import Station from "../models/Station.js";
import Train from "../models/Train.js";
import Schedule from "../models/Schedule.js";
import Booking from "../models/Booking.js";
import User from "../models/User.js";

const CLASS_TYPES = ["SL", "3A", "2A", "1A"];
const SEATS_BY_CLASS = { SL: 200, "3A": 120, "2A": 60, "1A": 20 };
const MAX_SCHEDULE_DAYS = 60;
const DAY = 24 * 60 * 60 * 1000;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const isText = (value) => typeof value === "string" && value.trim() !== "";

// ---------- Overview ----------

export const getStats = async (req, res) => {
  try {
    const [users, stations, trains, schedules, confirmed, cancelled] = await Promise.all([
      User.countDocuments(),
      Station.countDocuments(),
      Train.countDocuments(),
      Schedule.countDocuments(),
      Booking.countDocuments({ status: "CONFIRMED" }),
      Booking.countDocuments({ status: "CANCELLED" }),
    ]);

    res.json({ users, stations, trains, schedules, bookings: { confirmed, cancelled } });
  } catch (error) {
    console.error("Stats error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};

// ---------- Stations ----------

export const listStations = async (req, res) => {
  try {
    const stations = await Station.find().sort({ city: 1, name: 1 });
    res.json({ count: stations.length, stations });
  } catch (error) {
    console.error("List stations error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};

export const createStation = async (req, res) => {
  try {
    const { code, name, city } = req.body ?? {};

    if (!isText(code) || !/^[A-Za-z]{2,5}$/.test(code.trim())) {
      return res.status(400).json({ message: "Station code must be 2 to 5 letters" });
    }
    if (!isText(name) || !isText(city)) {
      return res.status(400).json({ message: "Station name and city are required" });
    }

    const station = await Station.create({
      code: code.trim(),
      name: name.trim(),
      city: city.trim(),
    });

    res.status(201).json({ station });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "A station with this code already exists" });
    }
    console.error("Create station error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};

// ---------- Trains ----------

export const listTrains = async (req, res) => {
  try {
    const trains = await Train.find()
      .sort({ trainNumber: 1 })
      .populate("route.station", "code name");

    res.json({
      count: trains.length,
      trains: trains.map((t) => ({
        id: t._id,
        trainNumber: t.trainNumber,
        name: t.name,
        route: t.route.map((r) => ({
          code: r.station?.code,
          name: r.station?.name,
          arrival: r.arrival,
          departure: r.departure,
          distanceKm: r.distanceKm,
        })),
        classes: t.classes.map((c) => ({ type: c.type, farePerKm: c.farePerKm })),
      })),
    });
  } catch (error) {
    console.error("List trains error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};

export const createTrain = async (req, res) => {
  try {
    const { trainNumber, name, route, classes } = req.body ?? {};

    if (!isText(trainNumber) || !/^\d{5}$/.test(trainNumber.trim())) {
      return res.status(400).json({ message: "Train number must be 5 digits" });
    }
    if (!isText(name)) {
      return res.status(400).json({ message: "Train name is required" });
    }
    if (!Array.isArray(route) || route.length < 2 || route.length > 20) {
      return res.status(400).json({ message: "The route needs between 2 and 20 stops" });
    }
    if (!Array.isArray(classes) || classes.length === 0 || classes.length > CLASS_TYPES.length) {
      return res.status(400).json({ message: "Add at least one class" });
    }

    // ----- Classes -----
    const seenClasses = new Set();
    const cleanClasses = [];

    for (const c of classes) {
      const fare = c?.farePerKm;

      if (!CLASS_TYPES.includes(c?.type) || seenClasses.has(c.type)) {
        return res
          .status(400)
          .json({ message: "Each class must be SL, 3A, 2A or 1A and cannot repeat" });
      }
      if (typeof fare !== "number" || !Number.isFinite(fare) || fare <= 0) {
        return res.status(400).json({ message: "Fare per km must be a positive number" });
      }

      seenClasses.add(c.type);
      cleanClasses.push({ type: c.type, farePerKm: fare });
    }

    // ----- Route -----
    const stops = [];
    const seenCodes = new Set();
    let lastDistance = -1;

    for (let i = 0; i < route.length; i++) {
      const s = route[i];
      const code = isText(s?.stationCode) ? s.stationCode.trim().toUpperCase() : "";
      const distanceKm = s?.distanceKm;
      const arrival = s?.arrival || undefined;
      const departure = s?.departure || undefined;

      if (!code) {
        return res.status(400).json({ message: `Stop ${i + 1} needs a station` });
      }
      if (seenCodes.has(code)) {
        return res.status(400).json({ message: "A station cannot appear twice in the route" });
      }
      if (typeof distanceKm !== "number" || !Number.isFinite(distanceKm) || distanceKm < 0) {
        return res.status(400).json({ message: `Stop ${i + 1} needs a valid distance in km` });
      }
      if (i === 0 && distanceKm !== 0) {
        return res.status(400).json({ message: "The first stop must be at 0 km" });
      }
      if (distanceKm <= lastDistance) {
        return res
          .status(400)
          .json({ message: "Distances must keep increasing along the route" });
      }
      for (const t of [arrival, departure]) {
        if (t !== undefined && (typeof t !== "string" || !TIME_RE.test(t))) {
          return res.status(400).json({ message: "Times must be in HH:MM format" });
        }
      }

      seenCodes.add(code);
      lastDistance = distanceKm;
      stops.push({ code, arrival, departure, distanceKm });
    }

    // ----- Stations must exist -----
    const codes = stops.map((s) => s.code);
    const stations = await Station.find({ code: { $in: codes } });
    const idByCode = new Map(stations.map((s) => [s.code, s._id]));
    const missing = codes.filter((c) => !idByCode.has(c));

    if (missing.length > 0) {
      return res.status(400).json({ message: `Unknown station code: ${missing.join(", ")}` });
    }

    const train = await Train.create({
      trainNumber: trainNumber.trim(),
      name: name.trim(),
      route: stops.map((s) => ({
        station: idByCode.get(s.code),
        arrival: s.arrival,
        departure: s.departure,
        distanceKm: s.distanceKm,
      })),
      classes: cleanClasses,
    });

    res.status(201).json({
      train: { id: train._id, trainNumber: train.trainNumber, name: train.name },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "A train with this number already exists" });
    }
    console.error("Create train error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};

// ---------- Schedules ----------

export const generateSchedules = async (req, res) => {
  try {
    const { trainId, startDate, days } = req.body ?? {};

    if (!mongoose.isValidObjectId(trainId)) {
      return res.status(400).json({ message: "A valid trainId is required" });
    }

    const dateError = { message: "Start date must be in YYYY-MM-DD format" };

    if (typeof startDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      return res.status(400).json(dateError);
    }

    const start = Date.parse(startDate);
    if (Number.isNaN(start) || new Date(start).toISOString().slice(0, 10) !== startDate) {
      return res.status(400).json(dateError);
    }

    const now = new Date();
    const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    if (start < todayUtc) {
      return res.status(400).json({ message: "Start date cannot be in the past" });
    }

    const dayCount = Number(days);
    if (!Number.isInteger(dayCount) || dayCount < 1 || dayCount > MAX_SCHEDULE_DAYS) {
      return res
        .status(400)
        .json({ message: `Days must be a whole number between 1 and ${MAX_SCHEDULE_DAYS}` });
    }

    const train = await Train.findById(trainId);
    if (!train) {
      return res.status(404).json({ message: "Train not found" });
    }

    // Upsert: new schedules are created, existing ones (and their seats) are left untouched
    const operations = [];

    for (let i = 0; i < dayCount; i++) {
      for (const cls of train.classes) {
        operations.push({
          updateOne: {
            filter: {
              train: train._id,
              journeyDate: new Date(start + i * DAY),
              classType: cls.type,
            },
            update: {
              $setOnInsert: {
                totalSeats: SEATS_BY_CLASS[cls.type],
                availableSeats: SEATS_BY_CLASS[cls.type],
              },
            },
            upsert: true,
          },
        });
      }
    }

    const result = await Schedule.bulkWrite(operations);
    const created = result.upsertedCount ?? 0;

    res.json({ created, skipped: operations.length - created });
  } catch (error) {
    console.error("Generate schedules error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};