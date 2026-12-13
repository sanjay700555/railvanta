import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import TrainSearch from "../Components/TrainSearch";
import { useAuth } from "../context/AuthContext";
import { searchTrains } from "../services/api";

function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-");
  return `${day}-${month}-${year}`;
}

function Trains() {
  const [params] = useSearchParams();
  const from = params.get("from") || "";
  const to = params.get("to") || "";
  const date = params.get("date") || "";
  const navigate = useNavigate();
const { user } = useAuth();

function handleBook(train, cls) {
  if (!user) {
    navigate("/login");
    return;
  }

  navigate("/book", {
    state: {
      scheduleId: cls.scheduleId,
      fromCode: train.from.code,
      toCode: train.to.code,
      fromName: train.from.name,
      toName: train.to.name,
      trainName: train.name,
      trainNumber: train.trainNumber,
      classType: cls.classType,
      fare: cls.fare,
      availableSeats: cls.availableSeats,
      date,
    },
  });
}

  const [trains, setTrains] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!from || !to || !date) return;

    let ignore = false;
    setLoading(true);
    setError("");

    searchTrains(from, to, date)
      .then((data) => {
        if (!ignore) setTrains(data.trains);
      })
      .catch((err) => {
        if (!ignore) {
          setError(err.message);
          setTrains([]);
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [from, to, date]);

  // Navbar se seedha /trains khola, search nahi kiya
  if (!from || !to || !date) {
    return (
      <section className="trains-page">
        <h2>Find Trains</h2>
        <TrainSearch />
      </section>
    );
  }

  return (
    <section className="trains-page">
      <h2>
        {from} → {to} | {formatDate(date)}
      </h2>

      {loading && <p>Searching for Trains ...</p>}

      {error && <p className="auth-error">{error}</p>}

      {!loading && !error && trains.length === 0 && (
        <p>No trains found for this route and date .</p>
      )}

      {trains.map((t) => (
        <div key={t.trainId} className="train-card">
          <h3>
            {t.name} ({t.trainNumber})
          </h3>

          <p>
            {t.from.name} ({t.from.code}) {t.from.departure} → {t.to.name} (
            {t.to.code}) {t.to.arrival}
          </p>
          <p>Distance: {t.distanceKm} km</p>

          <div className="class-list">
            {t.classes.map((c) => (
              <div key={c.scheduleId} className="class-row">
                <strong>{c.classType}</strong>
                <span>₹{c.fare}</span>
                <span className={c.availableSeats > 0 ? "seats-ok" : "seats-full"}>
                  {c.availableSeats > 0 ? `${c.availableSeats} seats` : "Full"}
                </span>
                <button
                  className="book-btn"
                  disabled={c.availableSeats === 0}
                  onClick={() => handleBook(t,c)}
                >
                  Book
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

export default Trains;