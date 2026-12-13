import { randomInt } from "crypto";

// Returns a random 10-digit PNR
export function generatePnr() {
  return String(randomInt(1000000000, 10000000000));
}