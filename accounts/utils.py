from django.core.mail import send_mail
from django.conf import settings
from django.utils import timezone
from datetime import timedelta
from .models import OTPToken, EmailSettings
import logging

logger = logging.getLogger(__name__)


def get_active_email_settings():
    """Get the active email settings from database"""
    try:
        return EmailSettings.objects.filter(is_active=True).first()
    except Exception as e:
        logger.error(f"Error getting email settings: {e}")
        return None


def send_otp_email(user, otp_code, purpose='login'):
    """Send OTP email to user"""
    
    subject_map = {
        'login': 'Your Login OTP Code',
        'signup': 'Verify Your Email Address',
        'password_reset': 'Reset Your Password',
        'email_verification': 'Verify Your Email',
    }
    
    message_map = {
        'login': f'Your OTP code for login is: {otp_code}\n\nThis code will expire in 10 minutes.\n\nIf you did not request this code, please ignore this email.',
        'signup': f'Welcome! Your verification code is: {otp_code}\n\nPlease enter this code to verify your email address.\n\nThis code will expire in 10 minutes.',
        'password_reset': f'Your password reset code is: {otp_code}\n\nEnter this code to reset your password.\n\nThis code will expire in 10 minutes.\n\nIf you did not request a password reset, please ignore this email.',
        'email_verification': f'Your email verification code is: {otp_code}\n\nThis code will expire in 10 minutes.',
    }
    
    subject = subject_map.get(purpose, 'Your OTP Code')
    message = message_map.get(purpose, f'Your OTP code is: {otp_code}')
    
    try:
        email_settings = get_active_email_settings()
        from_email = email_settings.from_email if email_settings else settings.DEFAULT_FROM_EMAIL
        
        logger.info(f"Attempting to send OTP email to {user.email} for {purpose}")
        logger.info(f"Using from_email: {from_email}")
        logger.info(f"OTP Code: {otp_code}")
        
        result = send_mail(
            subject=subject,
            message=message,
            from_email=from_email,
            recipient_list=[user.email],
            fail_silently=False,
        )
        
        if result > 0:
            logger.info(f"✓ OTP email sent successfully to {user.email} for {purpose}")
            return True
        else:
            logger.error(f"✗ send_mail returned 0 - email not sent to {user.email}")
            return False
            
    except Exception as e:
        logger.error(f"✗ Failed to send OTP email to {user.email}: {str(e)}")
        logger.exception(e)  # Print full stack trace
        return False


def create_otp_token(user, purpose='login', expiry_minutes=10):
    """Create and save OTP token for user"""
    
    try:
        # Invalidate previous OTPs for the same purpose
        OTPToken.objects.filter(
            user=user,
            purpose=purpose,
            is_used=False
        ).update(is_used=True)
        
        # Generate new OTP
        otp_code = OTPToken.generate_otp()
        expires_at = timezone.now() + timedelta(minutes=expiry_minutes)
        
        otp_token = OTPToken.objects.create(
            user=user,
            otp_code=otp_code,
            purpose=purpose,
            expires_at=expires_at
        )
        
        logger.info(f"✓ OTP token created for {user.email}: {otp_code} (expires at {expires_at})")
        
        # Send OTP email
        email_sent = send_otp_email(user, otp_code, purpose)
        
        if not email_sent:
            logger.warning(f"⚠ OTP created but email failed to send for {user.email}")
        
        return otp_token
        
    except Exception as e:
        logger.error(f"✗ Failed to create OTP token for {user.email}: {str(e)}")
        logger.exception(e)
        raise
    
    return otp_token


def verify_otp(user, otp_code, purpose='login'):
    """Verify OTP code for user"""
    
    try:
        otp_token = OTPToken.objects.get(
            user=user,
            otp_code=otp_code,
            purpose=purpose,
            is_used=False
        )
        
        if otp_token.is_valid():
            otp_token.is_used = True
            otp_token.save()
            return True, "OTP verified successfully"
        else:
            return False, "OTP has expired"
            
    except OTPToken.DoesNotExist:
        return False, "Invalid OTP code"
    except Exception as e:
        logger.error(f"Error verifying OTP: {e}")
        return False, "Error verifying OTP"


def send_password_reset_email(user, reset_link):
    """Send password reset email with link"""
    
    subject = "Reset Your Password"
    message = f"""
    Hi {user.get_short_name()},

    You requested to reset your password. Click the link below to reset it:

    {reset_link}

    This link will expire in 1 hour.

    If you did not request a password reset, please ignore this email.

    Best regards,
    The Team
    """
    
    try:
        email_settings = get_active_email_settings()
        from_email = email_settings.from_email if email_settings else settings.DEFAULT_FROM_EMAIL
        
        send_mail(
            subject=subject,
            message=message,
            from_email=from_email,
            recipient_list=[user.email],
            fail_silently=False,
        )
        logger.info(f"Password reset email sent to {user.email}")
        return True
    except Exception as e:
        logger.error(f"Failed to send password reset email to {user.email}: {e}")
        return False


def send_welcome_email(user):
    """Send welcome email to new user"""
    
    subject = "Welcome to Our Platform!"
    message = f"""
    Hi {user.get_short_name()},

    Welcome to our platform! We're excited to have you on board.

    Your account has been created successfully. You can now login and start using our services.

    If you have any questions, feel free to contact our support team.

    Best regards,
    The Team
    """
    
    try:
        email_settings = get_active_email_settings()
        from_email = email_settings.from_email if email_settings else settings.DEFAULT_FROM_EMAIL
        
        send_mail(
            subject=subject,
            message=message,
            from_email=from_email,
            recipient_list=[user.email],
            fail_silently=False,
        )
        logger.info(f"Welcome email sent to {user.email}")
        return True
    except Exception as e:
        logger.error(f"Failed to send welcome email to {user.email}: {e}")
        return False


def send_email_change_otp(new_email, otp_code, user_name=''):
    """Send OTP to new email address for email change confirmation"""
    
    subject = "Verify Your New Email Address"
    message = f"""
    Hi {user_name or 'there'},

    You requested to change your email address. Your verification code is:

    {otp_code}

    Please enter this code to confirm your new email address.

    This code will expire in 10 minutes.

    If you did not request this change, please ignore this email and your email will remain unchanged.

    Best regards,
    The Team
    """
    
    try:
        email_settings = get_active_email_settings()
        from_email = email_settings.from_email if email_settings else settings.DEFAULT_FROM_EMAIL
        
        logger.info(f"Attempting to send email change OTP to {new_email}")
        logger.info(f"OTP Code: {otp_code}")
        
        result = send_mail(
            subject=subject,
            message=message,
            from_email=from_email,
            recipient_list=[new_email],
            fail_silently=False,
        )
        
        if result > 0:
            logger.info(f"✓ Email change OTP sent successfully to {new_email}")
            return True
        else:
            logger.error(f"✗ send_mail returned 0 - email not sent to {new_email}")
            return False
            
    except Exception as e:
        logger.error(f"✗ Failed to send email change OTP to {new_email}: {str(e)}")
        logger.exception(e)
        return False
