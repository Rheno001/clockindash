## Staff Details 500 Error - Debugging Guide

### Issue
Getting a 500 Internal Server Error when trying to view staff details.

### Changes Made

#### 1. Backend - Added Logging to `attendance.controller.ts`
- Added console.log statements to track request flow
- Enhanced error handling with detailed error messages
- Logs will show:
  - Request parameters received
  - Number of attendance records found
  - Full error stack trace if something fails

#### 2. Frontend - Enhanced Error Logging in `staff-details/[id].tsx`
- Added detailed error logging to capture:
  - Error message
  - Response data from backend
  - HTTP status code
  - Request configuration
- User will now see the specific error message from backend

#### 3. Fixed Permission Issues
- Added `ADMIN` role to attendance metrics endpoints in `attendance.route.ts`
- Fixed User interface to use `id` instead of `_id` in `Staff.tsx`

### How to Debug

1. **Check Backend Logs**
   - Look for `[getAttendanceMetrics]` log messages
   - Check if the backend is receiving the request
   - Look for any error stack traces

2. **Check Frontend Logs**
   - Open React Native debugger
   - Look for "Staff details fetch error" messages
   - Check the "Error details" object for specific information

3. **Restart Backend Server**
   ```bash
   cd urni_schedule
   npm run dev
   ```

4. **Test the Endpoint Directly**
   You can test the attendance metrics endpoint directly:
   ```bash
   # Replace YOUR_TOKEN and USER_ID with actual values
   curl -H "Authorization: Bearer YOUR_TOKEN" \
        "http://localhost:5000/api/attendance/metrics?userId=USER_ID&period=90"
   ```

### Common Causes of 500 Errors

1. **Database Connection Issues**
   - Check if PostgreSQL is running
   - Verify database credentials in `.env`

2. **Missing Relations**
   - The query tries to load `user`, `branch`, and `user.department` relations
   - If any of these are null or missing, it could cause issues

3. **Data Type Mismatches**
   - The `period` parameter is parsed as an integer
   - The `userId` should be a valid UUID

4. **Backend Not Running**
   - Make sure the backend server is running on the expected port
   - Check if it's using the latest code (restart if needed)

### Next Steps

1. **Restart the backend server** to pick up the new logging
2. **Try accessing staff details again** from the app
3. **Check the backend console** for the detailed logs
4. **Share the error message** from the logs so we can identify the exact issue
