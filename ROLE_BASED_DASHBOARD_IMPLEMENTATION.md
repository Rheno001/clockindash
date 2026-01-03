# Role-Based Dashboard Implementation Summary

## Overview
Implemented complete role-based conditional rendering in the Dashboard screen that provides different UIs for different user roles:
- **For GENERAL_STAFF & ADMIN**: Clock in/out functionality with work time tracking
- **For CEO & ME_QC**: Staff activity summary showing late arrivals and office hours

## Changes Made

### 1. API Service (`app/services/api.ts`)
Added new endpoint to fetch staff attendance data:
```typescript
export const getStaffAttendance = (branchId?: string) => 
  api.get(branchId ? `/api/attendance/staff?branch=${branchId}` : "/api/attendance/staff");
```

### 2. Dashboard Component (`app/(tabs)/Dashboard.tsx`)

#### New Interfaces
- **StaffAttendance**: Represents individual staff attendance record
  - `id`: Attendance record ID
  - `user_id`: Staff member ID
  - `user_name`: Staff member name
  - `branch_id`: Branch identifier
  - `clock_in_time`: ISO timestamp of clock-in
  - `clock_out_time`: ISO timestamp of clock-out (nullable)
  - `status`: One of 'ON_TIME', 'LATE', or 'ABSENT'
  - `is_manual_override`: Manual clock entry flag
  - `override_reason`: Reason for manual override

#### New State Variables
```typescript
const [staffAttendance, setStaffAttendance] = useState<StaffAttendance[]>([]);
const [userBranchId, setUserBranchId] = useState<string | null>(null);
const [loadingStaffData, setLoadingStaffData] = useState(false);
```

#### Enhanced Data Loading
1. **checkAuthAndLoadData()**: Now fetches user branch ID by calling `getCurrentUser()`
2. **loadStaffAttendance()**: New function that:
   - Calls `getStaffAttendance(userBranchId)` to fetch staff records
   - Handles different response formats from API
   - Sets loading state during data fetch
   - Catches and logs errors gracefully

#### Conditional UI Rendering

**For GENERAL_STAFF & ADMIN:**
```typescript
{userRole && ['GENERAL_STAFF', 'ADMIN'].includes(userRole) && (
  <View style={styles.sectionContainer}>
    {/* Existing clock in/out UI */}
  </View>
)}
```
Shows:
- Live clock display
- Clock in/out buttons with time-based restrictions
- Current work summary (time in office, hours worked)
- Last shift summary

**For CEO & ME_QC:**
```typescript
{userRole && ['CEO', 'ME_QC'].includes(userRole) && (
  <View style={styles.sectionContainer}>
    {/* Staff Activity Summary */}
  </View>
)}
```
Shows two cards:

1. **Late Arrivals Card**
   - Badge showing count of late arrivals
   - List of each late staff member
   - Clock-in time for each staff
   - Minutes late calculation from 7 AM
   - Visual indicator (red dot) for each late arrival
   - "No late arrivals today ✓" message if none

2. **Hours In Office Card**
   - Average hours worked calculation
   - Count of staff currently in office
   - Count of staff clocked out
   - Visual statistics boxes with color coding

#### New Styles Added
```typescript
// Loading and empty states
loadingContainer, loadingText, emptyContainer, emptyText

// Activity cards
activityCard, activityCardHeader, activityCardTitle
badgeRed, badgeText

// Staff information display
activityList, activityItem, staffInfo, statusBadgeLate
staffDetails, staffName, staffTime, lateInfo, noDataText

// Hours summary display
hoursSummary, statsBox, statsLabel, statsValue
```

## Data Flow

```
1. User logs in → Token stored in SecureStore
                ↓
2. Dashboard mounts → checkAuthAndLoadData()
                     ├─ Verify token
                     ├─ Set auth header
                     ├─ Fetch user ID
                     ├─ Get current user (with branch_id)
                     └─ Load attendance status
                     
3. If userRole is CEO/ME_QC → loadStaffAttendance()
                               ├─ Call getStaffAttendance(userBranchId)
                               ├─ Parse response
                               └─ Display staff activity summary
                               
4. If userRole is GENERAL_STAFF/ADMIN → Show clock in/out UI
                                         └─ Display work summary
```

## Key Features

### Late Arrival Detection
- Compares clock-in time against 7 AM threshold
- Calculates minutes late: `(clockInHour - 7) * 60 + minutes`
- Displays "Late by X minutes" indicator
- Red visual badge (●) for late arrivals

### Hours In Office Calculation
- Processes only completed shifts (with clock_out_time)
- Formula: `(clock_out_time - clock_in_time) / milliseconds per hour`
- Calculates average across all staff
- Rounds to 1 decimal place

### Real-Time Status Counts
- "Currently In": Staff with null clock_out_time
- "Clocked Out": Staff with populated clock_out_time

### Loading States
- Activity loading indicator while fetching staff data
- Empty state message if no records exist
- Error handling with fallback empty array

## Role Access Control

| Feature | GENERAL_STAFF | ADMIN | CEO | ME_QC |
|---------|---------------|-------|-----|-------|
| Clock in/out | ✓ | ✓ | ✗ | ✗ |
| Work summary | ✓ | ✓ | ✗ | ✗ |
| Staff activity view | ✗ | ✗ | ✓ | ✓ |
| Late arrivals | ✗ | ✗ | ✓ | ✓ |
| Hours summary | ✗ | ✗ | ✓ | ✓ |

## API Integration

**Endpoint**: `GET /api/attendance/staff?branch={branchId}`

**Response Format**:
```json
{
  "status": "success",
  "data": [
    {
      "id": "record-id",
      "user_id": "user-uuid",
      "user_name": "John Doe",
      "branch_id": "branch-uuid",
      "clock_in_time": "2025-01-19T08:15:00.000Z",
      "clock_out_time": "2025-01-19T17:45:00.000Z",
      "status": "LATE",
      "is_manual_override": false
    }
  ]
}
```

## Testing Checklist

- [ ] Verify GENERAL_STAFF sees clock in/out buttons
- [ ] Verify ADMIN sees clock in/out buttons
- [ ] Verify CEO sees staff activity summary
- [ ] Verify ME_QC sees staff activity summary
- [ ] Verify late arrivals badge shows correct count
- [ ] Verify late minutes calculation is accurate
- [ ] Verify hours average calculation
- [ ] Verify loading state displays
- [ ] Verify error handling
- [ ] Verify empty state message when no data

## Future Enhancements

1. **Pagination**: For branches with many staff members
2. **Filters**: Filter by department, status, date range
3. **Export**: Export attendance report as CSV/PDF
4. **Notifications**: Alert managers of late arrivals
5. **Trends**: Weekly/monthly punctuality trends
6. **Individual Details**: Tap staff to view detailed records
7. **Approval**: Manager approval for manual overrides

## Files Modified

1. `app/services/api.ts` - Added getStaffAttendance endpoint
2. `app/(tabs)/Dashboard.tsx` - Complete role-based implementation
   - Updated imports
   - Added new interfaces
   - Added state variables
   - Enhanced data loading
   - Added conditional rendering
   - Added new styles
