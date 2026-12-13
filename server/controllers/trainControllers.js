import Station from "../models/Station.js";
import Train from "../models/Train.js";
import Schedule from "../models/Schedule.js";

// Text mein special characters ko safe banata hai (regex ke liye)
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// City, naam ya code se station ki ids nikalta hai
async function findStationIds(query) {
  const q = query.trim();
  const re = new RegExp(`^${escapeRegex(q)}$`, "i");

  const stations = await Station.find({
    $or: [{ code: q.toUpperCase() }, { city: re }, { name: re }],
  });

  return stations.map((s) => s._id.toString());
}

export const searchTrains = async (req, res) => {
  try {
    const { from, to, date } = req.query;

    if (!from || !to || !date) {
      return res.status(400).json({ message: "from, to aur date teeno zaroori hain" });
    }

    if (from.trim().toLowerCase() === to.trim().toLowerCase()) {
      return res.status(400).json({ message: "Source aur destination same nahi ho sakte" });
    }

    const journeyDate = new Date(date);
    if (isNaN(journeyDate.getTime())) {
      return res.status(400).json({ message: "Date sahi format mein nahi hai (YYYY-MM-DD)" });
    }

    const fromIds = await findStationIds(from);
    const toIds = await findStationIds(to);

    if (fromIds.length === 0 || toIds.length === 0) {
      return res.json({ count: 0, trains: [], message: "Station nahi mila" });
    }

    // Wo trains jinke route mein dono stations hain
    const trains = await Train.find({
      $and: [
        { "route.station": { $in: fromIds } },
        { "route.station": { $in: toIds } },
      ],
    }).populate("route.station", "code name city");

    // In trains ke us date ke schedules
    const schedules = await Schedule.find({
      train: { $in: trains.map((t) => t._id) },
      journeyDate,
    });

    const scheduleMap = new Map();
    schedules.forEach((s) => {
      scheduleMap.set(`${s.train}_${s.classType}`, s);
    });

    const results = [];

    for (const train of trains) {
      const fromIdx = train.route.findIndex((r) => fromIds.includes(r.station._id.toString()));
      const toIdx = train.route.findIndex((r) => toIds.includes(r.station._id.toString()));

      // Source destination se pehle hona chahiye
      if (fromIdx === -1 || toIdx === -1 || fromIdx >= toIdx) continue;

      const fromStop = train.route[fromIdx];
      const toStop = train.route[toIdx];
      const distanceKm = toStop.distanceKm - fromStop.distanceKm;

      const classes = [];
      for (const cls of train.classes) {
        const schedule = scheduleMap.get(`${train._id}_${cls.type}`);
        if (!schedule) continue;

        classes.push({
          classType: cls.type,
          fare: Math.round(distanceKm * cls.farePerKm),
          availableSeats: schedule.availableSeats,
          scheduleId: schedule._id,
        });
      }

      // Us date pe koi schedule nahi to train mat dikhao
      if (classes.length === 0) continue;

      results.push({
        trainId: train._id,
        trainNumber: train.trainNumber,
        name: train.name,
        from: {
          code: fromStop.station.code,
          name: fromStop.station.name,
          departure: fromStop.departure,
        },
        to: {
          code: toStop.station.code,
          name: toStop.station.name,
          arrival: toStop.arrival,
        },
        distanceKm,
        classes,
      });
    }

    res.json({ count: results.length, trains: results });
  } catch (error) {
    console.error("Search error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
};