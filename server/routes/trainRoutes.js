import express from "express";
import { searchTrains } from "../controllers/trainControllers.js";

const router=express.Router();

router.get("/search",searchTrains);

export default router;