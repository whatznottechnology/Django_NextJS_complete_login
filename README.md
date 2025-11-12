# SignupLogin System - Production-Level Authentication System

A complete, production-ready authentication and user management system built with Django (backend) and Next.js (frontend).

## 🚀 Features

### Authentication
- **Email/Password Login** - Traditional authentication with encrypted passwords
- **Email OTP Login** - Passwordless login with one-time passwords
- **Google OAuth** - Social authentication with Google (admin-configurable)
- **Extensible Social Auth** - Framework for Facebook, Apple, and other providers

### User Management
- **Auto-generated Usernames** - Unique usernames created from email
- **Email Verification** - OTP-based email verification
- **Password Management** - Change password, forgot password with OTP
- **Profile Management** - Complete user profile with image, contact, address
- **KYC System** - Document upload and verification workflow

### Admin Features
- **User Management** - Block/unblock users, verify emails, approve KYC
- **Social Auth Config** - Manage OAuth credentials from admin panel
- **Email Settings** - Configure SMTP settings from admin panel
- **Comprehensive Dashboard** - Full control over users and settings

### Security
- **JWT Authentication** - Secure token-based authentication
- **Password Validation** - Strong password requirements
- **CORS Protection** - Configured for production security
- **Rate Limiting Ready** - Prepared for rate limiting implementation

## 📋 Prerequisites

- Python 3.12+
- Node.js 18+
- npm or yarn

## 🛠️ Backend Setup (Django)

### 1. Navigate to Project Directory
```bash
cd c:\Users\pmihu\OneDrive\Desktop\django_next_login
```

### 2. Activate Virtual Environment
```bash
.\venv\Scripts\Activate.ps1
```

### 3. Apply Migrations
```bash
python manage.py migrate
```

### 4. Create Superuser
```bash
python manage.py createsuperuser
```

### 5. Run Development Server
```bash
python manage.py runserver
```

Backend will be available at: `http://localhost:8000`

### 6. Access Admin Panel
Visit: `http://localhost:8000/admin`

## 🎨 Frontend Setup (Next.js)

### 1. Navigate to Frontend Directory
```bash
cd frontend
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Run Development Server
```bash
npm run dev
```

Frontend will be available at: `http://localhost:3000`

## 📡 API Endpoints

### Authentication
- `POST /api/accounts/register/` - User registration
- `POST /api/accounts/login/email/` - Email/password login
- `POST /api/accounts/login/otp/request/` - Request OTP for login
- `POST /api/accounts/login/otp/verify/` - Verify OTP and login
- `POST /api/accounts/login/google/` - Google OAuth login
- `POST /api/accounts/logout/` - Logout

### Password Management
- `POST /api/accounts/password/change/` - Change password (authenticated)
- `POST /api/accounts/password/reset/request/` - Request password reset
- `POST /api/accounts/password/reset/confirm/` - Confirm password reset with OTP

### Profile Management
- `GET /api/accounts/profile/` - Get user profile (authenticated)
- `PUT /api/accounts/profile/` - Update user profile (authenticated)
- `DELETE /api/accounts/profile/` - Delete account (authenticated)
- `POST /api/accounts/profile/kyc/` - Upload KYC documents (authenticated)
- `POST /api/accounts/email/resend-verification/` - Resend verification email

### Token Management
- `POST /api/token/refresh/` - Refresh access token

## 🔧 Configuration

### Backend Environment (.env)
```env
SECRET_KEY=your-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1

# Email Settings
EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=your-email@gmail.com
EMAIL_HOST_PASSWORD=your-app-password
DEFAULT_FROM_EMAIL=noreply@example.com
```

### Frontend Environment (.env.local)
```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
```

## 📱 Frontend Pages

- `/` - Homepage
- `/signup` - User registration
- `/login` - User login (email/password or OTP)
- `/profile` - User profile view
- `/account-settings` - Account management (profile, password, delete)
- `/forgot-password` - Password reset flow

## 🎯 Admin Panel Configuration

### 1. Configure Email Settings
1. Go to Admin Panel → Email Settings
2. Click "Add Email Settings"
3. Enter SMTP configuration
4. Mark as active

### 2. Configure Google OAuth
1. Go to Admin Panel → Social Auth Providers
2. Click "Add Social Auth Provider"
3. Select "Google"
4. Enter Client ID and Client Secret from Google Cloud Console
5. Mark as active

### 3. User Management
1. Go to Admin Panel → Users
2. View all users with filters
3. Actions available:
   - Block/Unblock users
   - Verify emails
   - Verify KYC documents
   - Edit user details

## 🏗️ Project Structure

```
django_next_login/
├── backend/                 # Django project settings
│   ├── settings.py         # Main settings
│   ├── urls.py            # URL configuration
│   └── wsgi.py            # WSGI config
├── accounts/               # Accounts app
│   ├── models.py          # User, OTP, SocialAuth models
│   ├── views.py           # API views
│   ├── serializers.py     # DRF serializers
│   ├── admin.py           # Admin configuration
│   ├── urls.py            # App URLs
│   └── utils.py           # Helper functions
├── frontend/              # Next.js frontend
│   ├── app/              # App router pages
│   │   ├── page.tsx      # Homepage
│   │   ├── login/        # Login page
│   │   ├── signup/       # Signup page
│   │   ├── profile/      # Profile page
│   │   └── account-settings/ # Settings page
│   ├── components/       # React components
│   │   └── Navbar.tsx   # Navigation
│   ├── contexts/        # React contexts
│   │   └── AuthContext.tsx # Auth state
│   └── lib/            # Utilities
│       ├── api.ts      # API client
│       ├── types.ts    # TypeScript types
│       └── constants.ts # Constants
├── media/              # Uploaded files
├── logs/               # Application logs
├── requirements.txt    # Python dependencies
└── README.md          # This file
```

## 🔐 Security Features

1. **JWT Tokens** - Short-lived access tokens, long-lived refresh tokens
2. **Password Hashing** - Django's PBKDF2 algorithm
3. **CORS Protection** - Configured for frontend domain
4. **CSRF Protection** - Enabled for forms
5. **SQL Injection Prevention** - Django ORM parameterized queries
6. **XSS Protection** - React's built-in escaping

## 🧪 Testing the Application

### Test User Registration
1. Go to `http://localhost:3000/signup`
2. Fill in email, name, and password
3. Check console/email for OTP code
4. Enter OTP to verify email
5. You'll be logged in automatically

### Test Email Login
1. Go to `http://localhost:3000/login`
2. Select "Password" tab
3. Enter email and password
4. Click "Login"

### Test OTP Login
1. Go to `http://localhost:3000/login`
2. Select "OTP" tab
3. Enter email
4. Check console/email for OTP
5. Enter OTP to login

### Test Profile Update
1. Login to your account
2. Click on profile dropdown → "Account Settings"
3. Update profile information
4. Click "Update Profile"

### Test Password Change
1. Go to Account Settings
2. Click "Password" tab
3. Enter old and new passwords
4. Click "Change Password"

## 🚀 Production Deployment

### Backend (Django)

1. Update settings for production:
   ```python
   DEBUG = False
   ALLOWED_HOSTS = ['yourdomain.com']
   ```

2. Collect static files:
   ```bash
   python manage.py collectstatic
   ```

3. Use production WSGI server (Gunicorn):
   ```bash
   pip install gunicorn
   gunicorn backend.wsgi:application
   ```

4. Set up database (PostgreSQL recommended)
5. Configure HTTPS
6. Set up email service (SendGrid, AWS SES, etc.)

### Frontend (Next.js)

1. Build for production:
   ```bash
   npm run build
   ```

2. Start production server:
   ```bash
   npm start
   ```

3. Or deploy to Vercel/Netlify for best performance

## 📝 Future Enhancements

- [ ] Mobile number signup/login
- [ ] Two-factor authentication (2FA)
- [ ] Facebook OAuth integration
- [ ] Apple OAuth integration
- [ ] User activity logs
- [ ] Session management
- [ ] Rate limiting
- [ ] Email templates with HTML
- [ ] SMS OTP support
- [ ] Biometric authentication support

## 🤝 Support

For issues or questions, please check:
1. Django documentation: https://docs.djangoproject.com/
2. Next.js documentation: https://nextjs.org/docs
3. DRF documentation: https://www.django-rest-framework.org/

## 📄 License

This project is created for demonstration and educational purposes.

---

**Built with ❤️ by a Top 1% Full Stack Developer**
