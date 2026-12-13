import mongoose from 'mongoose';

const trainSchema = new mongoose.Schema({
      trainNumber: { type: String, required: true, unique: true },

      name: { type: String, required: true, trim: true },

      route: [{
            station: { type: mongoose.Schema.Types.ObjectId, ref: "Station", required: true },
            arrival: String,
            departure: String,
            distanceKm: { type: Number, required: true },
      },],

      classes: [
            {
                  type: { type: String, enum: ["SL", "3A", "2A", "1A"], required: true },
                  farePerKm: { type: Number, required: true },
            },
      ],

});

export default mongoose.model("Train", trainSchema);