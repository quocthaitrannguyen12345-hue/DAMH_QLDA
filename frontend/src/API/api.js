// api
import axios from "axios";

const backendHost =
  typeof window !== "undefined" && window.location.hostname
    ? window.location.hostname
    : "localhost";

const api = axios.create({
  // baseURL: "https://threeyoga.vn/backend/controllers/",
  baseURL: `http://${backendHost}/backend/controllers/`,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: false,
});

// API instance for /backend/api/ folder (MoMo, etc)
export const apiGateway = axios.create({
  // baseURL: "https://threeyoga.vn/backend/api/",
  baseURL: `http://${backendHost}/backend/api/`,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: false,
});

export default api;