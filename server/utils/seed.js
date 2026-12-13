import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../Config/db.js";
import Station from "../models/Station.js";
import Train from "../models/Train.js";
import Schedule from "../models/Schedule.js";
import Booking from "../models/Booking.js";

dotenv.config();

// ---------- 1. Stations ----------
const stationsData = [
  { code: "INDB", name: "Indore Junction", city: "Indore" },
  { code: "UJN", name: "Ujjain Junction", city: "Ujjain" },
  { code: "BPL", name: "Bhopal Junction", city: "Bhopal" },
  { code: "NDLS", name: "New Delhi", city: "Delhi" },
  { code: "MMCT", name: "Mumbai Central", city: "Mumbai" },
  { code: "JP", name: "Jaipur Junction", city: "Jaipur" },
  { code: "HWH", name: "Howrah Junction", city: "Kolkata" },
];

// ---------- 2. Classes (farePerKm = rupaye per km) ----------
const allClasses = [
  { type: "SL", farePerKm: 0.65 },
  { type: "3A", farePerKm: 1.6 },
  { type: "2A", farePerKm: 2.3 },
  { type: "1A", farePerKm: 3.8 },
];
const slAnd3A = [allClasses[0], allClasses[1]];

// ---------- 3. Trains (station ko code se likha hai) ----------
const trainsData = [
  {
    trainNumber: "10101",
    name: "Demo Express 1",
    classes: allClasses,
    route: [
      { code: "INDB", departure: "18:30", distanceKm: 0 },
      { code: "UJN", arrival: "19:35", departure: "19:40", distanceKm: 55 },
      { code: "MMCT", arrival: "06:45", distanceKm: 830 },
    ],
  },
  {
    trainNumber: "10102",
    name: "Demo Superfast 2",
    classes: allClasses,
    route: [
      { code: "INDB", departure: "17:10", distanceKm: 0 },
      { code: "BPL", arrival: "20:50", departure: "20:55", distanceKm: 190 },
      { code: "NDLS", arrival: "07:20", distanceKm: 820 },
    ],
  },
  {
    trainNumber: "10103",
    name: "Demo Passenger 3",
    classes: slAnd3A,
    route: [
      { code: "BPL", departure: "09:00", distanceKm: 0 },
      { code: "JP", arrival: "20:30", distanceKm: 650 },
    ],
  },
  {
    trainNumber: "10104",
    name: "Demo Express 4",
    classes: allClasses,
    route: [
      { code: "NDLS", departure: "16:00", distanceKm: 0 },
      { code: "MMCT", arrival: "08:35", distanceKm: 1380 },
    ],
  },
  {
    trainNumber: "10105",
    name: "Demo Duronto 5",
    classes: allClasses,
    route: [
      { code: "MMCT", departure: "21:15", distanceKm: 0 },
      { code: "HWH", arrival: "13:40", distanceKm: 1960 },
    ],
  },
  {
    trainNumber: "10106",
    name: "Demo Express 6",
    classes: allClasses,
    route: [
      { code: "INDB", departure: "22:05", distanceKm: 0 },
      { code: "MMCT", arrival: "10:15", distanceKm: 830 },
    ],
  },
];

// ---------- 4. Har class mein kitni seats ----------
const seatsByClass = { SL: 200, "3A": 120, "2A": 60, "1A": 20 };

const seed = async () => {
  try {
    await connectDB();

    // Purana demo data saaf karo (Users ko nahi chhedte)
    await Booking.deleteMany();
    await Schedule.deleteMany();
    await Train.deleteMany();
    await Station.deleteMany();

    // Stations bharo, aur code -> id ka map banao
    const stationDocs = await Station.insertMany(stationsData);
    const idOf = {};
    stationDocs.forEach((s) => {
      idOf[s.code] = s._id;
    });

    // Trains bharo (station code ki jagah station ki id lagao)
    const trainDocs = await Train.insertMany(
      trainsData.map((t) => ({
        trainNumber: t.trainNumber,
        name: t.name,
        classes: t.classes,
        route: t.route.map((r) => ({
          station: idOf[r.code],
          arrival: r.arrival,
          departure: r.departure,
          distanceKm: r.distanceKm,
        })),
      }))
    );

    // Aaj se agle 30 din ke schedules banao (date UTC midnight pe)
    const now = new Date();
    const base = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const DAY = 24 * 60 * 60 * 1000;

    const schedules = [];
    for (const train of trainDocs) {
      for (let i = 0; i < 30; i++) {
        for (const cls of train.classes) {
          schedules.push({
            train: train._id,
            journeyDate: new Date(base + i * DAY),
            classType: cls.type,
            totalSeats: seatsByClass[cls.type],
            availableSeats: seatsByClass[cls.type],
          });
        }
      }
    }
    await Schedule.insertMany(schedules);

    console.log(`Stations: ${stationDocs.length}`);
    console.log(`Trains: ${trainDocs.length}`);
    console.log(`Schedules: ${schedules.length}`);
    console.log("Seed complete");

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exit(1);
  }
};

seed();