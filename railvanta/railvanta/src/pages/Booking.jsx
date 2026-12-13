import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { createBooking } from "../services/api";
import { useAuth } from "../context/AuthContext";
import "./Booking.css";

const MAX_PASSENGERS = 6;

function emptyPassenger() {
  return { name: "", age: "", gender: "Male" };
}

function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-");
  return `${day}-${month}-${year}`;
}

function Booking() {
  const { state } = useLocation();
  const { user, token, loading } = useAuth();
  const navigate = useNavigate();

  const [passengers, setPassengers] = useState([emptyPassenger()]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [booking, setBooking] = useState(null);

  // Opened directly (or refreshed) without choosing a train
  if (!state) return <Navigate to="/trains" replace />;
  if (loading) return <p className="booking-page">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;

  const maxPassengers = Math.min(MAX_PASSENGERS, state.availableSeats);
  const totalFare = state.fare * passengers.length;

  function updatePassenger(index, field, value) {
    setPassengers((list) =>
      list.map((p, i) => (i === index ? { ...p, [field]: value } : p))
    );
  }

  function addPassenger() {
    setPassengers((list) =>
      list.length < maxPassengers ? [...list, emptyPassenger()] : list
    );
  }

  function removePassenger(index) {
    setPassengers((list) => list.filter((_, i) => i !== index));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const data = await createBooking(token, {
        scheduleId: state.scheduleId,
        fromCode: state.fromCode,
        toCode: state.toCode,
        passengers: passengers.map((p) => ({
          name: p.name.trim(),
          age: Number(p.age),
          gender: p.gender,
        })),
      });

      setBooking(data.booking);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  // ---------- Confirmation screen ----------
  if (booking) {
    return (
      <section className="booking-page">
        <div className="booking-card">
          <h2>Booking Confirmed</h2>

          <p className="pnr-box">
            PNR: <strong>{booking.pnr}</strong>
          </p>

          <p>
            {booking.train.name} ({booking.train.number}) | Class {booking.classType}
          </p>
          <p>
            {booking.from.name} ({booking.from.code}) to {booking.to.name} (
            {booking.to.code})
          </p>
          <p>Journey date: {formatDate(state.date)}</p>

          <h3>Passengers</h3>
          <ul>
            {booking.passengers.map((p, i) => (
              <li key={i}>
                {p.name}, {p.age}, {p.gender}
              </li>
            ))}
          </ul>

          <p className="booking-total">Total fare: ₹{booking.totalFare}</p>

          <div className="booking-actions">
            <button className="booking-btn" onClick={() => navigate("/")}>
              Back to Home
            </button>
            <Link to="/trains">Search more trains</Link>
          </div>
        </div>
      </section>
    );
  }

  // ---------- Passenger form ----------
  return (
    <section className="booking-page">
      <div className="booking-card">
        <h2>
          {state.trainName} ({state.trainNumber})
        </h2>
        <p>
          {state.fromName} ({state.fromCode}) to {state.toName} ({state.toCode})
        </p>
        <p>
          Journey date: {formatDate(state.date)} | Class {state.classType}
        </p>
        <p>
          Fare per passenger: ₹{state.fare} | Seats left: {state.availableSeats}
        </p>
      </div>

      <form className="booking-card" onSubmit={handleSubmit}>
        <h3>Passenger details</h3>

        {passengers.map((p, index) => (
          <div key={index} className="passenger-row">
            <label>
              Name
              <input
                type="text"
                placeholder="Full name"
                maxLength={60}
                value={p.name}
                onChange={(e) => updatePassenger(index, "name", e.target.value)}
                required
              />
            </label>

            <label>
              Age
              <input
                type="number"
                min="1"
                max="120"
                placeholder="Age"
                value={p.age}
                onChange={(e) => updatePassenger(index, "age", e.target.value)}
                required
              />
            </label>

            <label>
              Gender
              <select
                value={p.gender}
                onChange={(e) => updatePassenger(index, "gender", e.target.value)}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </label>

            {passengers.length > 1 && (
              <button
                type="button"
                className="link-btn"
                onClick={() => removePassenger(index)}
              >
                Remove
              </button>
            )}
          </div>
        ))}

        <button
          type="button"
          className="link-btn"
          onClick={addPassenger}
          disabled={passengers.length >= maxPassengers}
        >
          + Add passenger
        </button>
        <p className="booking-hint">You can book up to {maxPassengers} passengers.</p>

        <p className="booking-total">Total fare: ₹{totalFare}</p>

        {error && <p className="auth-error">{error}</p>}

        <button type="submit" className="booking-btn" disabled={submitting}>
          {submitting ? "Booking..." : "Confirm Booking"}
        </button>
      </form>
    </section>
  );
}

export default Booking;