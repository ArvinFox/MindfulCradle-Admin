# MindfulCradle Admin Panel

A comprehensive React + Node.js web admin panel for managing MindfulCradle app data including users, videos, and analytics.

## Architecture

### Backend (Node.js + Express + TypeScript)

- **Port**: 3001
- **Database**: Firebase Firestore (with Admin SDK)
- **Authentication**: Firebase Admin SDK
- **Features**: REST API endpoints for users, videos, and analytics

### Frontend (React + TypeScript + Vite)

- **Port**: 5173
- **UI Framework**: React with Tailwind CSS
- **HTTP Client**: Axios
- **Real-time Updates**: Firestore listeners

## Prerequisites

1. **Node.js** (v16+) and npm
2. **Firebase Project** with:
   - Firebase Authentication enabled
   - Cloud Firestore database set up
   - Service account key (JSON) exported
3. **MindfulCradle Database**: Using same Firebase project as the Flutter app

## Setup Instructions

### 1. Backend Setup

**1.1 Install Dependencies**

```bash
cd backend
npm install
```

**1.2 Configure Environment Variables**

```bash
# Create .env file by copying from .env.example (goes in backend folder, not admin-panel root)
cp .env.example .env
```

Edit `backend/.env` and add:

- `FIREBASE_PROJECT_ID`: Your Firebase project ID
- `FIREBASE_CLIENT_EMAIL`: Service account email
- `FIREBASE_PRIVATE_KEY`: Service account private key
- `ADMIN_UIDS`: Comma-separated Firebase UIDs authorized as admins
- `ALLOWED_ORIGINS`: Comma-separated list of allowed frontend URLs

**Example .env:**

```
PORT=3001
NODE_ENV=development
FIREBASE_PROJECT_ID=mindful-cradle-123
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-abc@mindful-cradle-123.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
ADMIN_UIDS=user_uid_1,user_uid_2
```

**1.3 Get Firebase Service Account Key**

1. Go to Firebase Console → Project Settings → Service Accounts
2. Click "Generate new private key"
3. Copy the JSON content
4. Extract `project_id`, `client_email`, and `private_key` into `.env`

**1.4 Start Backend**

```bash
npm run dev
```

Backend will be available at `http://localhost:3001`

### 2. Frontend Setup

**2.1 Install Dependencies**

```bash
cd frontend
npm install
```

**2.2 Configure Environment Variables**

```bash
# Copy .env.example to .env.local
cp .env.example .env.local
```

Edit `frontend/.env.local` and add your Firebase config:

```
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=project-id
VITE_FIREBASE_STORAGE_BUCKET=project-id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123
VITE_API_URL=http://localhost:3001
```

These values are in Firebase Console → Project Settings → General (scroll down for Web API keys)

**2.3 Start Frontend**

```bash
npm run dev
```

Frontend will be available at `http://localhost:5173`

## Running the Admin Panel

In two separate terminals:

**Terminal 1 - Backend:**

```bash
cd backend
npm run dev
```

**Terminal 2 - Frontend:**

```bash
cd frontend
npm run dev
```

Then visit: `http://localhost:5173`

## Features

### Dashboard

- Real-time user count and statistics
- Average session time metrics
- Video completion stats
- Recent user activity
- Available videos preview

### User Management

- View all users with pagination
- Search users by name/email
- View user details (name, email, session time, achievements)
- Edit user information
- Delete users (removes user and all associated data)
- View individual user video progress

### Video Management

- List all meditation videos with filters
- Add new videos (English + Sinhala support)
- Edit existing videos
- Delete videos
- YouTube ID support for both languages
- Session numbering

### Analytics

- User engagement metrics
- Video completion rates
- Session time statistics
- Real-time data updates

## API Endpoints

### Users

- `GET /api/users` - List users (paginated)
- `GET /api/users/:id` - Get user details
- `GET /api/users/:id/progress` - Get user's video progress
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user
- `GET /api/users/search/:query` - Search users

### Videos

- `GET /api/videos` - List videos
- `GET /api/videos/:id` - Get video details
- `POST /api/videos` - Create new video
- `PUT /api/videos/:id` - Update video
- `DELETE /api/videos/:id` - Delete video

### Analytics

- `GET /api/analytics/overview` - User overview stats
- `GET /api/analytics/videos` - Video statistics

## Authorization & Security

- **Frontend Authentication**: Firebase web SDK (email/password)
- **Backend Authorization**: Firebase ID token + Admin UID check
- **CORS**: Configured to allow specified frontend URLs
- **Protected Routes**: All API endpoints require valid Firebase token + admin role

## Database Structure

Before using admin panel, ensure these collections exist in Firestore:

1. **users** - User profiles
   - Fields: fullName, email, achievements[], unlockedVideos[], totalSessionTime, videoWatchTime, isUserRegistrationComplete

2. **videos** - Meditation content
   - Fields: title, titleSi, youtubeId, youtubeIdSi, duration, sessionNumber

3. **userProgress** - Video completion tracking
   - Fields: userId, videoId, progress (0-1), completed

4. **assessments** - Optional psychological assessments
   - Fields: userId, type (DASS21/MAAS/PWS18), answers, score

## Building for Production

### Backend

```bash
cd backend
npm run build
npm start
```

### Frontend

```bash
cd frontend
npm run build
npm preview
```

## Troubleshooting

### Backend won't start

- Check Firebase credentials in `.env`
- Verify Node.js version (16+)
- Check port 3001 is not in use: `lsof -i :3001`

### Frontend can't connect to backend

- Verify backend is running on port 3001
- Check `VITE_API_URL` in `.env.local`
- Verify CORS origins in backend `.env`

### Authentication fails

- Verify user is in same Firebase project
- Check admin UID is correctly set in `ADMIN_UIDS`
- Confirm Firebase credentials are correct

### Firestore connection issues

- Verify service account has Firestore permissions
- Check `FIREBASE_PROJECT_ID` matches Firebase console
- Ensure Firestore database is created

## Next Steps

1. Set up CI/CD for automatic deployments
2. Add real-time charts and advanced analytics
3. Implement audit logging
4. Add email notifications
5. Create backup/restore functionality
6. Implement multi-language admin UI

## Support

For issues or questions, refer to:

- [Firebase Documentation](https://firebase.google.com/docs)
- [React Documentation](https://react.dev)
- [Express.js Guide](https://expressjs.com)
