import axios from "axios";

// Use environment variable if available; otherwise fall back to the production URL.
const BASE_URL = (process.env?.API_BASE_URL as string) || (process.env?.REACT_NATIVE_API_BASE_URL as string) || "https://urni-project-backend-44bx.onrender.com";

export const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Add request interceptor for debugging
api.interceptors.request.use(request => {
  console.log('Starting Request:', request.method?.toUpperCase(), request.url);
  console.log('Headers:', JSON.stringify(request.headers));
  return request;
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

// Get staff attendance records (for managers to view)
export const getStaffAttendance = (branchId?: string) =>
  api.get(branchId ? `/api/attendance/staff?branch=${branchId}` : "/api/attendance/staff");

// Branch endpoints
export const createBranch = (payload: any) => api.post("/api/branches", payload);
export const getBranches = () => api.get("/api/lookups/branches");
export const getBranchDetails = (id: string) => api.get(`/api/branches/${id}`);
export const getBranchEmployees = (id: string) => api.get(`/api/branches/${id}/employees`);
export const deleteBranch = (id: string) => api.delete(`/api/branches/${id}`);

// Department endpoints
export const getDepartments = () => api.get("/api/departments");
export const createDepartment = (payload: { name: string }) => api.post("/api/departments", payload);
export const getDepartmentDetails = (id: string) => api.get(`/api/departments/${id}`);
export const getDepartmentUsers = (departmentName: string) => api.get(`/api/lookups/users?department=${encodeURIComponent(departmentName)}`);
export const deleteDepartment = (id: string) => api.delete(`/api/departments/${id}`);

// User endpoints
export const getAllUsers = () => api.get("/api/lookups/users");
export const getCurrentUser = () => api.get("/api/lookups/users/me");
export const getUserById = (id: string) => api.get(`/api/lookups/users/${id}`);
export const createUser = (payload: Record<string, any>) => {
  const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjMwYmJkNDg5LTI1OTMtNDFkZS1iMmZmLTFlMDMxOWY2YWM4NyIsImlhdCI6MTc2MzYzNzYwNSwiZXhwIjoxNzY2MjI5NjA1fQ.6z2AeRgzOySTeoH9VLWhbT6dIW6v172OLxnMLHTEzXY";
  return api.post("/api/lookups/users", payload, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
};

// Ticket endpoints
export const createTicket = (payload: { title: string; description: string; priority?: string; category?: string; assignedTo?: string; target_user_id?: string; severity?: number; is_anonymous?: boolean }) =>
  api.post("/api/tickets", payload);
export const getAllTickets = () => api.get("/api/tickets");
export const getTicketById = (id: string) => api.get(`/api/tickets/${id}`);
export const updateTicketStatus = (id: string, status: string) =>
  api.patch(`/api/tickets/${id}/status`, { status });
export const assignTicket = (id: string, assigneeId: string) =>
  api.patch(`/api/tickets/${id}/assign`, { assigneeId });
export const acknowledgeTicket = (id: string) =>
  api.patch(`/api/tickets/${id}/acknowledge`);
export const contestTicket = (id: string, payload: { reason: string }) =>
  api.patch(`/api/tickets/${id}/contest`, payload);

// Message endpoints
export const sendMessage = (payload: { receiver_id: string; content: string }) =>
  api.post("/api/messages", payload);
export const getMyMessages = () => api.get("/api/messages");
export const getMessageDetails = (id: string) => api.get(`/api/messages/${id}`);
export const markMessageAsRead = (id: string) => api.patch(`/api/messages/${id}/read`);
export const createLeaveRequest = (payload: { type: string; reason: string; start_date: string; end_date: string }) =>
  api.post("/api/attendance/leave", payload);



export default api;
