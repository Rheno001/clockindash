# Delete Department Feature Documentation

## Overview
The delete department feature has been implemented with **role-based access control**, allowing only users with **ADMIN**, **CEO**, or **ME_QC** roles to delete departments.

## Features Implemented

### 1. **API Endpoint**
- **Location**: `app/services/api.ts`
- **Function**: `deleteDepartment(id: string)`
- **HTTP Method**: DELETE
- **Endpoint**: `/api/departments/:id`
- **Authentication**: Requires valid JWT token with admin privileges

```typescript
export const deleteDepartment = (id: string) => api.delete(`/api/departments/${id}`);
```

### 2. **Role-Based Access Control (RBAC)**
Only the following roles can delete departments:
- ✅ **ADMIN**
- ✅ **CEO**
- ✅ **ME_QC**
- ❌ All other roles: Access Denied

### 3. **Delete Functionality**
- **Location**: `app/manage-departments.tsx`
- **Function**: `handleDeleteDepartment(departmentId: string, departmentName: string)`

#### Access Control Check
```typescript
const allowedRoles = ['CEO', 'ME_QC', 'ADMIN'];
if (!userRole || !allowedRoles.includes(userRole)) {
    Alert.alert(
        "Access Denied",
        "Only ADMIN, CEO, and ME_QC users can delete departments.",
        [{ text: "OK" }]
    );
    return;
}
```

#### Confirmation Dialog
Before deletion, users see a confirmation alert:
- **Title**: "Delete Department"
- **Message**: Shows department name and warns that action is irreversible
- **Options**:
  - **Cancel**: Dismisses dialog, no action taken
  - **Delete**: Proceeds with deletion (red/destructive styling)

### 4. **User Interface**

#### Delete Button
- **Appearance**: Red trash icon on light pink circular background
- **Location**: Right side of each department card
- **Visibility**: Only visible to users with allowed roles
- **States**:
  - **Normal**: Shows trash icon
  - **Deleting**: Shows loading spinner
  - **Disabled**: Cannot interact while deleting

#### Visual Indicators
- Department card becomes non-interactive during deletion
- Loading spinner replaces trash icon
- Automatic refresh after successful deletion

## Code Implementation

### Delete Handler Function
```typescript
const handleDeleteDepartment = async (departmentId: string, departmentName: string) => {
    // Check permissions
    const allowedRoles = ['CEO', 'ME_QC', 'ADMIN'];
    if (!userRole || !allowedRoles.includes(userRole)) {
        Alert.alert("Access Denied", "Only ADMIN, CEO, and ME_QC users can delete departments.");
        return;
    }

    // Show confirmation
    Alert.alert(
        "Delete Department",
        `Are you sure you want to delete "${departmentName}"? This action cannot be undone.`,
        [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        setDeletingId(departmentId);
                        await deleteDepartment(departmentId);
                        Alert.alert("Success", `Department "${departmentName}" has been deleted successfully.`);
                        fetchDepartments(); // Refresh list
                    } catch (error: any) {
                        // Handle errors (401, 403, 404, etc.)
                    } finally {
                        setDeletingId(null);
                    }
                }
            }
        ]
    );
};
```

### UI Component
```typescript
{canDelete && (
    <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => handleDeleteDepartment(dept.id, dept.name)}
        disabled={isDeleting}
    >
        {isDeleting ? (
            <ActivityIndicator size="small" color="#dc2626" />
        ) : (
            <Ionicons name="trash-outline" size={20} color="#dc2626" />
        )}
    </TouchableOpacity>
)}
```

## Error Handling

The delete function handles multiple error scenarios:

### 401 Unauthorized
- **Cause**: User is not authenticated or token is invalid
- **Message**: "You don't have permission to delete departments. Please ensure you're logged in as an admin."

### 403 Forbidden
- **Cause**: User is authenticated but lacks admin privileges
- **Message**: "Your account doesn't have admin privileges to delete departments."

### 404 Not Found
- **Cause**: Department no longer exists
- **Message**: "This department no longer exists."

### Other Errors
- **Message**: Custom error message from API or "Failed to delete department"

## Security Features

✅ **Client-side role check**: Prevents UI from showing delete button to unauthorized users  
✅ **Server-side validation**: API should validate user permissions (assumed)  
✅ **Confirmation dialog**: Prevents accidental deletion  
✅ **Non-reversible warning**: User is informed that deletion cannot be undone  
✅ **Loading state**: Prevents multiple deletion requests  

## User Experience Flow

### For Authorized Users (ADMIN, CEO, ME_QC)

1. **Navigate** to Department Management screen
2. **See** delete button (red trash icon) on each department card
3. **Tap** the trash icon
4. **See** confirmation dialog with department name
5. **Choose** Cancel or Delete
6. If Delete:
   - See loading spinner on delete button
   - Department card becomes non-interactive
   - After successful deletion:
     - See success message
     - Department removed from list
     - List automatically refreshes

### For Unauthorized Users (Other Roles)

1. **Navigate** to Department Management screen
2. **Do NOT see** delete button on department cards
3. Even if they try to call the function directly:
   - See "Access Denied" alert
   - No deletion occurs

## Testing

### Test Case 1: Delete Department (Authorized User)
**Prerequisites**: Logged in as ADMIN, CEO, or ME_QC

1. Navigate to Department Management
2. Verify delete buttons are visible
3. Click delete button on a test department
4. Verify confirmation dialog appears with correct department name
5. Click "Delete"
6. Verify success message appears
7. Verify department is removed from list
8. Verify list refreshes automatically

### Test Case 2: Cancel Delete (Authorized User)
1. Navigate to Department Management
2. Click delete button on a department
3. Click "Cancel" in confirmation dialog
4. Verify department is NOT deleted
5. Verify department remains in list

### Test Case 3: Delete Attempt (Unauthorized User)
**Prerequisites**: Logged in as regular employee (not ADMIN/CEO/ME_QC)

1. Navigate to Department Management
2. Verify delete buttons are NOT visible
3. Verify departments can still be viewed

### Test Case 4: Network Error Handling
1. Disconnect from network
2. Attempt to delete a department
3. Verify appropriate error message is shown
4. Verify department remains in list
5. Verify delete button becomes interactive again

### Test Case 5: Delete Non-Existent Department
1. Delete a department
2. (Simulate) Try to delete the same department again from another session
3. Verify "Department no longer exists" error message

## Design Choices

### Why Role-Based Access Control?
- **Security**: Prevents unauthorized modification of critical data
- **Compliance**: Follows organizational hierarchy
- **Accountability**: Only senior roles can delete departments

### Why Confirmation Dialog?
- **Prevents Accidents**: Users might tap delete by mistake
- **Provides Context**: Shows department name being deleted
- **Follows Best Practices**: Standard UX pattern for destructive actions

### Why Red Styling?
- **Visual Warning**: Red universally indicates danger/deletion
- **Platform Conventions**: Matches iOS and Android design guidelines
- **User Expectation**: Users expect destructive actions in red

### Why Hide Button for Unauthorized Users?
- **Clean UI**: No clutter for users who can't use the feature
- **Clear Permissions**: Users immediately understand their access level
- **Reduced Confusion**: No need to show disabled buttons with tooltips

## Database Considerations

### Soft Delete vs Hard Delete
**Current Implementation**: Depends on backend API behavior

**Recommendations**:
- **Soft Delete** (Preferred):
  - Mark department as deleted with `deleted_at` timestamp
  - Keep historical data for auditing
  - Allow recovery if needed
  - Maintain referential integrity

- **Hard Delete**:
  - Permanently removes department from database
  - May cause issues if employees reference this department
  - Consider cascading deletes or setting employee departments to null

### Referential Integrity
If a department is deleted, consider:
- What happens to employees in that department?
- What happens to tickets assigned to that department?
- Should deletion be blocked if department has members?

## Future Enhancements

Potential improvements:
- [ ] **Confirm by typing department name** for extra safety
- [ ] **Soft delete with archive** (mark as inactive instead of deleting)
- [ ] **Bulk delete** for multiple departments
- [ ] **Delete restrictions** (prevent deletion if department has members)
- [ ] **Audit log** showing who deleted what and when
- [ ] **Undo delete** option (within a time window)
- [ ] **Transfer members** prompt before deletion
- [ ] **Export department data** before deletion

## Troubleshooting

### Issue: Delete button not visible
**Solutions**:
- Verify you're logged in as ADMIN, CEO, or ME_QC
- Check that userRole is correctly set in AuthContext
- Ensure user role is saved during login

### Issue: "Access Denied" error
**Solutions**:
- Confirm your role in the database
- Re-login to refresh user role
- Contact administrator to grant appropriate role

### Issue: Department not deleted
**Solutions**:
- Check network connection
- Verify API endpoint is correct
- Check backend logs for errors
- Ensure you have valid authentication token

### Issue: Error after deletion but department is gone
**Solution**: This might be a race condition. Refresh the page/list.

---

**Version**: 1.0  
**Last Updated**: December 1, 2025  
**Author**: Development Team  
**Related Features**: Department Management, Role-Based Access Control
