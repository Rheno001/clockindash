import axios from "axios";

// Use environment variable if available; otherwise fall back to the production URL.
const BASE_URL = (process.env?.API_BASE_URL as string) || (process.env?.REACT_NATIVE_API_BASE_URL as string) || "https://urni-project-backend.onrender.com";

export const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export const setAuthToken = (token?: string | null) => {
  if (token) {
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common["Authorization"];
  }
};

export const clearAuthToken = () => setAuthToken(null);

// Auth endpoints
export const register = (payload: Record<string, any>) => api.post("/api/auth/register", payload);
export const login = (payload: Record<string, any>) => api.post("/api/auth/login", payload);

// Attendance endpoints
export const clockIn = (location?: { latitude: number; longitude: number }) =>
  api.post("/api/attendance/clock-in", location ? { lat: location.latitude, long: location.longitude } : {});

export const clockOut = (location?: { latitude: number; longitude: number }) =>
  api.post("/api/attendance/clock-out", location ? { lat: location.latitude, long: location.longitude } : {});

export const getAttendanceStatus = () => api.get("/api/attendance/status");

// Branch endpoints
export const createBranch = (payload: any) => api.post("/api/branches", payload);
export const getBranches = () => api.get("/api/branches");
export const getBranchDetails = (id: string) => api.get(`/api/branches/${id}`);
export const getBranchEmployees = (id: string) => api.get(`/api/branches/${id}/employees`);
export const deleteBranch = (id: string) => api.delete(`/api/branches/${id}`);

// Department endpoints
export const getDepartments = () => api.get("/api/departments");
export const createDepartment = (payload: { name: string }) => api.post("/api/departments", payload);

export default api;

