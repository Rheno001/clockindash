# Clock-In User Experience - Quick Reference

## What Users Will See

### 📱 Clock-In Alert Example

When a user successfully clocks in, they will see:

```
┌─────────────────────────────────────┐
│  ✅ Clock In Successful             │
├─────────────────────────────────────┤
│                                     │
│  Clocked in successfully at         │
│  Abuja Lubge Branch Main            │
│                                     │
│  📍 Branch: Abuja Lubge Branch Main │
│  📫 Address: jedo junction, lugbe   │
│                                     │
│  🕐 Time: 06:07 PM                  │
│  ⚠️ Status: LATE                    │
│  👤 User ID: 2118f001-...           │
│                                     │
│           [    OK    ]              │
└─────────────────────────────────────┘
```

### 📱 Clock-Out Alert Example

When a user successfully clocks out:

```
┌─────────────────────────────────────┐
│  ✅ Clock Out Successful            │
├─────────────────────────────────────┤
│                                     │
│  Clocked out successfully at        │
│  Abuja Lubge Branch Main            │
│                                     │
│  📍 Location: Abuja Lubge Branch    │
│      Main                           │
│  📫 jedo junction, lugbe            │
│  ⏱️ Hours Worked: 8.5               │
│                                     │
│           [    OK    ]              │
└─────────────────────────────────────┘
```

### ❌ Error Alert Example

If clock-in fails:

```
┌─────────────────────────────────────┐
│  ❌ Clock In Failed                 │
├─────────────────────────────────────┤
│                                     │
│  Already clocked in for today       │
│                                     │
│           [    OK    ]              │
└─────────────────────────────────────┘
```

## Status Indicators

| Display | Meaning | When It Appears |
|---------|---------|-----------------|
| ✅ Status: ON_TIME | Employee arrived on time | Clock-in before scheduled time |
| ⚠️ Status: LATE | Employee arrived late | Clock-in after scheduled time |
| 📋 Status: [Other] | Other status | Any other attendance status |

## Information Displayed

### Clock-In Shows:
1. ✅ Success indicator
2. 📍 Branch name
3. 📫 Branch address
4. 🕐 Clock-in time (formatted)
5. Status indicator (ON_TIME/LATE)
6. 👤 User ID (for verification)

### Clock-Out Shows:
1. ✅ Success indicator
2. 📍 Branch name
3. 📫 Branch address
4. ⏱️ Total hours worked

## User Flow

### Clock-In Process:
1. User taps "Clock In" button on Dashboard
2. App requests location permission (if not granted)
3. App gets GPS coordinates
4. App sends request to server with location
5. Server validates and creates attendance record
6. User sees detailed success alert
7. Button changes to "Clock Out"
8. Clock-in time appears on dashboard

### Clock-Out Process:
1. User taps "Clock Out" button
2. Confirmation dialog appears: "End your shift for today?"
3. User taps "Confirm"
4. App gets current location
5. App sends clock-out request
6. Server calculates hours worked
7. User sees detailed success alert with hours worked
8. Button changes back to "Clock In"

## Benefits for Users

✅ **Clear Feedback** - Know exactly when and where you clocked in
✅ **Status Awareness** - See if you're late or on time immediately
✅ **Location Verification** - Confirm you're at the right branch
✅ **Time Tracking** - See your clock-in time and hours worked
✅ **User Verification** - Confirm your user ID is correct
✅ **Professional UI** - Clean, emoji-enhanced interface

## For GENERAL_STAFF Users

When a GENERAL_STAFF user with ID `92633547-1739-41b5-a16d-ae3b5f38ff5` clocks in:

1. Their stored user ID is automatically used
2. The alert will show their specific user ID
3. The branch ID `92633547-1739-41b5-a16d-ae3b5f38ff50` will be associated
4. All attendance data is tracked under their account
5. They can see their ID in the Dashboard header for verification

## Example Scenarios

### Scenario 1: On-Time Arrival
- Employee arrives at 8:00 AM (scheduled time)
- Taps "Clock In"
- Sees: "✅ Status: ON_TIME"
- Feels good about punctuality! 😊

### Scenario 2: Late Arrival
- Employee arrives at 9:30 AM (scheduled for 8:00 AM)
- Taps "Clock In"
- Sees: "⚠️ Status: LATE"
- Aware of tardiness for record-keeping

### Scenario 3: End of Day
- Employee worked 8.5 hours
- Taps "Clock Out"
- Confirms action
- Sees: "⏱️ Hours Worked: 8.5"
- Knows exactly how long they worked

## Technical Notes

- All times are formatted in 12-hour format (AM/PM)
- Location is required for both clock-in and clock-out
- User ID is automatically retrieved from secure storage
- Full response is logged to console for debugging
- Errors show specific messages from the server
