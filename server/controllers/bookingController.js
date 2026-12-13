import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Schedule from "../models/Schedule.js";
import Station from "../models/Station.js";
import { generatePnr } from "../utils/pnr.js";

const MAX_PASSENGERS = 6;
const GENDERS = ["Male", "Female", "Other"];

// Validates and cleans the passenger list
function cleanPassengers(input) {
  if (!Array.isArray(input) || input.length === 0) {
    return { error: "At least one passenger is required" };
  }

  if (input.length > MAX_PASSENGERS) {
    return { error: `You can book at most ${MAX_PASSENGERS} passengers at a time` };
  }

  const passengers = [];

  for (const p of input) {
    const name = typeof p?.name === "string" ? p.name.trim() : "";
    const age = Number(p?.age);

    if (!name) {
      return { error: "Every passenger needs a name" };
    }
    if (!Number.isInteger(age) || age < 1 || age > 120) {
      return { error: "Passenger age must be a whole number between 1 and 120" };
    }
    if (!GENDERS.includes(p?.gender)) {
      return { error: "Passenger gender must be Male, Female or Other" };
    }

    passengers.push({ name, age, gender: p.gender });
  }

  return { passengers };
}

// Saves the booking, retrying if the random PNR already exists
async function saveBookingWithUniquePnr(data) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await Booking.create({ ...data, pnr: generatePnr() });
    } catch (error) {
      const isDuplicatePnr = error.code === 11000 && error.keyPattern?.pnr;
      if (!isDuplicatePnr) throw error;
    }
  }
  throw new Error("Could not generate a unique PNR");
}

export const createBooking = async (req, res) => {
  try {
    const { scheduleId, fromCode, toCode, passengers: rawPassengers } = req.body;

    // ---------- 1. Validate input ----------
    if (!mongoose.isValidObjectId(scheduleId)) {
      return res.status(400).json({ message: "A valid scheduleId is required" });
    }

    if (
      typeof fromCode !== "string" ||
      typeof toCode !== "string" ||
      !fromCode.trim() ||
      !toCode.trim()
    ) {
      return res.status(400).json({ message: "fromCode and toCode are required" });
    }

    const codes = [fromCode.trim().toUpperCase(), toCode.trim().toUpperCase()];

    if (codes[0] === codes[1]) {
      return res.status(400).json({ message: "Source and destination cannot be the same" });
    }

    const { passengers, error } = cleanPassengers(rawPassengers);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const count = passengers.length;

    // ---------- 2. Load schedule, train and stations ----------
    const schedule = await Schedule.findById(scheduleId).populate("train");
    if (!schedule) {
      return res.status(404).json({ message: "Schedule not found" });
    }

    const now = new Date();
    const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    if (schedule.journeyDate.getTime() < todayUtc) {
      return res.status(400).json({ message: "This journey date has already passed" });
    }

        // ---------- Duplicate check ----------
    // The same user cannot book the same passenger twice on the same schedule
    const duplicate = await Booking.findOne({
      user: req.user._id,
      schedule: schedule._id,
      status: "CONFIRMED",
      passengers: {
        $elemMatch: {
          $or: passengers.map((p) => ({ name: p.name, age: p.age, gender: p.gender })),
        },
      },
    });

    if (duplicate) {
      return res.status(409).json({
        message: "A passenger in this request is already booked on this train and date",
      });
    }

    const stations = await Station.find({ code: { $in: codes } });
    const fromStation = stations.find((s) => s.code === codes[0]);
    const toStation = stations.find((s) => s.code === codes[1]);

    if (!fromStation || !toStation) {
      return res.status(404).json({ message: "Station not found" });
    }

    // ---------- 3. Check the route and calculate the fare ----------
    const route = schedule.train.route;
    const fromIdx = route.findIndex((r) => r.station.equals(fromStation._id));
    const toIdx = route.findIndex((r) => r.station.equals(toStation._id));

    if (fromIdx === -1 || toIdx === -1 || fromIdx >= toIdx) {
      return res
        .status(400)
        .json({ message: "This train does not run between the selected stations" });
    }

    const cls = schedule.train.classes.find((c) => c.type === schedule.classType);
    if (!cls) {
      return res.status(400).json({ message: "This class is not available on this train" });
    }

    const distanceKm = route[toIdx].distanceKm - route[fromIdx].distanceKm;
    const farePerPassenger = Math.round(distanceKm * cls.farePerKm);
    const totalFare = farePerPassenger * count;

    // ---------- 4. Reserve seats atomically ----------
    // This single query only succeeds if enough seats are still available,
    // so two users can never book the same last seat.
    const reserved = await Schedule.findOneAndUpdate(
      { _id: schedule._id, availableSeats: { $gte: count } },
      { $inc: { availableSeats: -count } },
      { returnDocument:"after" }
    );

    if (!reserved) {
      return res.status(409).json({ message: "Not enough seats available" });
    }

    // ---------- 5. Save the booking (give the seats back if it fails) ----------
    let booking;
    try {
      booking = await saveBookingWithUniquePnr({
        user: req.user._id,
        schedule: schedule._id,
        fromStation: fromStation._id,
        toStation: toStation._id,
        passengers,
        totalFare,
      });
    } catch (saveError) {
      await Schedule.updateOne({ _id: schedule._id }, { $inc: { availableSeats: count } });
      throw saveError;
    }

    res.status(201).json({
      booking: {
        pnr: booking.pnr,
        status: booking.status,
        totalFare: booking.totalFare,
        passengers: booking.passengers,
        journeyDate: schedule.journeyDate,
        classType: schedule.classType,
        train: { number: schedule.train.trainNumber, name: schedule.train.name },
        from: { code: fromStation.code, name: fromStation.name },
        to: { code: toStation.code, name: toStation.name },
      },
    });
  } catch (error) {
    console.error("Booking error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};

// ---------- Helpers ----------

const todayUtc = () => {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
};

const populateBooking = (query) =>
  query
    .populate({ path: "schedule", populate: { path: "train", select: "trainNumber name" } })
    .populate("fromStation", "code name")
    .populate("toStation", "code name");

const trainInfo = (b) =>
  b.schedule?.train
    ? { number: b.schedule.train.trainNumber, name: b.schedule.train.name }
    : null;

const shapeBooking = (b) => ({
  id: b._id,
  pnr: b.pnr,
  status: b.status,
  totalFare: b.totalFare,
  bookedAt: b.createdAt,
  journeyDate: b.schedule?.journeyDate,
  classType: b.schedule?.classType,
  train: trainInfo(b),
  from: { code: b.fromStation?.code, name: b.fromStation?.name },
  to: { code: b.toStation?.code, name: b.toStation?.name },
  passengers: b.passengers.map((p) => ({ name: p.name, age: p.age, gender: p.gender })),
});

// ---------- My bookings ----------

export const getMyBookings = async (req, res) => {
  try {
    const bookings = await populateBooking(
      Booking.find({ user: req.user._id }).sort({ createdAt: -1 })
    );

    res.json({ count: bookings.length, bookings: bookings.map(shapeBooking) });
  } catch (error) {
    console.error("My bookings error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};

// ---------- PNR status (public, limited details) ----------

export const getPnrStatus = async (req, res) => {
  try {
    const { pnr } = req.params;

    if (!/^\d{10}$/.test(pnr)) {
      return res.status(400).json({ message: "PNR must be a 10-digit number" });
    }

    const booking = await populateBooking(Booking.findOne({ pnr }));
    if (!booking) {
      return res.status(404).json({ message: "PNR not found" });
    }

    // Passenger names and the user are not shared on this public route
    res.json({
      pnr: booking.pnr,
      status: booking.status,
      journeyDate: booking.schedule?.journeyDate,
      classType: booking.schedule?.classType,
      train: trainInfo(booking),
      from: { code: booking.fromStation?.code, name: booking.fromStation?.name },
      to: { code: booking.toStation?.code, name: booking.toStation?.name },
      passengerCount: booking.passengers.length,
    });
  } catch (error) {
    console.error("PNR status error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};

// ---------- Cancel booking ----------

export const cancelBooking = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "A valid booking id is required" });
    }

    // Only the owner can find the booking (others get 404, not 403)
    const booking = await Booking.findOne({ _id: id, user: req.user._id }).populate("schedule");
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }

    if (booking.status === "CANCELLED") {
      return res.status(409).json({ message: "Booking is already cancelled" });
    }

    if (!booking.schedule || booking.schedule.journeyDate.getTime() < todayUtc()) {
      return res.status(400).json({ message: "A journey that has already passed cannot be cancelled" });
    }

    // Flip the status first. This only succeeds once, so seats can never be released twice.
    const cancelled = await Booking.findOneAndUpdate(
      { _id: booking._id, status: "CONFIRMED" },
      { status: "CANCELLED" },
      { returnDocument: true }
    );

    if (!cancelled) {
      return res.status(409).json({ message: "Booking is already cancelled" });
    }

    const seatCount = booking.passengers.length;

    // Give the seats back (never above totalSeats). Undo the cancel if this fails.
    try {
      await Schedule.updateOne(
        { _id: booking.schedule._id },
        { $inc: { availableSeats: seatCount } }
      );

    } catch (releaseError) {
      await Booking.updateOne({ _id: booking._id }, { status: "CONFIRMED" });
      throw releaseError;
    }

    res.json({
      message: "Booking cancelled",
      pnr: cancelled.pnr,
      status: cancelled.status,
      seatsReleased: seatCount,
    });
  } catch (error) {
    console.error("Cancel error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};
