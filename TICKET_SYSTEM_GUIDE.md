# Ticket Management System

## Overview
The Ticket Management System allows automatic generation of role-based tickets and manual ticket creation for task tracking and workflow management.

## Features

### 1. **Automatic Ticket Generation by Role**
The system includes pre-defined ticket templates for three roles:

#### CEO Role
- Strategic Planning Review (High Priority)
- Board Meeting Preparation (High Priority)
- Executive Team Sync (Medium Priority)

#### ME_QC (Quality Control) Role
- Quality Control Inspection (High Priority)
- Equipment Calibration (Medium Priority)
- QC Report Submission (Medium Priority)

#### ADMIN Role
- System Maintenance Check (Medium Priority)
- User Access Review (High Priority)
- Data Backup Verification (High Priority)

### 2. **Manual Ticket Creation**
Users can create custom tickets with:
- Title
- Description
- Priority (Low, Medium, High)
- Category (optional)

### 3. **Ticket Properties**
Each ticket includes:
- **Title**: Brief description of the task
- **Description**: Detailed information
- **Priority**: Visual indicator (Red=High, Orange=Medium, Green=Low)
- **Category**: Optional categorization
- **Status**: Current state (Open, In Progress, Resolved, Closed)
- **Created Date**: Timestamp of creation

## Admin Token
The system uses a dedicated admin token for automatic ticket generation:
```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjIxMThmMDAxLWNiNDMtNDg5ZS1hOTUzLTBlYmM3MWQ3YTg3OCIsImlhdCI6MTc2MzU2Mjg3NSwiZXhwIjoxNzY2MTU0ODc1fQ.gaLz75g7bAvqY4lOJ7yV8A1xd5a0BNTByqFlTGIFujg
```

This token is automatically used when generating tickets via the role-based templates.

## How to Use

### Accessing Ticket Management
1. Login to the app
2. Navigate to Dashboard
3. Scroll to "Quick Actions"
4. Tap "Ticket Management"

### Auto-Generating Tickets
1. In the Ticket Management screen, locate "Auto-Generate Tickets by Role"
2. Tap on the desired role button (CEO, ME_QC, or ADMIN)
3. Confirm the generation
4. The system will create all predefined tickets for that role

### Creating Manual Tickets
1. Tap the "+" button in the header
2. Fill in the form:
   - Enter ticket title
   - Add description
   - Select priority level
   - (Optional) Add category
3. Tap "Create Ticket"

### Viewing Tickets
- All your tickets are displayed in the "My Tickets" section
- Each ticket shows:
  - Title and description
  - Priority badge (color-coded)
  - Category (if set)
  - Status badge
  - Creation date

## API Endpoints

The following endpoints are available:

```typescript
// Create a new ticket
POST /api/tickets
Body: { title, description, priority?, category? }

// Get current user's tickets
GET /api/tickets/my-tickets

// Get all tickets (admin)
GET /api/tickets

// Get specific ticket
GET /api/tickets/:id

// Update ticket status
PATCH /api/tickets/:id/status
Body: { status }

// Assign ticket to user
PATCH /api/tickets/:id/assign
Body: { assigneeId }
```

## Customization

### Adding New Role Templates
Edit `manage-tickets.tsx` and add to `ROLE_TICKET_TEMPLATES`:

```typescript
const ROLE_TICKET_TEMPLATES = {
    YOUR_ROLE: [
        {
            title: "Task Title",
            description: "Task description",
            priority: "high", // low, medium, or high
            category: "Category Name"
        },
        // Add more templates...
    ],
};
```

### Modifying Existing Templates
Update the templates in the `ROLE_TICKET_TEMPLATES` object with your desired tasks.

## Color Coding

### Priority Colors
- **High**: Red (#ef4444)
- **Medium**: Orange (#f59e0b)
- **Low**: Green (#10b981)

### Status Colors
- **Open**: Blue (#3b82f6)
- **In Progress**: Orange (#f59e0b)
- **Resolved**: Green (#10b981)
- **Closed**: Gray (#6b7280)

## Notes

- The admin token is embedded in the app for automatic ticket generation
- Users can only see their own tickets by default
- Admins may have access to all tickets (depending on backend implementation)
- The ticket system integrates with the existing authentication system
- All API calls use the authenticated user's token except for auto-generation

## Future Enhancements

Potential improvements:
- Ticket assignment to other users
- Comments and collaboration
- File attachments
- Due dates and reminders
- Ticket filtering and search
- Analytics and reporting
- Email notifications
- Ticket templates management UI
