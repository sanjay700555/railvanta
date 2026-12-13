import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    pnr: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    schedule: { type: mongoose.Schema.Types.ObjectId, ref: "Schedule", required: true },
    fromStation: { type: mongoose.Schema.Types.ObjectId, ref: "Station", required: true },
    toStation: { type: mongoose.Schema.Types.ObjectId, ref: "Station", required: true },
    passengers: [
      {
        name: { type: String, required: true },
        age: { type: Number, required: true, min: 1, max: 120 },
        gender: { type: String, enum: ["Male", "Female", "Other"], required: true },
      },
    ],
    totalFare: { type: Number, required: true },
    status: { type: String, enum: ["CONFIRMED", "CANCELLED"], default: "CONFIRMED" },
  },
  { timestamps: true }
);

export default mongoose.model("Booking", bookingSchema);