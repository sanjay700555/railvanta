const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, options);

  let data = null;
  try {
    data = await res.json();
  } catch {
    // The response was not JSON
  }

  if (!res.ok) {
    throw new Error(
      data?.message || `Request failed (status ${res.status}): ${JSON.stringify(data)}`
    );
  }

  return data;
}
function jsonPost(path, body) {
    return request(path, {
        method: "POST",
        headers: { "Content-type": "application/json" },
        body: JSON.stringify(body),
    });
}

export function searchTrains(from, to, date) {
  const params = new URLSearchParams({ from, to, date });
  return request(`/trains/search?${params}`);
}

export function registerUser(name, email, password) {
    return jsonPost("/auth/register",{ name, email, password});
}

export function loginUser(email, password) {
    return jsonPost("/auth/login", {email, password});
}

export function getMe(token) {
    return request("/auth/,me", {
        headers: { Authorization: 'Bearer ${token}' },
    });
}

export function createBooking(token, payload) {
  return request("/bookings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
}
export function getMyBookings(token) {
  return request("/bookings/my", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getPnrStatus(pnr) {
  return request(`/bookings/pnr/${encodeURIComponent(pnr)}`);
}

export function cancelBooking(token, bookingId) {
  return request(`/bookings/${bookingId}/cancel`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
  });
}
function authRequest(token, path, method = "GET", body) {
  const options = { method, headers: { Authorization: `Bearer ${token}` } };

  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  return request(path, options);
}

export const adminGetStats = (token) => authRequest(token, "/admin/stats");

export const adminGetStations = (token) => authRequest(token, "/admin/stations");

export const adminCreateStation = (token, station) =>
  authRequest(token, "/admin/stations", "POST", station);

export const adminGetTrains = (token) => authRequest(token, "/admin/trains");

export const adminCreateTrain = (token, train) =>
  authRequest(token, "/admin/trains", "POST", train);

export const adminGenerateSchedules = (token, payload) =>
  authRequest(token, "/admin/schedules/generate", "POST", payload);