/** API Service updated with Appraisal endpoints - 2026-01-22 */
import axios from "axios";

// Use environment variable if available; otherwise fall back to the production URL.
const PRIMARY_URL = "https://urni-project-backend-44bx.onrender.com";
const LOCAL_URL = "http://192.168.1.100:5500"; // Typical local IP, change as needed

export const BASE_URL = (process.env?.API_BASE_URL as string) || (process.env?.REACT_NATIVE_API_BASE_URL as string) || PRIMARY_URL;

console.log('--- API CONFIGURATION ---');
console.log('Target BASE_URL:', BASE_URL);

/**
 * Helper to ensure image URLs are absolute and use the correct base URL
 */
export const getImageUrl = (url?: string | null) => {
  if (!url || typeof url !== 'string') return null;

  const trimmedUrl = url.trim();
  if (!trimmedUrl) return null;

  // If it's already a full http URL, return it
  if (trimmedUrl.startsWith('http')) {
    return trimmedUrl;
  }

  // Ensure we don't have leading slashes that cause issues with template literals
  const cleanPath = trimmedUrl.startsWith('/') ? trimmedUrl.slice(1) : trimmedUrl;

  // Final composite URL
  const finalUrl = `${BASE_URL.replace(/\/$/, '')}/${cleanPath}`;

  // Log only profile/upload related URLs
  if (cleanPath.includes('profiles') || cleanPath.includes('uploads')) {
    console.log(`[getImageUrl] Resolved: ${trimmedUrl} -> ${finalUrl}`);
  }

  return finalUrl;
};

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000, // 1 minute for image uploads
});

// Add request interceptor for debugging
api.interceptors.request.use(request => {
  console.log(`[API Request] ${request.method?.toUpperCase()} ${request.url}`);
  if (request.data instanceof FormData) {
    console.log('[API Request] Sending FormData payload');
  }
  return request;
}, error => {
  console.error('[API Request Error]', error);
  return Promise.reject(error);
});

// Appraisal / Daily Log endpoints
export const submitDailyLog = (payload: { achievements: string; challenges: string; date?: string }) =>
  api.post("/api/appraisals", payload);

export const getMonthlyAppraisals = (params: { userId?: string; month: number; year: number }) =>
  api.get("/api/appraisals/monthly", { params });

export const getStaffAppraisals = (params: { month: number; year: number }) =>
  api.get("/api/appraisals/staff", { params });

// Add response interceptor for debugging
api.interceptors.response.use(response => {
  console.log(`[API Response] ${response.status} from ${response.config.url}`);
  return response;
}, error => {
  if (error.response) {
    console.error(`[API Response Error] ${error.response.status}:`, error.response.data);
  } else if (error.request) {
    console.error('[API No Response]', error.request);
  } else {
    console.error('[API Error Message]', error.message);
  }
  return Promise.reject(error);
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
// Auth endpoints
export const register = (payload: any) => {
  if (payload instanceof FormData) {
    return api.post("/api/auth/register", payload, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      transformRequest: (data) => data,
    });
  }
  return api.post("/api/auth/register", payload);
};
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
export const getAttendanceStats = (params?: { period?: string; date?: string; userId?: string; branchId?: string; departmentId?: string }) =>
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

// Add user to department
export const addDepartmentUser = (payload: { departmentId: string; userId: string }, token?: string) => {
  const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
  return api.patch("/api/departments/add-user", payload, config);
};

// Remove user from department
export const removeDepartmentUser = (payload: { departmentId: string; userId: string }, token?: string) => {
  const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
  return api.patch("/api/departments/remove-user", payload, config);
};

// Remove department head - legacy support alias
export const removeDepartmentHead = (payload: { departmentId: string; userId: string }, token?: string) => {
  return removeDepartmentUser(payload, token);
};

// User endpoints
export const getAllUsers = () => api.get("/api/lookups/users");
export const getCurrentUser = () => api.get("/api/lookups/users/me");
export const getUserById = (id: string) => api.get(`/api/lookups/users/${id}`);
export const createUser = (payload: Record<string, any>) => {
  return api.post("/api/lookups/users", payload);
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

export const getUserLeaveRequests = (userId: string, params?: { page?: number; limit?: number }) =>
  api.get(`/api/leave/user/${userId}`, { params });

export const getPendingLeaveRequests = () => api.get("/api/leave/pending");

export const respondToLeaveRequest = (requestId: string, payload: { action: 'APPROVE' | 'REJECT'; comment?: string }) =>
  api.post(`/api/leave/${requestId}/respond`, payload);



export default api;
