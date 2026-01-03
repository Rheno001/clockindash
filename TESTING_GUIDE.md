# Testing Guide - Authentication & Splash Screen

## How to Test

### 1. Test Splash Screen
1. **Reload the app** (press `r` in the Expo terminal or shake device)
2. You should see:
   - URNI logo
   - "Welcome to URNI!" text
   - Subtitle message
   - Loading indicator
3. After **2 seconds**, it should automatically navigate to the Login page

### 2. Test Authentication Protection

#### Without Login (Should Redirect to Login):
1. Try to access any of these routes directly:
   - `/Dashboard`
   - `/manage-tickets`
   - `/manage-departments`
   - `/create-branch`
2. **Expected Result:** You should be automatically redirected to the Login page

#### With Login (Should Allow Access):
1. Go to the Login page
2. Enter valid credentials and login
3. You should be redirected to the Dashboard
4. Now try accessing protected routes - they should work!

### 3. Test Public Routes (Should Work Without Login)
These routes should be accessible without authentication:
- Splash screen (`/`)
- Login page (`/(tabs)/Login`)
- Registration page (`/(tabs)/Registration`)
- Home page (`/(tabs)/index`)

## Expo Commands

While the dev server is running, press:
- `a` - Open on Android device/emulator
- `i` - Open on iOS simulator (macOS only)
- `w` - Open in web browser
- `r` - Reload the app
- `m` - Toggle menu
- `j` - Open debugger

## Troubleshooting

### Issue: Splash screen doesn't navigate
**Solution:** Check the console for errors. The navigation happens after 2 seconds.

### Issue: Still can access protected routes without login
**Solution:** 
1. Clear app data/cache
2. Restart the Expo server with `npx expo start --clear`
3. Check if token exists in storage (might be from previous login)

### Issue: Redirected to login even after logging in
**Solution:**
1. Check if `authLogin()` is being called in Login.tsx
2. Verify token is being saved properly
3. Check console for auth errors

### Issue: Icon errors
**Solution:** The icon mapping has been fixed. If you see icon errors, make sure you're only using the mapped icons in `icon-symbol.tsx`

## Current Mapped Icons
- `house.fill` → home
- `paperplane.fill` → send
- `chevron.left.forwardslash.chevron.right` → code
- `chevron.right` → chevron-right
- `dashboard.fill` → dashboard
- `person.badge.plus.fill` → person-add
- `arrow.right.square.fill` → login

To add more icons, update the `MAPPING` object in `components/ui/icon-symbol.tsx`
