# Admin User Setup Guide

## Current Situation

Based on the database check, there are currently **no admin users** in your database. All users have the role `creator` or no role set.

## How to Make a User Admin

### Option 1: Using the Admin Page (Recommended)

1. **First, log in** to your account
2. **Access the admin page** at `/admin.html` (currently allows all logged-in users)
3. Go to the **"Users"** tab
4. Find your username in the list
5. Use the **dropdown menu** in the "Actions" column to change your role to **"Admin"**
6. Confirm the change

### Option 2: Using the Command Line Script

Run this command in your terminal:

```bash
node make-admin.js
```

The script will:
- Show all users
- Ask you to enter a username or email
- Confirm the change
- Update the user's role to `admin`

### Option 3: Direct Database Update (Advanced)

If you want to manually update the database:

```bash
node -e "import('./db/schema.js').then(m => { m.db.prepare('UPDATE users SET role = ? WHERE username = ?').run('admin', 'YOUR_USERNAME'); console.log('User updated to admin'); process.exit(0); })"
```

Replace `YOUR_USERNAME` with your actual username.

## How to Check Your Role

### In the Browser Console

After logging in, open the browser console (F12) and run:

```javascript
const user = JSON.parse(localStorage.getItem('user'));
console.log('Your role:', user?.role || 'creator');
```

### In the Admin Page

1. Log in and go to `/admin.html`
2. Check the console - it will show: `✅ Authenticated as: [username] Role: [role]`
3. Go to the "Users" tab to see all users and their roles

## Default Admin User

The seed data creates a default admin user:
- **Email:** `admin@agenticmart.com`
- **Username:** `admin`
- **Password:** `password123` (if using the demo data)

However, this user is only created if the database is empty. Since you already have users, this admin account doesn't exist.

## Restricting Admin Page Access

Currently, the admin page allows **all logged-in users** for development purposes. To restrict it to admin users only:

1. Open `src/admin.html`
2. Find the commented admin check (around line 290)
3. Uncomment these lines:
   ```javascript
   if (user && user.role !== 'admin') {
       console.log('User is not admin, redirecting to dashboard...');
       window.location.href = '/dashboard.html';
       return;
   }
   ```

## Backend Admin Protection

The backend API endpoints are already protected with `requireAdmin` middleware, which checks for `role === 'admin'`. Only admin users can:
- View admin stats
- Approve/reject agents
- View all users
- Update user roles

