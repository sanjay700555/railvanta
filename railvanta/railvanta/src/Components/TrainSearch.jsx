import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./TrainSearch.css";

function TrainSearch() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [journeyDate, setJourneyDate] = useState("");
  const navigate = useNavigate();

  function handleSearch(e) {
    e.preventDefault();

    // Source aur destination same nahi hone chahiye
    if (from.trim().toLowerCase() === to.trim().toLowerCase()) {
      alert("Source and destination cannot be same!");
      return;
    }

    navigate(
      `/trains?from=${encodeURIComponent(from.trim())}&to=${encodeURIComponent(to.trim())}&date=${journeyDate}`
    );
  }

  return (
    <div className="search-container">
      <h2>Find Your Train</h2>
      <p>Plan your journey with Railvanta</p>

      <form onSubmit={handleSearch}>
        <div className="search-fields">
          <div className="form-group">
            <label>From Station</label>
            <input
              type="text"
              placeholder="Enter source station"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>To Station</label>
            <input
              type="text"
              placeholder="Enter destination station"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Journey Date</label>
            <input
              type="date"
              value={journeyDate}
              min={new Date().toISOString().split("T")[0]}
              onChange={(e) => setJourneyDate(e.target.value)}
              required
            />
          </div>
        </div>

        <button type="submit" className="search-btn">
          Search Trains
        </button>
      </form>
    </div>
  );
}

export default TrainSearch;