import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { cancelBooking, getMyBookings } from "../services/api";
import { useAuth } from "../context/AuthContext";
import "./Bookings.css";

// "2026-12-05T00:00:00.000Z" -> "05-12-2026"
function formatIsoDate(iso) {
  if (!iso) return "";
  const [year, month, day] = iso.slice(0, 10).split("-");
  return `${day}-${month}-${year}`;
}

function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function MyBookings() {
  const { user, token, loading } = useAuth();

  const [bookings, setBookings] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    if (!token) return;

    let ignore = false;

    getMyBookings(token)
      .then((data) => {
        if (!ignore) setBookings(data.bookings);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      })
      .finally(() => {
        if (!ignore) setListLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [token]);

  async function handleCancel(booking) {
    if (!window.confirm(`Cancel booking ${booking.pnr}?`)) return;

    setError("");
    setNotice("");
    setCancellingId(booking.id);

    try {
      const data = await cancelBooking(token, booking.id);

      setBookings((list) =>
        list.map((b) => (b.id === booking.id ? { ...b, status: "CANCELLED" } : b))
      );
      setNotice(`Booking ${booking.pnr} cancelled. ${data.seatsReleased} seat(s) released.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setCancellingId(null);
    }
  }

  if (loading) return <p className="bookings-page">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;

  const today = todayString();

  return (
    <section className="bookings-page">
      <h2>My Bookings</h2>

      {listLoading && <p>Loading your bookings...</p>}
      {error && <p className="auth-error">{error}</p>}
      {notice && <p className="bookings-notice">{notice}</p>}

      {!listLoading && bookings.length === 0 && !error && (
        <p>
          You have no bookings yet. <Link to="/trains">Search trains</Link>
        </p>
      )}

      {bookings.map((b) => {
        const journeyPassed = b.journeyDate && b.journeyDate.slice(0, 10) < today;
        const canCancel = b.status === "CONFIRMED" && !journeyPassed;

        return (
          <div key={b.id} className="bookings-card">
            <div className="bookings-head">
              <strong>PNR {b.pnr}</strong>
              <span className={`status-badge status-${b.status.toLowerCase()}`}>
                {b.status}
              </span>
            </div>

            <p>
              {b.train ? `${b.train.name} (${b.train.number})` : "Train unavailable"} | Class{" "}
              {b.classType}
            </p>
            <p>
              {b.from.name} ({b.from.code}) to {b.to.name} ({b.to.code})
            </p>
            <p>Journey date: {formatIsoDate(b.journeyDate)}</p>

            <ul>
              {b.passengers.map((p, i) => (
                <li key={i}>
                  {p.name}, {p.age}, {p.gender}
                </li>
              ))}
            </ul>

            <p className="bookings-fare">Total fare: ₹{b.totalFare}</p>

            {canCancel && (
              <button
                className="cancel-btn"
                onClick={() => handleCancel(b)}
                disabled={cancellingId === b.id}
              >
                {cancellingId === b.id ? "Cancelling..." : "Cancel booking"}
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}

export default MyBookings;