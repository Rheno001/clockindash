# Role-Based Access Control Implementation Summary

## Overview
This document summarizes the changes made to implement role-based access control for GENERAL_STAFF users in the URNI application.

## Changes Made

### 1. Tab Navigation (_layout.tsx)
**File:** `app/(tabs)/_layout.tsx`

**Changes:**
- Added `useAuth` hook to access user role
- Implemented conditional rendering for the "Onboard staff" (Registration) tab
- GENERAL_STAFF users will NOT see the Registration tab in the bottom navigation
- Only users with roles: CEO, ME_QC, or ADMIN can access the Registration tab

**Code:**
```typescript
const { userRole } = useAuth();
const isAdmin = userRole && ['CEO', 'ME_QC', 'ADMIN'].includes(userRole);

// In Registration tab options:
href: isAdmin ? undefined : null,
```

### 2. Dashboard Quick Access (Dashboard.tsx)
**File:** `app/(tabs)/Dashboard.tsx`

**Changes:**
- The Dashboard already has role-based access control for admin features
- "Department Control" and "Branch Management" options are only visible to users with roles: CEO, ME_QC, or ADMIN
- GENERAL_STAFF users will NOT see these options

**Existing Code:**
```typescript
const isAdmin = userRole && ['CEO', 'ME_QC', 'ADMIN'].includes(userRole);

{isAdmin && (
  <>
    <TouchableOpacity onPress={() => router.push("/manage-departments")}>
      <Text>Department Control</Text>
    </TouchableOpacity>
    <TouchableOpacity onPress={() => router.push("/create-branch")}>
      <Text>Branch Management</Text>
    </TouchableOpacity>
  </>
)}
```

### 3. User ID Storage and Retrieval (auth.ts)
**File:** `app/services/auth.ts`

**Changes:**
- Added `saveUserId()` function to store user ID in secure storage
- Added `getUserId()` function to retrieve user ID from secure storage
- Updated `removeToken()` to also clear user ID on logout
- User ID is stored alongside the authentication token and user role

**New Functions:**
```typescript
export async function saveUserId(userId: string)
export async function getUserId(): Promise<string | null>
```

### 4. Login Process (Login.tsx)
**File:** `app/(tabs)/Login.tsx`

**Changes:**
- Updated login handler to extract and save user ID from login response
- User ID is saved to secure storage after successful login
- The ID can be either `user.id` or `user._id` depending on API response structure

**Code:**
```typescript
const userId = user.id || user._id;
if (userId) {
  await saveUserId(userId);
}
```

### 5. Dashboard User ID Display (Dashboard.tsx)
**File:** `app/(tabs)/Dashboard.tsx`

**Changes:**
- Added `userId` state to track the current user's ID
- User ID is loaded from secure storage on component mount
- User ID is displayed in the Dashboard header for verification
- Added console logging for debugging: `console.log("Loaded User ID:", id)`

**Display:**
```typescript
{userId && (
  <Text style={styles.userIdText}>ID: {userId}</Text>
)}
```

## User Experience for GENERAL_STAFF

### What GENERAL_STAFF Users CAN See:
1. ✅ Dashboard tab
2. ✅ Staff tab
3. ✅ Clock In/Clock Out functionality
4. ✅ Ticket Management
5. ✅ My Reports
6. ✅ Their own user ID in the Dashboard header

### What GENERAL_STAFF Users CANNOT See:
1. ❌ "Onboard staff" tab in bottom navigation
2. ❌ "Department Control" option in Dashboard
3. ❌ "Branch Management" option in Dashboard
4. ❌ "Add Staff" button in Staff screen (already implemented)

## Clock-In Functionality

### Current Implementation:
- Clock-in uses the JWT token for authentication
- The backend extracts the user ID from the token
- Location data (latitude/longitude) is sent with the request

### User ID Usage:
- The user ID `92633547-1739-41b5-a16d-ae3b5f38ff5` will be automatically used when that user logs in
- The ID is stored in secure storage and retrieved when needed
- The ID is displayed in the Dashboard header for verification

### API Endpoint:
```
POST /api/attendance/clock-in
Headers: Authorization: Bearer <token>
Body: { lat: <latitude>, long: <longitude> }
```

## Testing Instructions

### To Test GENERAL_STAFF Access:
1. Login with a GENERAL_STAFF user account
2. Verify the bottom navigation does NOT show "Onboard staff" tab
3. Navigate to Dashboard
4. Verify "Department Control" and "Branch Management" are NOT visible
5. Check that the user ID is displayed in the Dashboard header
6. Test clock-in functionality - it should work normally

### To Test Admin Access:
1. Login with CEO, ME_QC, or ADMIN account
2. Verify all tabs are visible including "Onboard staff"
3. Navigate to Dashboard
4. Verify "Department Control" and "Branch Management" ARE visible
5. All features should be accessible

## Security Notes

1. **Client-Side Protection:** Tab visibility and UI elements are hidden based on role
2. **Server-Side Protection:** The Registration page has server-side role checks in the component
3. **Token-Based Auth:** All API calls use JWT tokens for authentication
4. **Secure Storage:** User ID, role, and token are stored in device secure storage

## Files Modified

1. `app/(tabs)/_layout.tsx` - Tab navigation with role-based visibility
2. `app/services/auth.ts` - User ID storage functions
3. `app/(tabs)/Login.tsx` - Save user ID on login
4. `app/(tabs)/Dashboard.tsx` - Display user ID and existing role checks

## Next Steps (If Needed)

If the backend requires the user ID to be explicitly sent in the clock-in request:
1. Update the `clockIn` API function to accept a `userId` parameter
2. Modify the Dashboard to pass the userId when calling clockIn
3. Update the API endpoint to send userId in the request body

Example:
```typescript
// In api.ts
export const clockIn = (location?: { latitude: number; longitude: number }, userId?: string) =>
  api.post("/api/attendance/clock-in", { 
    lat: location?.latitude, 
    long: location?.longitude,
    user_id: userId 
  });

// In Dashboard.tsx
await clockIn({ latitude: location.coords.latitude, longitude: location.coords.longitude }, userId);
```
