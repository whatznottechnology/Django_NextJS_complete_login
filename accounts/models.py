from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone
from django.core.validators import RegexValidator
import uuid
import random
import string


class UserManager(BaseUserManager):
    """Custom user manager for email-based authentication"""
    
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Email address is required')
        
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        
        user.save(using=self._db)
        return user
    
    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)
        
        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True')
        
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """
    Custom User model with extended fields for comprehensive user management
    """
    
    # Core Authentication Fields
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, db_index=True)
    username = models.CharField(max_length=50, unique=True, blank=True, null=True, db_index=True)
    
    # Profile Information
    first_name = models.CharField(max_length=150, blank=True)
    last_name = models.CharField(max_length=150, blank=True)
    profile_image = models.ImageField(upload_to='profile_images/', blank=True, null=True, help_text='User uploaded profile image')
    profile_image_url = models.URLField(max_length=500, blank=True, null=True, help_text='External profile image URL (e.g., from Google/Facebook)')
    has_custom_image = models.BooleanField(default=False, help_text='True if user uploaded custom image')
    
    # Contact Information
    phone_regex = RegexValidator(
        regex=r'^\+?1?\d{9,15}$',
        message="Phone number must be entered in the format: '+999999999'. Up to 15 digits allowed."
    )
    phone = models.CharField(validators=[phone_regex], max_length=17, blank=True, null=True, unique=True)
    
    # Personal Information
    date_of_birth = models.DateField(blank=True, null=True)
    gender = models.CharField(
        max_length=20,
        choices=[
            ('male', 'Male'),
            ('female', 'Female'),
            ('other', 'Other'),
            ('prefer_not_to_say', 'Prefer not to say'),
        ],
        blank=True,
        null=True
    )
    address_line1 = models.CharField(max_length=255, blank=True)
    address_line2 = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100, blank=True)
    postal_code = models.CharField(max_length=20, blank=True)
    country = models.CharField(max_length=100, blank=True)
    
    # KYC Information
    kyc_status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending'),
            ('verified', 'Verified'),
            ('rejected', 'Rejected'),
            ('not_submitted', 'Not Submitted'),
        ],
        default='not_submitted'
    )
    kyc_document = models.FileField(upload_to='kyc_documents/', blank=True, null=True)
    kyc_document_type = models.CharField(
        max_length=50,
        choices=[
            ('passport', 'Passport'),
            ('drivers_license', "Driver's License"),
            ('national_id', 'National ID'),
            ('other', 'Other'),
        ],
        blank=True
    )
    kyc_submitted_at = models.DateTimeField(blank=True, null=True)
    kyc_verified_at = models.DateTimeField(blank=True, null=True)
    kyc_rejection_reason = models.TextField(blank=True, help_text='Reason for KYC rejection')
    kyc_reviewed_by = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        limit_choices_to={'is_staff': True},
        related_name='kyc_reviews',
        help_text='Admin who reviewed this KYC'
    )
    kyc_reviewed_at = models.DateTimeField(blank=True, null=True)
    
    # Social Auth Fields
    google_id = models.CharField(max_length=255, blank=True, null=True, unique=True)
    facebook_id = models.CharField(max_length=255, blank=True, null=True, unique=True)
    apple_id = models.CharField(max_length=255, blank=True, null=True, unique=True)
    password_manually_set = models.BooleanField(default=False, help_text='True if user manually set/changed password')
    
    # Account Status
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    is_blocked = models.BooleanField(default=False)
    blocked_reason = models.TextField(blank=True)
    blocked_at = models.DateTimeField(blank=True, null=True)
    
    # Public Profile Settings
    is_profile_public = models.BooleanField(default=False, help_text='Allow public access to profile')
    
    # Email Verification
    is_email_verified = models.BooleanField(default=False)
    email_verified_at = models.DateTimeField(blank=True, null=True)
    
    # Timestamps
    date_joined = models.DateTimeField(default=timezone.now)
    last_login = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    objects = UserManager()
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []
    
    class Meta:
        verbose_name = 'User'
        verbose_name_plural = 'Users'
        ordering = ['-date_joined']
    
    def __str__(self):
        return self.email
    
    def save(self, *args, **kwargs):
        # Auto-generate username if not provided
        if not self.username:
            self.username = self.generate_unique_username()
        super().save(*args, **kwargs)
    
    def generate_unique_username(self):
        """Generate a unique username based on email or random string"""
        base_username = self.email.split('@')[0]
        username = base_username
        counter = 1
        
        while User.objects.filter(username=username).exists():
            username = f"{base_username}{counter}"
            counter += 1
        
        return username
    
    def get_full_name(self):
        """Return the first_name plus the last_name, with a space in between."""
        full_name = f"{self.first_name} {self.last_name}".strip()
        return full_name or self.email
    
    def get_short_name(self):
        """Return the short name for the user."""
        return self.first_name or self.email.split('@')[0]
    
    @property
    def has_password(self):
        """
        Check if user has manually set a password.
        Returns True if user has a usable password AND either:
        1. User signed up with email/password (no social logins), OR
        2. User manually set password via account settings (password_manually_set = True)
        """
        if not self.has_usable_password():
            return False
        
        # If user has no social logins, they signed up with email/password
        if not self.google_id and not self.facebook_id and not self.apple_id:
            return True
        
        # If user has social login, check if they manually set a password
        return self.password_manually_set
    
    def can_publish_profile(self):
        """
        Check if user has minimum required info to publish public profile
        Similar to KYC requirements: basic profile + address
        """
        has_basic_profile = all([
            self.first_name,
            self.last_name,
            self.phone,
        ])
        
        has_address = all([
            self.address_line1,
            self.city,
            self.state,
            self.postal_code,
            self.country,
        ])
        
        return has_basic_profile and has_address


class OTPToken(models.Model):
    """Model to store OTP tokens for email-based authentication"""
    
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='otp_tokens')
    otp_code = models.CharField(max_length=6)
    purpose = models.CharField(
        max_length=50,
        choices=[
            ('login', 'Login'),
            ('signup', 'Signup Verification'),
            ('password_reset', 'Password Reset'),
            ('password_change', 'Password Change'),
            ('email_verification', 'Email Verification'),
        ]
    )
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    
    class Meta:
        verbose_name = 'OTP Token'
        verbose_name_plural = 'OTP Tokens'
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.user.email} - {self.purpose} - {self.otp_code}"
    
    def is_valid(self):
        """Check if OTP is still valid and not used"""
        return not self.is_used and timezone.now() < self.expires_at
    
    @staticmethod
    def generate_otp():
        """Generate a 6-digit OTP"""
        return ''.join(random.choices(string.digits, k=6))


class SocialAuthProvider(models.Model):
    """Model to manage social authentication providers from admin panel"""
    
    name = models.CharField(
        max_length=50,
        unique=True,
        choices=[
            ('google', 'Google'),
            ('facebook', 'Facebook'),
            ('apple', 'Apple'),
        ]
    )
    client_id = models.CharField(max_length=500)
    client_secret = models.CharField(max_length=500)
    redirect_uri = models.URLField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = 'Social Auth Provider'
        verbose_name_plural = 'Social Auth Providers'
    
    def __str__(self):
        return f"{self.get_name_display()} - {'Active' if self.is_active else 'Inactive'}"


class EmailSettings(models.Model):
    """Model to manage email settings from admin panel"""
    
    name = models.CharField(max_length=100, unique=True, default='default')
    host = models.CharField(max_length=255, default='smtp.gmail.com')
    port = models.IntegerField(default=587)
    username = models.CharField(max_length=255)
    password = models.CharField(max_length=255)
    use_tls = models.BooleanField(default=True)
    use_ssl = models.BooleanField(default=False)
    from_email = models.EmailField()
    from_name = models.CharField(max_length=100, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = 'Email Settings'
        verbose_name_plural = 'Email Settings'
    
    def __str__(self):
        return f"{self.name} - {self.from_email}"
    
    def save(self, *args, **kwargs):
        # Ensure only one active email settings
        if self.is_active:
            EmailSettings.objects.filter(is_active=True).update(is_active=False)
        super().save(*args, **kwargs)


class PasswordResetToken(models.Model):
    """Model to manage password reset tokens"""
    
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='password_reset_tokens')
    token = models.CharField(max_length=100, unique=True)
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    
    class Meta:
        verbose_name = 'Password Reset Token'
        verbose_name_plural = 'Password Reset Tokens'
    
    def __str__(self):
        return f"{self.user.email} - {self.token[:10]}..."
    
    def is_valid(self):
        """Check if token is still valid"""
        return not self.is_used and timezone.now() < self.expires_at
