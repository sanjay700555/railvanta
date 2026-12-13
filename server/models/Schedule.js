import mongoose from "mongoose";

const scheduleSchema = new mongoose.Schema({
  train: { type: mongoose.Schema.Types.ObjectId, ref: "Train", required: true },
  journeyDate: { type: Date, required: true },
  classType: { type: String, enum: ["SL", "3A", "2A", "1A"], required: true },
  totalSeats: { type: Number, required: true },
  availableSeats: { type: Number, required: true, min: 0 },
});

// Ek train, ek date, ek class ka sirf ek schedule ho sakta hai
scheduleSchema.index({ train: 1, journeyDate: 1, classType: 1 }, { unique: true });

export default mongoose.model("Schedule", scheduleSchema);