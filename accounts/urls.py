from django.urls import path
from .views import (
    UserRegistrationView, EmailLoginView, OTPLoginRequestView,
    OTPLoginVerifyView, GoogleAuthView, FacebookAuthView, PasswordChangeView,
    PasswordResetRequestView, PasswordResetConfirmView,
    UserProfileView, KYCUploadView, KYCStatusView, ResendVerificationEmailView,
    ProfileImageUploadView, RefreshSocialImageView, LogoutView,
    CheckEmailView, ResendOTPView, SetPasswordView, OAuthConfigView,
    EmailChangeRequestView, EmailChangeConfirmView
)

app_name = 'accounts'

urlpatterns = [
    # Public configuration endpoint
    path('oauth/config/', OAuthConfigView.as_view(), name='oauth-config'),
    
    # Authentication URLs
    path('check-email/', CheckEmailView.as_view(), name='check-email'),
    path('register/', UserRegistrationView.as_view(), name='register'),
    path('login/email/', EmailLoginView.as_view(), name='email-login'),
    path('login/otp/request/', OTPLoginRequestView.as_view(), name='otp-request'),
    path('login/otp/verify/', OTPLoginVerifyView.as_view(), name='otp-verify'),
    path('login/otp/resend/', ResendOTPView.as_view(), name='otp-resend'),
    path('login/google/', GoogleAuthView.as_view(), name='google-login'),
    path('login/facebook/', FacebookAuthView.as_view(), name='facebook-login'),
    path('logout/', LogoutView.as_view(), name='logout'),
    
    # Password Management URLs
    path('password/set/', SetPasswordView.as_view(), name='set-password'),
    path('password/change/', PasswordChangeView.as_view(), name='password-change'),
    path('password/reset/request/', PasswordResetRequestView.as_view(), name='password-reset-request'),
    path('password/reset/confirm/', PasswordResetConfirmView.as_view(), name='password-reset-confirm'),
    
    # Profile URLs
    path('profile/', UserProfileView.as_view(), name='profile'),
    path('profile/image/', ProfileImageUploadView.as_view(), name='profile-image'),
    path('profile/image/refresh-social/', RefreshSocialImageView.as_view(), name='refresh-social-image'),
    path('profile/kyc/', KYCUploadView.as_view(), name='kyc-upload'),
    path('profile/kyc/status/', KYCStatusView.as_view(), name='kyc-status'),
    path('email/resend-verification/', ResendVerificationEmailView.as_view(), name='resend-verification'),
    path('email/change/request/', EmailChangeRequestView.as_view(), name='email-change-request'),
    path('email/change/confirm/', EmailChangeConfirmView.as_view(), name='email-change-confirm'),
]
