# Testing Guide for URNI App Login

## What Was Fixed

### Issues Resolved:
1. ✅ **Removed hardcoded test credentials** - Login form now starts empty
2. ✅ **Added loading indicators** - Button shows spinner while processing
3. ✅ **Improved error messages** - Clear guidance when account doesn't exist
4. ✅ **Added registration link** - Easy navigation to registration page
5. ✅ **Better UX flow** - Disabled button during loading, better feedback

## How to Test the Login Flow

### Option 1: Quick Register (Recommended for Testing)
1. Open the app in your browser or emulator
2. Navigate to the Login screen
3. Enter any email (e.g., `test@example.com`)
4. Enter any password (e.g., `password123`)
5. Click **Login**
6. You'll see an alert: "Account Not Found"
7. Click **"Quick Register"** button
8. The app will automatically:
   - Create an account with minimal info
   - Log you in
   - Save your token
9. ✅ You should see "Success" message!

### Option 2: Manual Registration
1. Click **"Don't have an account? Register here"** link
2. Fill in all the registration fields:
   - Full Name
   - Email
   - Role (e.g., Student, Staff, HOD)
   - Phone Number
   - Date of Birth (YYYY-MM-DD format)
   - Department
   - Password
3. Click **"Register Now"**
4. Go back to Login screen
5. Enter your email and password
6. Click **Login**
7. ✅ You should be logged in!

### Option 3: Use Existing Account
If you already have an account in the database:
1. Enter your registered email
2. Enter your password
3. Click **Login**
4. ✅ Success!

## Expected Behavior

### During Login:
- ⏳ Button shows loading spinner
- 🔒 Button is disabled (can't click multiple times)
- 📱 Loading state prevents accidental double-submissions

### On Success:
- ✅ Alert shows "Success" message
- 🔑 JWT token is saved securely
- 📊 Server response shown in debug box (if enabled)

### On 401 Error (Account Not Found):
- ⚠️ Clear message: "The email '[email]' is not registered or the password is incorrect"
- 🎯 Two options offered:
  - **Register Manually** - Takes you to full registration form
  - **Quick Register** - Auto-creates account with minimal info
- ❌ Cancel option to try again

### On Other Errors:
- 🔴 Shows error status and message
- 📝 Debug info displayed in response box

## Testing Checklist

- [ ] Empty form shows validation error
- [ ] Loading spinner appears when clicking Login
- [ ] Button is disabled during loading
- [ ] 401 error shows helpful message
- [ ] Quick Register creates account and logs in
- [ ] Manual registration link works
- [ ] Successful login saves token
- [ ] Server response debug box shows data

## API Endpoints Being Used

- **Login**: `POST https://urni-project-backend.onrender.com/api/auth/login`
- **Register**: `POST https://urni-project-backend.onrender.com/api/auth/register`

## Notes

- The backend is hosted on Render (free tier), so first request may be slow (cold start)
- JWT tokens are stored securely using `expo-secure-store`
- Debug response box helps you see what the server returns
- Quick Register uses your email prefix as the name (e.g., `test@example.com` → name: "test")

## Troubleshooting

### "Network Error"
- Check your internet connection
- Backend might be starting up (wait 30 seconds and try again)

### "401 Unauthorized"
- Account doesn't exist → Use Quick Register or Manual Registration
- Wrong password → Check your password

### "500 Server Error"
- Backend issue - check server logs
- Try again in a few moments

---

**Happy Testing! 🎉**
