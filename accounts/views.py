from rest_framework import status, generics, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView
from django.contrib.auth import login
from django.utils import timezone
from django.conf import settings
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
from .models import User, SocialAuthProvider, OTPToken
from .serializers import (
    UserSerializer, UserRegistrationSerializer, EmailLoginSerializer,
    OTPLoginRequestSerializer, OTPVerifySerializer, GoogleAuthSerializer,
    PasswordChangeSerializer, PasswordResetRequestSerializer,
    PasswordResetConfirmSerializer, UserProfileUpdateSerializer,
    KYCUploadSerializer
)
from .utils import create_otp_token, send_welcome_email
import logging
import os

logger = logging.getLogger(__name__)


def get_tokens_for_user(user):
    """Generate JWT tokens for user"""
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }


class CheckEmailView(APIView):
    """API endpoint to check if email exists and how user can login"""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        email = request.data.get('email')
        
        if not email:
            return Response({'email': ['Email is required']}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            user = User.objects.get(email=email)
            
            login_methods = []
            
            # Check if user has manually set password (not auto-generated from social login)
            if user.has_password:
                login_methods.append('password')
            
            # Check social auth methods
            if user.google_id:
                login_methods.append('google')
            if user.facebook_id:
                login_methods.append('facebook')
            
            # OTP is always available
            login_methods.append('otp')
            
            return Response({
                'exists': True,
                'email': email,
                'login_methods': login_methods,
                'message': f"Account exists. You can login with: {', '.join(login_methods)}"
            }, status=status.HTTP_200_OK)
            
        except User.DoesNotExist:
            return Response({
                'exists': False,
                'email': email,
                'message': 'No account found with this email. You can sign up.'
            }, status=status.HTTP_200_OK)


class UserRegistrationView(APIView):
    """API endpoint for user registration"""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = UserRegistrationSerializer(data=request.data)
        
        if serializer.is_valid():
            user = serializer.save()
            
            return Response({
                'message': 'Registration successful. Please check your email for verification code.',
                'user': UserSerializer(user, context={'request': request}).data,
                'email': user.email
            }, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class EmailLoginView(APIView):
    """API endpoint for email/password login"""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = EmailLoginSerializer(data=request.data)
        
        if serializer.is_valid():
            user = serializer.validated_data['user']
            
            # Update last login
            user.last_login = timezone.now()
            user.save(update_fields=['last_login'])
            
            tokens = get_tokens_for_user(user)
            
            return Response({
                'message': 'Login successful',
                'user': UserSerializer(user, context={'request': request}).data,
                'tokens': tokens
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class OTPLoginRequestView(APIView):
    """API endpoint to request OTP for login - creates account if doesn't exist"""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        email = request.data.get('email')
        
        if not email:
            return Response({'email': ['Email is required']}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            # Check if user exists, if not create one
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    'is_email_verified': False
                }
            )
            
            # Create and send OTP
            create_otp_token(user, purpose='login' if not created else 'signup')
            
            return Response({
                'message': 'OTP sent to your email',
                'email': email,
                'is_new_user': created
            }, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"Error in OTP login request: {e}")
            return Response({'error': 'Failed to send OTP'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class OTPLoginVerifyView(APIView):
    """API endpoint to verify OTP and login"""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = OTPVerifySerializer(data=request.data)
        
        if serializer.is_valid():
            user = serializer.validated_data['user']
            purpose = serializer.validated_data.get('purpose', 'login')
            
            # Update last login for login purpose
            if purpose == 'login':
                user.last_login = timezone.now()
                user.save(update_fields=['last_login'])
                
                tokens = get_tokens_for_user(user)
                
                return Response({
                    'message': 'Login successful',
                    'user': UserSerializer(user, context={'request': request}).data,
                    'tokens': tokens
                }, status=status.HTTP_200_OK)
            
            # Email verification
            elif purpose in ['signup', 'email_verification']:
                user.is_email_verified = True
                user.email_verified_at = timezone.now()
                user.save(update_fields=['is_email_verified', 'email_verified_at'])
                
                # Send welcome email for signup
                if purpose == 'signup':
                    send_welcome_email(user)
                    tokens = get_tokens_for_user(user)
                    
                    return Response({
                        'message': 'Email verified successfully. Welcome!',
                        'user': UserSerializer(user, context={'request': request}).data,
                        'tokens': tokens
                    }, status=status.HTTP_200_OK)
                
                return Response({
                    'message': 'Email verified successfully',
                    'user': UserSerializer(user).data
                }, status=status.HTTP_200_OK)
            
            return Response({
                'message': 'OTP verified successfully'
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class GoogleAuthView(APIView):
    """API endpoint for Google OAuth authentication"""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = GoogleAuthSerializer(data=request.data)
        
        if serializer.is_valid():
            token = serializer.validated_data['token']
            
            try:
                # Get Google OAuth settings from database
                google_provider = SocialAuthProvider.objects.filter(
                    name='google',
                    is_active=True
                ).first()
                
                if not google_provider:
                    logger.error("Google provider not found or not active")
                    return Response({
                        'error': 'Google authentication is not configured'
                    }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
                
                logger.info(f"Verifying Google token with Client ID: {google_provider.client_id[:20]}...")
                
                # Verify the Google token
                idinfo = id_token.verify_oauth2_token(
                    token,
                    google_requests.Request(),
                    google_provider.client_id
                )
                
                logger.info(f"Token verified successfully. Email: {idinfo.get('email')}")
                
                # Get user info from token
                email = idinfo.get('email')
                google_id = idinfo.get('sub')
                first_name = idinfo.get('given_name', '')
                last_name = idinfo.get('family_name', '')
                profile_image_url = idinfo.get('picture', '')
                
                # Check if user exists
                user, created = User.objects.get_or_create(
                    email=email,
                    defaults={
                        'google_id': google_id,
                        'first_name': first_name,
                        'last_name': last_name,
                        'profile_image_url': profile_image_url,
                        'is_email_verified': True,
                        'email_verified_at': timezone.now()
                    }
                )
                
                logger.info(f"User {'created' if created else 'found'}: {email}")
                
                # Update user information if needed
                if not created:
                    update_fields = []
                    if not user.google_id:
                        user.google_id = google_id
                        update_fields.append('google_id')
                    if not user.is_email_verified:
                        user.is_email_verified = True
                        user.email_verified_at = timezone.now()
                        update_fields.extend(['is_email_verified', 'email_verified_at'])
                    # Only update Google profile image if user has NO custom uploaded image
                    # This respects user's custom image choice over Google profile picture
                    if profile_image_url and not user.has_custom_image:
                        user.profile_image_url = profile_image_url
                        update_fields.append('profile_image_url')
                    if update_fields:
                        user.save(update_fields=update_fields)
                
                if user.is_blocked:
                    logger.warning(f"Blocked user attempted login: {email}")
                    return Response({
                        'error': 'Your account has been blocked'
                    }, status=status.HTTP_403_FORBIDDEN)
                
                # Update last login
                user.last_login = timezone.now()
                user.save(update_fields=['last_login'])
                
                # Send welcome email for new users
                if created:
                    send_welcome_email(user)
                
                tokens = get_tokens_for_user(user)
                
                logger.info(f"Authentication successful for: {email}")
                
                return Response({
                    'message': 'Google authentication successful',
                    'user': UserSerializer(user, context={'request': request}).data,
                    'tokens': tokens,
                    'is_new_user': created
                }, status=status.HTTP_200_OK)
                
            except ValueError as e:
                logger.error(f"Google token verification failed: {e}")
                logger.error(f"Token (first 50 chars): {token[:50]}...")
                return Response({
                    'error': 'Invalid Google token',
                    'details': str(e)
                }, status=status.HTTP_400_BAD_REQUEST)
            except Exception as e:
                logger.error(f"Google authentication error: {type(e).__name__}: {e}")
                import traceback
                logger.error(traceback.format_exc())
                return Response({
                    'error': 'Authentication failed',
                    'details': str(e)
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class FacebookAuthView(APIView):
    """API endpoint for Facebook OAuth authentication"""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        access_token = request.data.get('access_token')
        user_id = request.data.get('user_id')
        
        if not access_token or not user_id:
            return Response({
                'error': 'access_token and user_id are required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            # Get Facebook OAuth settings from database
            facebook_provider = SocialAuthProvider.objects.filter(
                name='facebook',
                is_active=True
            ).first()
            
            if not facebook_provider:
                return Response({
                    'error': 'Facebook authentication is not configured'
                }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
            
            # Verify token with Facebook Graph API
            import requests as http_requests
            verify_url = f'https://graph.facebook.com/me?access_token={access_token}&fields=id,email,first_name,last_name,picture.type(large)'
            fb_response = http_requests.get(verify_url)
            
            if fb_response.status_code != 200:
                return Response({
                    'error': 'Invalid Facebook token'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            fb_data = fb_response.json()
            
            # Verify user_id matches
            if fb_data.get('id') != user_id:
                return Response({
                    'error': 'User ID mismatch'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            email = fb_data.get('email')
            if not email:
                return Response({
                    'error': 'Email not provided by Facebook. Please grant email permission.'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            facebook_id = fb_data.get('id')
            first_name = fb_data.get('first_name', '')
            last_name = fb_data.get('last_name', '')
            profile_image_url = fb_data.get('picture', {}).get('data', {}).get('url', '')
            
            # Check if user exists
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    'facebook_id': facebook_id,
                    'first_name': first_name,
                    'last_name': last_name,
                    'profile_image_url': profile_image_url,
                    'is_email_verified': True,
                    'email_verified_at': timezone.now()
                }
            )
            
            # Update user information if needed
            if not created:
                update_fields = []
                if not user.facebook_id:
                    user.facebook_id = facebook_id
                    update_fields.append('facebook_id')
                if not user.is_email_verified:
                    user.is_email_verified = True
                    user.email_verified_at = timezone.now()
                    update_fields.extend(['is_email_verified', 'email_verified_at'])
                # Only update Facebook profile image if user has NO custom uploaded image
                if profile_image_url and not user.has_custom_image:
                    user.profile_image_url = profile_image_url
                    update_fields.append('profile_image_url')
                if update_fields:
                    user.save(update_fields=update_fields)
            
            if user.is_blocked:
                return Response({
                    'error': 'Your account has been blocked'
                }, status=status.HTTP_403_FORBIDDEN)
            
            # Update last login
            user.last_login = timezone.now()
            user.save(update_fields=['last_login'])
            
            # Send welcome email for new users
            if created:
                send_welcome_email(user)
            
            tokens = get_tokens_for_user(user)
            
            return Response({
                'message': 'Facebook authentication successful',
                'user': UserSerializer(user, context={'request': request}).data,
                'tokens': tokens,
                'is_new_user': created
            }, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"Facebook authentication error: {e}")
            return Response({
                'error': 'Authentication failed'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class PasswordChangeView(APIView):
    """API endpoint for changing password"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data, context={'request': request})
        
        if serializer.is_valid():
            user = request.user
            user.set_password(serializer.validated_data['new_password'])
            user.save()
            
            return Response({
                'message': 'Password changed successfully'
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class PasswordResetRequestView(APIView):
    """API endpoint for requesting password reset"""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        
        if serializer.is_valid():
            email = serializer.validated_data['email']
            
            try:
                user = User.objects.get(email=email)
                create_otp_token(user, purpose='password_reset')
            except User.DoesNotExist:
                # Don't reveal that user doesn't exist
                pass
            
            return Response({
                'message': 'If an account exists with this email, you will receive a password reset code.'
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class PasswordResetConfirmView(APIView):
    """API endpoint for confirming password reset"""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        
        if serializer.is_valid():
            user = serializer.validated_data['user']
            user.set_password(serializer.validated_data['new_password'])
            user.password_manually_set = True  # Mark that user manually set password
            user.save()
            
            return Response({
                'message': 'Password reset successful. You can now login with your new password.'
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class UserProfileView(APIView):
    """API endpoint for getting and updating user profile"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def get(self, request):
        serializer = UserSerializer(request.user, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)
    
    def put(self, request):
        serializer = UserProfileUpdateSerializer(
            request.user,
            data=request.data,
            partial=True,
            context={'request': request}
        )
        
        if serializer.is_valid():
            serializer.save()
            return Response({
                'message': 'Profile updated successfully',
                'user': UserSerializer(request.user, context={'request': request}).data
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    def delete(self, request):
        """Delete user account"""
        user = request.user
        user.is_active = False
        user.save()
        
        return Response({
            'message': 'Account deactivated successfully'
        }, status=status.HTTP_200_OK)


class KYCUploadView(APIView):
    """API endpoint for uploading KYC documents"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        serializer = KYCUploadSerializer(
            request.user,
            data=request.data,
            partial=True,
            context={'request': request}
        )
        
        if serializer.is_valid():
            serializer.save()
            return Response({
                'message': 'KYC document uploaded successfully. Pending verification.',
                'user': UserSerializer(request.user, context={'request': request}).data
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ResendVerificationEmailView(APIView):
    """API endpoint to resend verification email"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        user = request.user
        
        if user.is_email_verified:
            return Response({
                'message': 'Email is already verified'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        create_otp_token(user, purpose='email_verification')
        
        return Response({
            'message': 'Verification email sent'
        }, status=status.HTTP_200_OK)


class ProfileImageUploadView(APIView):
    """
    API endpoint for uploading/updating/deleting profile image
    
    Image Priority System:
    1. Custom uploaded image (has_custom_image=True) - Highest priority
    2. Social media URL (Google/Facebook) - Second priority
    3. First letter avatar - Default fallback
    
    Upload Behavior:
    - Sets has_custom_image=True
    - Saves to profile_image field
    - Keeps profile_image_url for fallback
    
    Delete Behavior:
    - First delete: Removes custom image, shows social URL (if exists)
    - Second delete: Removes social URL, shows first letter
    - has_custom_image=False after first delete
    """
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        if 'profile_image' not in request.FILES:
            return Response({
                'error': 'No image file provided'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        user = request.user
        profile_image = request.FILES['profile_image']
        
        # Validate file size (max 5MB)
        if profile_image.size > 5 * 1024 * 1024:
            return Response({
                'error': 'Image size should not exceed 5MB'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate file type
        allowed_types = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif']
        if profile_image.content_type not in allowed_types:
            return Response({
                'error': 'Invalid file type. Only JPEG, PNG, and GIF are allowed.'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Delete old custom image if exists
        if user.profile_image:
            old_image_path = os.path.join(settings.MEDIA_ROOT, str(user.profile_image))
            if os.path.exists(old_image_path):
                os.remove(old_image_path)
        
        # Save new custom image and mark as custom
        user.profile_image = profile_image
        user.has_custom_image = True
        user.save(update_fields=['profile_image', 'has_custom_image'])
        
        return Response({
            'message': 'Profile image uploaded successfully',
            'user': UserSerializer(request.user, context={'request': request}).data
        }, status=status.HTTP_200_OK)
    
    def delete(self, request):
        """
        Remove profile image with cascading logic:
        1. If has custom image -> remove it, show social URL
        2. If no custom but has social URL -> remove it, show letter
        3. If no images -> nothing to remove
        """
        user = request.user
        
        # Case 1: Remove custom uploaded image
        if user.has_custom_image and user.profile_image:
            image_path = os.path.join(settings.MEDIA_ROOT, str(user.profile_image))
            if os.path.exists(image_path):
                os.remove(image_path)
            user.profile_image = None
            user.has_custom_image = False
            user.save(update_fields=['profile_image', 'has_custom_image'])
            
            # Refresh user from database to ensure updated data
            user.refresh_from_db()
            
            return Response({
                'message': 'Custom profile image removed. Showing social media image.' if user.profile_image_url else 'Profile image removed.',
                'user': UserSerializer(user, context={'request': request}).data
            }, status=status.HTTP_200_OK)
        
        # Case 2: Remove social media URL
        elif user.profile_image_url:
            user.profile_image_url = None
            user.save(update_fields=['profile_image_url'])
            
            # Refresh user from database to ensure updated data
            user.refresh_from_db()
            
            return Response({
                'message': 'Social media image removed. Showing default avatar.',
                'user': UserSerializer(user, context={'request': request}).data
            }, status=status.HTTP_200_OK)
        
        # Case 3: No image to remove
        return Response({
            'message': 'No profile image to remove'
        }, status=status.HTTP_400_BAD_REQUEST)


class RefreshSocialImageView(APIView):
    """
    API endpoint to fetch/refresh profile image from connected social accounts
    
    This allows users to:
    - Re-fetch their Google/Facebook profile image
    - Update to latest social media profile picture
    - Only works if social account is connected (google_id or facebook_id exists)
    """
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        user = request.user
        provider = request.data.get('provider', 'google')  # Default to Google
        
        if provider == 'google' and user.google_id:
            # For existing Google users, we need to re-authenticate to get fresh image
            # Frontend should handle Google OAuth flow and send new token
            token = request.data.get('token')
            if not token:
                return Response({
                    'error': 'Google token required to fetch profile image'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            try:
                from google.oauth2 import id_token
                from google.auth.transport import requests as google_requests
                from .models import SocialAuthProvider
                
                google_provider = SocialAuthProvider.objects.filter(
                    name='google',
                    is_active=True
                ).first()
                
                if not google_provider:
                    return Response({
                        'error': 'Google authentication is not configured'
                    }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
                
                # Verify token and get fresh user info
                idinfo = id_token.verify_oauth2_token(
                    token,
                    google_requests.Request(),
                    google_provider.client_id
                )
                
                profile_image_url = idinfo.get('picture', '')
                
                if profile_image_url:
                    # If user has custom image, remove it and switch to Google image
                    if user.has_custom_image and user.profile_image:
                        # Delete the physical file
                        image_path = os.path.join(settings.MEDIA_ROOT, str(user.profile_image))
                        if os.path.exists(image_path):
                            os.remove(image_path)
                        user.profile_image = None
                        user.has_custom_image = False
                    
                    # Update profile_image_url with latest Google image
                    user.profile_image_url = profile_image_url
                    user.save(update_fields=['profile_image', 'profile_image_url', 'has_custom_image'])
                    
                    return Response({
                        'message': 'Google profile image synced successfully',
                        'user': UserSerializer(user, context={'request': request}).data
                    }, status=status.HTTP_200_OK)
                
                return Response({
                    'error': 'No profile image found in Google account'
                }, status=status.HTTP_404_NOT_FOUND)
                
            except ValueError as e:
                logger.error(f'Google token verification failed: {str(e)}')
                return Response({
                    'error': 'Invalid Google token'
                }, status=status.HTTP_400_BAD_REQUEST)
            except Exception as e:
                logger.error(f'Failed to refresh Google image: {str(e)}')
                return Response({
                    'error': f'Failed to sync with Google: {str(e)}'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        elif provider == 'facebook' and user.facebook_id:
            # Facebook image refresh - requires access token from frontend
            access_token = request.data.get('token')
            if not access_token:
                return Response({
                    'error': 'Facebook access token required to fetch profile image'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            try:
                import requests as http_requests
                
                # Fetch user profile picture from Facebook
                picture_url = f'https://graph.facebook.com/me/picture?access_token={access_token}&redirect=0&type=large&width=500&height=500'
                fb_response = http_requests.get(picture_url)
                
                if fb_response.status_code != 200:
                    return Response({
                        'error': 'Invalid Facebook access token'
                    }, status=status.HTTP_400_BAD_REQUEST)
                
                fb_data = fb_response.json()
                profile_image_url = fb_data.get('data', {}).get('url', '')
                
                if profile_image_url:
                    # If user has custom image, remove it and switch to Facebook image
                    if user.has_custom_image and user.profile_image:
                        # Delete the physical file
                        image_path = os.path.join(settings.MEDIA_ROOT, str(user.profile_image))
                        if os.path.exists(image_path):
                            os.remove(image_path)
                        user.profile_image = None
                        user.has_custom_image = False
                    
                    # Update profile_image_url with latest Facebook image
                    user.profile_image_url = profile_image_url
                    user.save(update_fields=['profile_image', 'profile_image_url', 'has_custom_image'])
                    
                    return Response({
                        'message': 'Facebook profile image synced successfully',
                        'user': UserSerializer(user, context={'request': request}).data
                    }, status=status.HTTP_200_OK)
                
                return Response({
                    'error': 'No profile image found in Facebook account'
                }, status=status.HTTP_404_NOT_FOUND)
                
            except Exception as e:
                logger.error(f'Failed to refresh Facebook image: {str(e)}')
                return Response({
                    'error': f'Failed to sync with Facebook: {str(e)}'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        else:
            return Response({
                'error': f'No {provider} account connected to this user'
            }, status=status.HTTP_400_BAD_REQUEST)


class LogoutView(APIView):
    """API endpoint for logout (client-side token removal)"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        return Response({
            'message': 'Logged out successfully'
        }, status=status.HTTP_200_OK)


class ResendOTPView(APIView):
    """API endpoint to resend OTP"""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        email = request.data.get('email')
        purpose = request.data.get('purpose', 'login')
        
        if not email:
            return Response({'email': ['Email is required']}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            user = User.objects.get(email=email)
            
            # Create and send new OTP
            create_otp_token(user, purpose=purpose)
            
            return Response({
                'message': 'OTP resent successfully',
                'email': email
            }, status=status.HTTP_200_OK)
            
        except User.DoesNotExist:
            return Response({
                'error': 'User not found'
            }, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            logger.error(f"Error resending OTP: {e}")
            return Response({
                'error': 'Failed to resend OTP'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class SetPasswordView(APIView):
    """API endpoint for social login users to set password"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        user = request.user
        new_password = request.data.get('new_password')
        new_password2 = request.data.get('new_password2')
        
        if not new_password or not new_password2:
            return Response({
                'error': 'Both password fields are required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        if new_password != new_password2:
            return Response({
                'error': 'Passwords do not match'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Validate password strength
        from django.contrib.auth.password_validation import validate_password
        try:
            validate_password(new_password, user)
        except Exception as e:
            return Response({
                'error': str(e)
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Set the password
        user.set_password(new_password)
        user.password_manually_set = True  # Mark that password was manually set
        user.save(update_fields=['password', 'password_manually_set'])
        
        return Response({
            'message': 'Password set successfully. You can now login with email and password.'
        }, status=status.HTTP_200_OK)


class OAuthConfigView(APIView):
    """Public API endpoint to fetch OAuth provider configurations (client IDs only)"""
    
    permission_classes = [permissions.AllowAny]
    
    def get(self, request):
        """Return active OAuth provider client IDs for frontend use"""
        try:
            providers = SocialAuthProvider.objects.filter(is_active=True)
            
            config = {}
            for provider in providers:
                # Only expose client_id, never expose client_secret
                config[provider.name] = {
                    'client_id': provider.client_id,
                    'is_active': provider.is_active
                }
            
            return Response(config, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"Error fetching OAuth config: {e}")
            return Response({
                'error': 'Failed to fetch OAuth configuration'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class KYCStatusView(APIView):
    """API endpoint to get KYC status and document information"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def get(self, request):
        user = request.user
        return Response({
            'kyc_status': user.kyc_status,
            'kyc_document_type': user.kyc_document_type,
            'kyc_rejection_reason': user.kyc_rejection_reason,
            'kyc_submitted_at': user.kyc_submitted_at,
            'kyc_verified_at': user.kyc_verified_at,
        }, status=status.HTTP_200_OK)


class EmailChangeRequestView(APIView):
    """API endpoint to request email change (sends OTP to new email)"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        from .serializers import EmailChangeRequestSerializer
        from .utils import send_email_change_otp
        from datetime import timedelta
        
        serializer = EmailChangeRequestSerializer(data=request.data, context={'request': request})
        
        if serializer.is_valid():
            new_email = serializer.validated_data['new_email']
            
            # Generate OTP for new email
            otp_code = OTPToken.generate_otp()
            expires_at = timezone.now() + timedelta(minutes=10)
            
            # Store OTP with new email in purpose field for verification
            # We'll use a special format: "email_change:{new_email}"
            OTPToken.objects.create(
                user=request.user,
                otp_code=otp_code,
                purpose=f'email_change:{new_email}',
                expires_at=expires_at
            )
            
            # Send OTP to new email
            send_email_change_otp(new_email, otp_code, request.user.get_short_name())
            
            return Response({
                'message': f'Verification code sent to {new_email}',
                'new_email': new_email
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class EmailChangeConfirmView(APIView):
    """API endpoint to confirm email change with OTP"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        from .serializers import EmailChangeConfirmSerializer
        
        serializer = EmailChangeConfirmSerializer(data=request.data)
        
        if serializer.is_valid():
            new_email = serializer.validated_data['new_email']
            otp_code = serializer.validated_data['otp_code']
            user = request.user
            
            try:
                # Find OTP token with special purpose format
                otp_token = OTPToken.objects.get(
                    user=user,
                    otp_code=otp_code,
                    purpose=f'email_change:{new_email}',
                    is_used=False
                )
                
                if not otp_token.is_valid():
                    return Response({
                        'error': 'OTP has expired. Please request a new one.'
                    }, status=status.HTTP_400_BAD_REQUEST)
                
                # Mark OTP as used
                otp_token.is_used = True
                otp_token.save()
                
                # Update user email
                old_email = user.email
                user.email = new_email
                user.is_email_verified = True
                user.email_verified_at = timezone.now()
                user.save(update_fields=['email', 'is_email_verified', 'email_verified_at'])
                
                logger.info(f"Email changed for user from {old_email} to {new_email}")
                
                return Response({
                    'message': 'Email changed successfully',
                    'user': UserSerializer(user, context={'request': request}).data
                }, status=status.HTTP_200_OK)
                
            except OTPToken.DoesNotExist:
                return Response({
                    'error': 'Invalid OTP code'
                }, status=status.HTTP_400_BAD_REQUEST)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
