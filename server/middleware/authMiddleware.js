import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Login zaroori: token check karta hai
export const protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
      return res.status(401).json({ message: "first login " });
    }

    const token = header.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id).select("-passwordHash");
    if (!user) {
      return res.status(401).json({ message: "User is not found" });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ message: "The token is invalid or has expired" });
  }
};

// Sirf admin ke liye (protect ke baad lagana hai)
export const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === "admin") {
    return next();
  }
  res.status(403).json({ message: "Only an admin can do this" });
};