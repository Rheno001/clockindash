# Account Page & Role-Based Tab Navigation

## Overview
Implemented a comprehensive Account/Profile page for GENERAL_STAFF users and updated tab navigation to show different tabs based on user roles.

## Changes Made

### 1. Created Account.tsx - User Profile Page
**File:** `app/(tabs)/Account.tsx`

A complete profile page that displays:

#### Personal Information
- ✅ Full Name
- ✅ Email Address
- ✅ Phone Number
- ✅ Date of Birth
- ✅ User ID (with monospace font)

#### Work Information
- ✅ Department Name
- ✅ Branch Name
- ✅ Branch Address & City
- ✅ Member Since Date

#### Features
- 🎨 **Role-Based Color Coding**
  - CEO: Red (#dc2626)
  - ME_QC: Purple (#7c3aed)
  - ADMIN: Blue (#2563eb)
  - GENERAL_STAFF: Green (#059669)

- 🔄 **Pull to Refresh** - Swipe down to reload profile data
- 🔐 **Logout Button** - Quick access to logout
- 📱 **Responsive Design** - Clean, modern UI
- 🎭 **Avatar Display** - Shows first letter of name
- 🏷️ **Role Badge** - Visual role indicator with icon

### 2. Updated Tab Navigation
**File:** `app/(tabs)/_layout.tsx`

#### Role-Based Tab Visibility:

**Admin Users (CEO, ME_QC, ADMIN) See:**
- ✅ Dashboard
- ✅ Staff (view all employees)
- ✅ Onboard staff (registration)
- ❌ Account (hidden)

**GENERAL_STAFF Users See:**
- ✅ Dashboard
- ✅ Account (their profile)
- ❌ Staff (hidden)
- ❌ Onboard staff (hidden)

### 3. Added API Endpoints
**File:** `app/services/api.ts`

```typescript
export const getCurrentUser = () => api.get("/api/users/me");
export const getUserById = (id: string) => api.get(`/api/users/${id}`);
```

### 4. Updated Icon Mapping
**File:** `components/ui/icon-symbol.tsx`

Added new icon for Account tab:
```typescript
'person.circle.fill': 'account-circle'
```

## User Experience

### GENERAL_STAFF User Flow:
1. Login with GENERAL_STAFF account
2. See bottom navigation with: Dashboard | Account
3. Tap "Account" to view their profile
4. See all personal and work information
5. Pull down to refresh data
6. Tap logout button to sign out

### Admin User Flow:
1. Login with CEO/ME_QC/ADMIN account
2. See bottom navigation with: Dashboard | Staff | Onboard staff
3. Can view all employees in Staff tab
4. Can onboard new staff in Registration tab
5. No Account tab (admins use Staff directory)

## Account Page UI Structure

```
┌─────────────────────────────────────┐
│  My Profile              [Logout]   │ ← Green Header
├─────────────────────────────────────┤
│                                     │
│         ┌───────────┐              │
│         │    J      │              │ ← Avatar (first letter)
│         └───────────┘              │
│                                     │
│       John Doe                      │ ← Name
│    [GENERAL_STAFF]                  │ ← Role Badge (green)
│                                     │
├─────────────────────────────────────┤
│  PERSONAL INFORMATION               │
│  ┌─────────────────────────────┐  │
│  │ 📧 Email                     │  │
│  │    john.doe@company.com      │  │
│  │                              │  │
│  │ 📱 Phone                     │  │
│  │    +234123456789             │  │
│  │                              │  │
│  │ 📅 Date of Birth             │  │
│  │    January 15, 1990          │  │
│  │                              │  │
│  │ 🔐 User ID                   │  │
│  │    92633547-1739-41b5...     │  │
│  └─────────────────────────────┘  │
│                                     │
│  WORK INFORMATION                   │
│  ┌─────────────────────────────┐  │
│  │ 🏢 Department                │  │
│  │    Engineering               │  │
│  │                              │  │
│  │ 🏪 Branch                    │  │
│  │    Abuja Lubge Branch Main   │  │
│  │                              │  │
│  │ 📍 Branch Address            │  │
│  │    jedo junction, lugbe      │  │
│  │    Abuja                     │  │
│  │                              │  │
│  │ ⏰ Member Since              │  │
│  │    December 1, 2025          │  │
│  └─────────────────────────────┘  │
│                                     │
│  ┌─────────────────────────────┐  │
│  │ 🚪 Logout              →     │  │ ← Logout Button
│  └─────────────────────────────┘  │
│                                     │
│      URNI App v1.0.0                │
└─────────────────────────────────────┘
```

## API Integration

### Get Current User Profile
```typescript
GET /api/users/me
Headers: { Authorization: "Bearer <token>" }

Response:
{
  "data": {
    "id": "92633547-1739-41b5-a16d-ae3b5f38ff5",
    "name": "John Doe",
    "email": "john.doe@company.com",
    "role": "GENERAL_STAFF",
    "phone": "+234123456789",
    "dob": "1990-01-15",
    "department": {
      "id": "dept-123",
      "name": "Engineering"
    },
    "branch": {
      "id": "92633547-1739-41b5-a16d-ae3b5f38ff50",
      "name": "Abuja Lubge Branch Main",
      "address": "jedo junction, lugbe",
      "location_city": "Abuja"
    },
    "created_at": "2025-12-01T00:00:00.000Z"
  }
}
```

## Role Badge Colors & Icons

| Role | Color | Icon | Hex Code |
|------|-------|------|----------|
| CEO | Red | shield-crown | #dc2626 |
| ME_QC | Purple | shield-account | #7c3aed |
| ADMIN | Blue | shield-account | #2563eb |
| GENERAL_STAFF | Green | account | #059669 |

## Features Breakdown

### 1. Profile Header
- Large circular avatar with user's initial
- Full name display
- Color-coded role badge with icon
- Logout button in header

### 2. Personal Information Card
- Email with mail icon
- Phone number with call icon
- Date of birth with calendar icon
- User ID with fingerprint icon (monospace font)

### 3. Work Information Card
- Department with domain icon
- Branch name with business icon
- Branch address with location icon
- Member since date with time icon

### 4. Actions
- Logout button with confirmation dialog
- Pull-to-refresh functionality

### 5. Loading & Error States
- Loading spinner while fetching data
- Error screen with retry button
- Graceful handling of missing data

## Security & Privacy

1. **Authentication Required** - Must be logged in to view
2. **Token-Based** - Uses JWT for API calls
3. **Session Validation** - Redirects to login if session expired
4. **User-Specific** - Shows only current user's data
5. **No Editing** - Read-only profile (prevents unauthorized changes)

## Testing Checklist

### Test GENERAL_STAFF Account Page:
- [ ] Login with GENERAL_STAFF account
- [ ] Verify "Account" tab is visible in navigation
- [ ] Verify "Staff" tab is NOT visible
- [ ] Tap Account tab
- [ ] Verify profile loads with all information
- [ ] Check avatar shows correct initial
- [ ] Verify role badge is green and says "GENERAL STAFF"
- [ ] Check all personal info displays correctly
- [ ] Check all work info displays correctly
- [ ] Pull down to refresh
- [ ] Verify data reloads
- [ ] Tap logout button
- [ ] Confirm logout dialog appears
- [ ] Verify logout works

### Test Admin Account:
- [ ] Login with CEO/ME_QC/ADMIN account
- [ ] Verify "Staff" tab IS visible
- [ ] Verify "Account" tab is NOT visible
- [ ] Verify "Onboard staff" tab IS visible
- [ ] Can access all staff in Staff tab

## Files Modified/Created

### Created:
1. `app/(tabs)/Account.tsx` - Complete profile page

### Modified:
1. `app/(tabs)/_layout.tsx` - Role-based tab visibility
2. `app/services/api.ts` - Added getCurrentUser & getUserById
3. `components/ui/icon-symbol.tsx` - Added person.circle.fill icon

## Benefits

### For GENERAL_STAFF:
✅ **Easy Access** - Quick view of their own information
✅ **Transparency** - See all their registered details
✅ **Verification** - Confirm department, branch, and role
✅ **Privacy** - Cannot see other employees' data
✅ **Simple Navigation** - Only see relevant tabs

### For Admins:
✅ **Staff Management** - Full access to all employees
✅ **Onboarding** - Can register new staff
✅ **Oversight** - View entire organization
✅ **Clean Interface** - No unnecessary Account tab

### For Organization:
✅ **Role-Based Access** - Proper security implementation
✅ **Data Privacy** - Users see only what they need
✅ **Professional UI** - Modern, clean design
✅ **Scalable** - Easy to add more roles/features

## Next Steps (Optional Enhancements)

1. **Edit Profile** - Allow users to update certain fields
2. **Profile Picture Upload** - Add photo upload functionality
3. **Attendance History** - Show clock-in/out records
4. **Performance Metrics** - Display user statistics
5. **Notifications Settings** - Manage preferences
6. **Change Password** - Security feature
7. **Download Profile** - Export as PDF
8. **QR Code** - Generate user QR code for quick ID

## Summary

✅ **GENERAL_STAFF users:**
- See Account tab (not Staff tab)
- View their complete profile
- Access personal and work information
- Cannot see other employees

✅ **Admin users:**
- See Staff tab (not Account tab)
- View all employees
- Onboard new staff
- Full management access

The implementation provides a clean, role-based navigation system that enhances security and user experience! 🎉
