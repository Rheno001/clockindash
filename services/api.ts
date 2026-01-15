/** API Service updated with Leave Management endpoints */
import axios from "axios";

// Use environment variable if available; otherwise fall back to the production URL.
const PRIMARY_URL = "https://urni-project-backend-44bx.onrender.com";
const SECONDARY_URL = "https://urni-project-backend.onrender.com";

const BASE_URL = (process.env?.API_BASE_URL as string) || (process.env?.REACT_NATIVE_API_BASE_URL as string) || PRIMARY_URL;

export const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000, // Increase timeout for Render cold starts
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
// Get staff attendance records (for managers/CEO to view - uses Daily Metrics)
export const getStaffAttendance = (branchId?: string) =>
  api.get(branchId ? `/api/attendance/metrics/daily?branchId=${branchId}&limit=100` : "/api/attendance/metrics/daily?limit=100");

// Get attendance statuses lookup
export const getAttendanceStatuses = () => api.get("/api/lookups/attendance-statuses");

// Get attendance statistics (for CEO/ME_QC)
export const getAttendanceStats = (params?: { period?: 'day' | 'week' | 'month'; date?: string }) =>
  api.get("/api/attendance/metrics", { params }); // Fixed endpoint for Admin/Manager stats

// Get logged-in user's attendance metrics
export const getMyAttendanceMetrics = (params?: { period?: string; startDate?: string; endDate?: string }) =>
  api.get("/api/attendance/my-metrics", { params });

// Admin: Get Aggregated Metrics (Daily, Weekly, Monthly)
export const getDailyAttendanceMetrics = (params?: { date?: string; branchId?: string; departmentId?: string; page?: string; limit?: string }) =>
  api.get("/api/attendance/metrics/daily", { params });

export const getWeeklyAttendanceMetrics = (params?: { weekStart?: string; branchId?: string; departmentId?: string; page?: string; limit?: string }) =>
  api.get("/api/attendance/metrics/weekly", { params });

export const getMonthlyAttendanceMetrics = (params?: { year?: string; month?: string; branchId?: string; departmentId?: string; page?: string; limit?: string }) =>
  api.get("/api/attendance/metrics/monthly", { params });

// Branch endpoints
export const createBranch = (payload: any) => api.post("/api/branches", payload);
export const getBranches = () => api.get("/api/lookups/branches");
// Optimized endpoint for mobile caching - returns all branches with GPS data for geofencing
export const getBranchLocations = () => api.get("/api/lookups/branches/locations");
export const getBranchDetails = (id: string, params?: { limit?: number; page?: number }) => api.get(`/api/branches/${id}`, { params });

export const deleteBranch = (id: string) => api.delete(`/api/branches/${id}`);
export const updateBranch = (id: string, payload: { name?: string; location_city?: string; address?: string; gps_lat?: string; gps_long?: string; radius_meters?: number }) =>
  api.patch(`/api/branches/${id}`, payload);

// Department endpoints
export const getDepartments = () => api.get("/api/departments");
export const createDepartment = (payload: { name: string }) => api.post("/api/departments", payload);
export const getDepartmentDetails = (id: string) => api.get(`/api/departments/${id}`);
export const getDepartmentUsers = (departmentName: string) => api.get(`/api/lookups/users?department=${encodeURIComponent(departmentName)}`);
export const deleteDepartment = (id: string) => api.delete(`/api/departments/${id}`);
// Set department head
export const setDepartmentHead = (payload: { department_id: string; user_id: string }, token?: string) => {
  const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
  // Backend requires PATCH and camelCase keys for this endpoint
  return api.patch("/api/departments/set-head", {
    departmentId: payload.department_id,
    userId: payload.user_id
  }, config);
};

// Remove department head - added/updated to fix undefined error
export const removeDepartmentHead = (payload: { departmentId: string; userId: string }, token?: string) => {
  const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
  // Backend requires PATCH for this endpoint
  return api.patch("/api/departments/remove-user", payload, config);
};

// User endpoints
export const getAllUsers = () => api.get("/api/lookups/users");
export const getCurrentUser = () => api.get("/api/lookups/users/me");
export const getUserById = (id: string) => api.get(`/api/lookups/users/${id}`);
export const createUser = (payload: Record<string, any>) => {
  const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjJkNzhiODYwLTllYjctNDMzNi1hMjMxLWYxNTBkMzdkMWNiNCIsImlhdCI6MTc2NzgxNjUwOSwiZXhwIjoxNzcwNDA4NTA5fQ.5lFTTFmJwUEM2fKe4fviYPeqHZza9lASUhkM9PW847k";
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
  api.put(`/api/tickets/${id}/respond`, { action: 'ACKNOWLEDGE' });
export const contestTicket = (id: string, payload: { reason: string }) =>
  api.put(`/api/tickets/${id}/respond`, { action: 'CONTEST', contest_note: payload.reason });

export const respondToTicket = (id: string, payload: { status: 'ACKNOWLEDGED' | 'CONTESTED' | 'RESOLVED' | 'VOIDED'; contest_note?: string }) => {
  let action = 'ACKNOWLEDGE';
  if (payload.status === 'CONTESTED') action = 'CONTEST';
  else if (payload.status === 'RESOLVED') action = 'RESOLVE';
  else if (payload.status === 'VOIDED') action = 'VOID';

  return api.put(`/api/tickets/${id}/respond`, {
    action,
    contest_note: payload.contest_note
  });
};

// Message endpoints
export const sendMessage = (payload: { receiver_id: string; content: string }) =>
  api.post("/api/messages", payload);
export const getMyMessages = () => api.get("/api/messages");
export const getInboxMessages = () => api.get("/api/messages/inbox");
export const getConversationMessages = (userId: string) => api.get(`/api/messages/history/${userId}`);
export const getMessageDetails = (id: string) => api.get(`/api/messages/${id}`);
export const markMessageAsRead = (id: string) => api.patch(`/api/messages/${id}/read`);
export const createLeaveRequest = (payload: { type: string; reason: string; start_date: string; end_date: string }) =>
  api.post("/api/leave", payload);

export const getMyLeaveRequests = (params?: { page?: number; limit?: number }) => api.get("/api/leave", { params });

export const getPendingLeaveRequests = () => api.get("/api/leave/pending");

export const respondToLeaveRequest = (requestId: string, payload: { action: 'APPROVE' | 'REJECT'; comment?: string }) =>
  api.post(`/api/leave/${requestId}/respond`, payload);

export default api;
