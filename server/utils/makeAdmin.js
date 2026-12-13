import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import User from "../models/User.js";

dotenv.config();

const email = process.argv[2];

const run = async () => {
  try {
    if (!email) {
      console.log("Usage: node utils/makeAdmin.js your-email@example.com");
      process.exit(1);
    }

    await connectDB();

    const user = await User.findOneAndUpdate(
      { email: email.trim().toLowerCase() },
      { role: "admin" },
      { returnDocument: "after" }
    );

    if (!user) {
      console.log("No user found with that email");
    } else {
      console.log(`${user.email} is now an admin`);
    }

    await mongoose.connection.close();
    process.exit(user ? 0 : 1);
  } catch (error) {
    console.error("Make admin failed:", error.message);
    process.exit(1);
  }
};

run();