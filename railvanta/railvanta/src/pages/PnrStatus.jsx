import { useState } from "react";
import { getPnrStatus } from "../services/api";
import "./Bookings.css";

function formatIsoDate(iso) {
  if (!iso) return "";
  const [year, month, day] = iso.slice(0, 10).split("-");
  return `${day}-${month}-${year}`;
}

function PnrStatus() {
  const [pnr, setPnr] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setResult(null);

    if (!/^\d{10}$/.test(pnr)) {
      setError("PNR must be a 10-digit number");
      return;
    }

    setSubmitting(true);

    try {
      const data = await getPnrStatus(pnr);
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="bookings-page">
      <h2>PNR Status</h2>

      <form className="pnr-form" onSubmit={handleSubmit}>
        <input
          type="text"
          inputMode="numeric"
          maxLength={10}
          placeholder="Enter 10-digit PNR"
          value={pnr}
          onChange={(e) => setPnr(e.target.value.replace(/\D/g, ""))}
          required
        />
        <button type="submit" className="booking-btn" disabled={submitting}>
          {submitting ? "Checking..." : "Check status"}
        </button>
      </form>

      {error && <p className="auth-error">{error}</p>}

      {result && (
        <div className="bookings-card">
          <div className="bookings-head">
            <strong>PNR {result.pnr}</strong>
            <span className={`status-badge status-${result.status.toLowerCase()}`}>
              {result.status}
            </span>
          </div>

          <p>
            {result.train
              ? `${result.train.name} (${result.train.number})`
              : "Train unavailable"}{" "}
            | Class {result.classType}
          </p>
          <p>
            {result.from.name} ({result.from.code}) to {result.to.name} ({result.to.code})
          </p>
          <p>Journey date: {formatIsoDate(result.journeyDate)}</p>
          <p>Passengers: {result.passengerCount}</p>
        </div>
      )}
    </section>
  );
}

export default PnrStatus;