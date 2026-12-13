import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  adminCreateStation,
  adminCreateTrain,
  adminGenerateSchedules,
  adminGetStations,
  adminGetStats,
  adminGetTrains,
} from "../services/api";
import "./Admin.css";

const TABS = ["Overview", "Stations", "Trains", "Schedules"];
const CLASS_TYPES = ["SL", "3A", "2A", "1A"];
const DEFAULT_FARES = { SL: "0.65", "3A": "1.6", "2A": "2.3", "1A": "3.8" };

function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// ---------- Overview ----------

function StatsTab({ token }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    adminGetStats(token)
      .then((data) => {
        if (!ignore) setStats(data);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });

    return () => {
      ignore = true;
    };
  }, [token]);

  if (error) return <p className="admin-error">{error}</p>;
  if (!stats) return <p>Loading...</p>;

  const cards = [
    ["Users", stats.users],
    ["Stations", stats.stations],
    ["Trains", stats.trains],
    ["Schedules", stats.schedules],
    ["Confirmed bookings", stats.bookings.confirmed],
    ["Cancelled bookings", stats.bookings.cancelled],
  ];

  return (
    <div className="admin-stats">
      {cards.map(([label, value]) => (
        <div key={label} className="admin-stat">
          <strong>{value}</strong>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

// ---------- Stations ----------

function StationsTab({ token }) {
  const [stations, setStations] = useState([]);
  const [version, setVersion] = useState(0);
  const [form, setForm] = useState({ code: "", name: "", city: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;

    adminGetStations(token)
      .then((data) => {
        if (!ignore) setStations(data.stations);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });

    return () => {
      ignore = true;
    };
  }, [token, version]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      await adminCreateStation(token, form);
      setNotice(`Station ${form.code.toUpperCase()} added.`);
      setForm({ code: "", name: "", city: "" });
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <form className="admin-card admin-form" onSubmit={handleSubmit}>
        <h3>Add station</h3>

        <label>
          Code
          <input
            type="text"
            maxLength={5}
            placeholder="e.g. NGP"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            required
          />
        </label>

        <label>
          Name
          <input
            type="text"
            placeholder="e.g. Nagpur Junction"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
        </label>

        <label>
          City
          <input
            type="text"
            placeholder="e.g. Nagpur"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            required
          />
        </label>

        {error && <p className="admin-error">{error}</p>}
        {notice && <p className="admin-notice">{notice}</p>}

        <button type="submit" className="booking-btn" disabled={submitting}>
          {submitting ? "Adding..." : "Add station"}
        </button>
      </form>

      <div className="admin-card">
        <h3>All stations ({stations.length})</h3>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Name</th>
              <th>City</th>
            </tr>
          </thead>
          <tbody>
            {stations.map((s) => (
              <tr key={s._id}>
                <td>{s.code}</td>
                <td>{s.name}</td>
                <td>{s.city}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- Trains ----------

function emptyStop() {
  return { stationCode: "", arrival: "", departure: "", distanceKm: "" };
}

function TrainsTab({ token }) {
  const [trains, setTrains] = useState([]);
  const [stations, setStations] = useState([]);
  const [version, setVersion] = useState(0);

  const [trainNumber, setTrainNumber] = useState("");
  const [name, setName] = useState("");
  const [stops, setStops] = useState([emptyStop(), emptyStop()]);
  const [classes, setClasses] = useState(() =>
    Object.fromEntries(
      CLASS_TYPES.map((t) => [t, { on: t === "SL", fare: DEFAULT_FARES[t] }])
    )
  );

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;

    Promise.all([adminGetTrains(token), adminGetStations(token)])
      .then(([trainData, stationData]) => {
        if (ignore) return;
        setTrains(trainData.trains);
        setStations(stationData.stations);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });

    return () => {
      ignore = true;
    };
  }, [token, version]);

  function updateStop(index, field, value) {
    setStops((list) => list.map((s, i) => (i === index ? { ...s, [field]: value } : s)));
  }

  function addStop() {
    setStops((list) => (list.length < 20 ? [...list, emptyStop()] : list));
  }

  function removeStop(index) {
    setStops((list) => (list.length > 2 ? list.filter((_, i) => i !== index) : list));
  }

  function updateClass(type, patch) {
    setClasses((c) => ({ ...c, [type]: { ...c[type], ...patch } }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      await adminCreateTrain(token, {
        trainNumber,
        name,
        route: stops.map((s) => ({
          stationCode: s.stationCode,
          arrival: s.arrival,
          departure: s.departure,
          distanceKm: Number(s.distanceKm),
        })),
        classes: CLASS_TYPES.filter((t) => classes[t].on).map((t) => ({
          type: t,
          farePerKm: Number(classes[t].fare),
        })),
      });

      setNotice(`Train ${trainNumber} added. Now generate its schedules in the Schedules tab.`);
      setTrainNumber("");
      setName("");
      setStops([emptyStop(), emptyStop()]);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <form className="admin-card" onSubmit={handleSubmit}>
        <h3>Add train</h3>

        <div className="admin-form">
          <label>
            Train number (5 digits)
            <input
              type="text"
              inputMode="numeric"
              maxLength={5}
              placeholder="e.g. 10107"
              value={trainNumber}
              onChange={(e) => setTrainNumber(e.target.value.replace(/\D/g, ""))}
              required
            />
          </label>

          <label>
            Train name
            <input
              type="text"
              placeholder="e.g. Demo Express 7"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
        </div>

        <h4>Route</h4>
        <p className="admin-hint">
          The first stop must be at 0 km, and distances must keep increasing.
        </p>

        {stops.map((s, index) => (
          <div key={index} className="admin-stop">
            <select
              value={s.stationCode}
              onChange={(e) => updateStop(index, "stationCode", e.target.value)}
              required
            >
              <option value="">Select station</option>
              {stations.map((st) => (
                <option key={st._id} value={st.code}>
                  {st.code} - {st.name}
                </option>
              ))}
            </select>

            <input
              type="time"
              title="Arrival"
              value={s.arrival}
              onChange={(e) => updateStop(index, "arrival", e.target.value)}
            />

            <input
              type="time"
              title="Departure"
              value={s.departure}
              onChange={(e) => updateStop(index, "departure", e.target.value)}
            />

            <input
              type="number"
              min="0"
              placeholder="Km from start"
              value={s.distanceKm}
              onChange={(e) => updateStop(index, "distanceKm", e.target.value)}
              required
            />

            <button
              type="button"
              className="link-btn"
              onClick={() => removeStop(index)}
              disabled={stops.length <= 2}
            >
              Remove
            </button>
          </div>
        ))}

        <p className="admin-hint">Each stop: station, arrival time, departure time, distance.</p>

        <button type="button" className="link-btn" onClick={addStop}>
          + Add stop
        </button>

        <h4>Classes and fare per km (₹)</h4>

        {CLASS_TYPES.map((t) => (
          <div key={t} className="admin-class">
            <label>
              <input
                type="checkbox"
                checked={classes[t].on}
                onChange={(e) => updateClass(t, { on: e.target.checked })}
              />
              {t}
            </label>

            <input
              type="number"
              min="0"
              step="0.01"
              disabled={!classes[t].on}
              value={classes[t].fare}
              onChange={(e) => updateClass(t, { fare: e.target.value })}
            />
          </div>
        ))}

        {error && <p className="admin-error">{error}</p>}
        {notice && <p className="admin-notice">{notice}</p>}

        <button type="submit" className="booking-btn" disabled={submitting}>
          {submitting ? "Adding..." : "Add train"}
        </button>
      </form>

      <div className="admin-card">
        <h3>All trains ({trains.length})</h3>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Number</th>
              <th>Name</th>
              <th>Route</th>
              <th>Classes</th>
            </tr>
          </thead>
          <tbody>
            {trains.map((t) => (
              <tr key={t.id}>
                <td>{t.trainNumber}</td>
                <td>{t.name}</td>
                <td>{t.route.map((r) => r.code).join(" → ")}</td>
                <td>{t.classes.map((c) => c.type).join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- Schedules ----------

function SchedulesTab({ token }) {
  const [trains, setTrains] = useState([]);
  const [trainId, setTrainId] = useState("");
  const [startDate, setStartDate] = useState(todayString());
  const [days, setDays] = useState("30");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;

    adminGetTrains(token)
      .then((data) => {
        if (!ignore) setTrains(data.trains);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });

    return () => {
      ignore = true;
    };
  }, [token]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const data = await adminGenerateSchedules(token, {
        trainId,
        startDate,
        days: Number(days),
      });

      setNotice(`Created ${data.created} schedules. ${data.skipped} already existed.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="admin-card" onSubmit={handleSubmit}>
      <h3>Generate schedules</h3>
      <p className="admin-hint">
        Creates one schedule per day and class. Seats: SL 200, 3A 120, 2A 60, 1A 20. Existing
        schedules and their seats are not changed.
      </p>

      <div className="admin-form">
        <label>
          Train
          <select value={trainId} onChange={(e) => setTrainId(e.target.value)} required>
            <option value="">Select train</option>
            {trains.map((t) => (
              <option key={t.id} value={t.id}>
                {t.trainNumber} - {t.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Start date
          <input
            type="date"
            min={todayString()}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />
        </label>

        <label>
          Number of days (1 to 60)
          <input
            type="number"
            min="1"
            max="60"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            required
          />
        </label>
      </div>

      {error && <p className="admin-error">{error}</p>}
      {notice && <p className="admin-notice">{notice}</p>}

      <button type="submit" className="booking-btn" disabled={submitting}>
        {submitting ? "Generating..." : "Generate schedules"}
      </button>
    </form>
  );
}

// ---------- Page ----------

function Admin() {
  const { user, token, loading } = useAuth();
  const [tab, setTab] = useState("Overview");

  if (loading) return <p className="admin-page">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;

  if (user.role !== "admin") {
    return (
      <section className="admin-page">
        <h2>Access denied</h2>
        <p>Only admins can open this page.</p>
      </section>
    );
  }

  return (
    <section className="admin-page">
      <h2>Admin Dashboard</h2>

      <div className="admin-tabs">
        {TABS.map((t) => (
          <button
            key={t}
            className={t === tab ? "admin-tab active" : "admin-tab"}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Overview" && <StatsTab token={token} />}
      {tab === "Stations" && <StationsTab token={token} />}
      {tab === "Trains" && <TrainsTab token={token} />}
      {tab === "Schedules" && <SchedulesTab token={token} />}
    </section>
  );
}

export default Admin;