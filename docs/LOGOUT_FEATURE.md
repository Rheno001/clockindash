# Logout Functionality Documentation

## Overview
The logout functionality has been successfully implemented in the URNI app, allowing users to securely sign out of their accounts.

## Features Implemented

### 1. **Core Logout Logic**
- **Location**: `app/services/auth.ts` and `app/contexts/AuthContext.tsx`
- **Functionality**:
  - Clears authentication token from secure storage
  - Removes user role information
  - Clears API authorization headers
  - Redirects user to login screen
  - Resets authentication state

### 2. **Logout UI Elements**

#### Header Avatar (Quick Logout)
- **Location**: Dashboard header (top-right corner)
- **How to use**: Tap on the user avatar/name
- **Benefit**: Quick access to logout from anywhere on the Dashboard

#### Quick Access Menu Item
- **Location**: Dashboard → Quick Access section (bottom of list)
- **Appearance**: Red text with log-out icon and light pink background
- **How to use**: Scroll down and tap the "Logout" option
- **Benefit**: Clear, visible logout option with destructive styling

### 3. **User Experience Features**

#### Confirmation Dialog
When logging out via either method, users see a confirmation alert:
- **Title**: "Logout"
- **Message**: "Are you sure you want to logout?"
- **Options**:
  - **Cancel**: Dismisses the dialog, stays logged in
  - **Logout**: Confirms and proceeds with logout (red/destructive styling)

#### Security & Data Cleanup
On logout, the following actions occur:
1. ✅ JWT authentication token is removed
2. ✅ User role is cleared
3. ✅ API authorization headers are cleared
4. ✅ User is redirected to Login screen
5. ✅ All authentication state is reset

## Code Implementation

### Auth Service (`auth.ts`)
```typescript
export async function removeToken() {
  try {
    if (isWeb) {
      // Clear from localStorage for web
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(ROLE_KEY);
    } else {
      // Clear from SecureStore for mobile
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(ROLE_KEY);
    }
    clearAuthToken();
  } catch (e) {
    console.error("Failed to remove token:", e);
  }
}
```

### Auth Context (`AuthContext.tsx`)
```typescript
const logout = async () => {
  await removeToken();
  setIsAuthenticated(false);
  setUserRole(null);
  router.replace('/(tabs)/Login');
};
```

### Dashboard Component
```typescript
const handleLogout = () => {
  Alert.alert(
    "Logout",
    "Are you sure you want to logout?",
    [
      { text: "Cancel", style: "cancel" },
      { 
        text: "Logout", 
        style: "destructive",
        onPress: () => logout()
      }
    ]
  );
};
```

## Testing the Logout Feature

### Test Cases
1. **Logout from Header Avatar**
   - Navigate to Dashboard
   - Tap the user avatar in the top-right
   - Confirm logout in the dialog
   - Verify redirect to Login screen

2. **Logout from Quick Access Menu**
   - Navigate to Dashboard
   - Scroll to "Quick Access" section
   - Tap the red "Logout" option
   - Confirm logout in the dialog
   - Verify redirect to Login screen

3. **Cancel Logout**
   - Attempt to logout using either method
   - Tap "Cancel" in the confirmation dialog
   - Verify you remain on the Dashboard

4. **Verify Data Cleanup**
   - After logout, verify:
     - Cannot access protected routes
     - Redirected to Login if navigating to protected pages
     - Must login again to access the app

## Design Choices

### Why Two Logout Options?
1. **Header Avatar**: For users who want quick access without scrolling
2. **Quick Access Menu**: For users who expect logout in a settings/menu area

### Confirmation Dialog
- Prevents accidental logouts
- Follows best practices for destructive actions
- Provides clear options with appropriate styling

### Red Styling for Logout
- Red color indicates a "destructive" or "ending" action
- Matches platform conventions (iOS, Android)
- Makes the logout option easily distinguishable

## Security Considerations

✅ **Token Removal**: JWT tokens are completely removed from storage  
✅ **API Headers Cleared**: Authorization headers are removed from API client  
✅ **Role Cleanup**: User role information is cleared  
✅ **State Reset**: All authentication state is reset to initial values  
✅ **Automatic Redirect**: User cannot remain on protected screens after logout  

## Future Enhancements

Potential improvements for the logout functionality:
- [ ] Auto-logout after token expiration
- [ ] Session timeout with warning dialog
- [ ] Remember me option (stay logged in)
- [ ] Logout animation or transition
- [ ] Logout from all devices/sessions
- [ ] Activity log showing logout events

## Troubleshooting

### Issue: User not redirected after logout
**Solution**: Check that AuthContext is properly wrapping the app in `_layout.tsx`

### Issue: Token persists after logout
**Solution**: Verify that `removeToken()` is being called and storage permissions are correct

### Issue: App crashes on logout
**Solution**: Ensure all async operations in logout flow are properly handled with try-catch

---

**Version**: 1.0  
**Last Updated**: December 1, 2025  
**Author**: Development Team
