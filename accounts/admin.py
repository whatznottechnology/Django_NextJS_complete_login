from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.utils.html import format_html
from django.utils import timezone
from .models import User, OTPToken, SocialAuthProvider, EmailSettings, PasswordResetToken


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    """Custom admin for User model with block/unblock functionality"""
    
    list_display = ['email', 'username', 'get_full_name', 'is_email_verified', 
                    'is_blocked', 'is_active', 'is_staff', 'date_joined']
    list_filter = ['is_active', 'is_staff', 'is_blocked', 'is_email_verified', 
                   'kyc_status', 'date_joined']
    search_fields = ['email', 'username', 'first_name', 'last_name', 'phone']
    ordering = ['-date_joined']
    
    fieldsets = (
        ('Authentication', {
            'fields': ('email', 'username', 'password')
        }),
        ('Personal Information', {
            'fields': ('first_name', 'last_name', 'profile_image', 'phone', 'date_of_birth', 'gender')
        }),
        ('Address', {
            'fields': ('address_line1', 'address_line2', 'city', 'state', 'postal_code', 'country'),
            'classes': ('collapse',)
        }),
        ('KYC Information', {
            'fields': ('kyc_status', 'kyc_document', 'kyc_document_type', 'kyc_rejection_reason',
                      'kyc_submitted_at', 'kyc_verified_at', 'kyc_reviewed_by', 'kyc_reviewed_at'),
        }),
        ('Social Authentication', {
            'fields': ('google_id', 'facebook_id', 'apple_id'),
            'classes': ('collapse',)
        }),
        ('Account Status', {
            'fields': ('is_active', 'is_blocked', 'blocked_reason', 'blocked_at', 
                      'is_email_verified', 'email_verified_at')
        }),
        ('Permissions', {
            'fields': ('is_staff', 'is_superuser', 'groups', 'user_permissions'),
            'classes': ('collapse',)
        }),
        ('Important Dates', {
            'fields': ('date_joined', 'last_login', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
    
    add_fieldsets = (
        ('Create New User', {
            'classes': ('wide',),
            'fields': ('email', 'password1', 'password2', 'first_name', 'last_name', 'is_staff'),
        }),
    )
    
    readonly_fields = ['date_joined', 'last_login', 'updated_at', 'email_verified_at', 
                      'kyc_verified_at', 'kyc_submitted_at', 'kyc_reviewed_at', 'blocked_at']
    
    actions = ['block_users', 'unblock_users', 'verify_email', 'approve_kyc', 'reject_kyc']
    
    def block_users(self, request, queryset):
        """Block selected users"""
        updated = queryset.update(
            is_blocked=True,
            blocked_at=timezone.now(),
            blocked_reason='Blocked by admin'
        )
        self.message_user(request, f'{updated} user(s) blocked successfully.')
    block_users.short_description = "Block selected users"
    
    def unblock_users(self, request, queryset):
        """Unblock selected users"""
        updated = queryset.update(
            is_blocked=False,
            blocked_at=None,
            blocked_reason=''
        )
        self.message_user(request, f'{updated} user(s) unblocked successfully.')
    unblock_users.short_description = "Unblock selected users"
    
    def verify_email(self, request, queryset):
        """Verify email for selected users"""
        updated = queryset.update(
            is_email_verified=True,
            email_verified_at=timezone.now()
        )
        self.message_user(request, f'{updated} user email(s) verified successfully.')
    verify_email.short_description = "Verify email for selected users"
    
    def approve_kyc(self, request, queryset):
        """Approve KYC for selected users"""
        updated = queryset.update(
            kyc_status='verified',
            kyc_verified_at=timezone.now(),
            kyc_reviewed_by=request.user,
            kyc_reviewed_at=timezone.now(),
            kyc_rejection_reason=''
        )
        self.message_user(request, f'{updated} user KYC(s) approved successfully.')
    approve_kyc.short_description = "Approve KYC for selected users"
    
    def reject_kyc(self, request, queryset):
        """Reject KYC for selected users (you'll need to manually add rejection reason)"""
        # Note: For individual rejection with custom reason, admin should edit the user directly
        updated = queryset.update(
            kyc_status='rejected',
            kyc_reviewed_by=request.user,
            kyc_reviewed_at=timezone.now()
        )
        self.message_user(
            request, 
            f'{updated} user KYC(s) rejected. Please edit each user individually to add rejection reason.',
            level='warning'
        )
    reject_kyc.short_description = "Reject KYC for selected users"


@admin.register(OTPToken)
class OTPTokenAdmin(admin.ModelAdmin):
    """Admin for OTP tokens"""
    
    list_display = ['user', 'otp_code', 'purpose', 'is_used', 'created_at', 'expires_at', 'is_valid_display']
    list_filter = ['purpose', 'is_used', 'created_at']
    search_fields = ['user__email', 'otp_code']
    readonly_fields = ['created_at']
    ordering = ['-created_at']
    
    def is_valid_display(self, obj):
        """Display if OTP is valid"""
        if obj.is_valid():
            return format_html('<span style="color: green;">✓ Valid</span>')
        return format_html('<span style="color: red;">✗ Invalid/Expired</span>')
    is_valid_display.short_description = 'Status'


@admin.register(SocialAuthProvider)
class SocialAuthProviderAdmin(admin.ModelAdmin):
    """Admin for social auth providers - manage Google, Facebook, Apple credentials"""
    
    list_display = ['name', 'is_active', 'client_id_display', 'created_at', 'updated_at']
    list_filter = ['name', 'is_active']
    search_fields = ['name', 'client_id']
    ordering = ['name']
    
    fieldsets = (
        ('Provider Information', {
            'fields': ('name', 'is_active')
        }),
        ('Credentials', {
            'fields': ('client_id', 'client_secret', 'redirect_uri'),
            'description': 'Enter the OAuth credentials from the provider\'s developer console'
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
    
    readonly_fields = ['created_at', 'updated_at']
    
    def client_id_display(self, obj):
        """Display truncated client ID for security"""
        return f"{obj.client_id[:20]}..." if len(obj.client_id) > 20 else obj.client_id
    client_id_display.short_description = 'Client ID'


@admin.register(EmailSettings)
class EmailSettingsAdmin(admin.ModelAdmin):
    """Admin for email settings - manage SMTP configuration"""
    
    list_display = ['name', 'from_email', 'host', 'port', 'is_active', 'updated_at']
    list_filter = ['is_active', 'use_tls', 'use_ssl']
    search_fields = ['name', 'from_email', 'host']
    
    fieldsets = (
        ('Email Configuration', {
            'fields': ('name', 'is_active')
        }),
        ('SMTP Settings', {
            'fields': ('host', 'port', 'use_tls', 'use_ssl'),
        }),
        ('Authentication', {
            'fields': ('username', 'password'),
            'description': 'SMTP server authentication credentials'
        }),
        ('Sender Information', {
            'fields': ('from_email', 'from_name'),
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
    
    readonly_fields = ['created_at', 'updated_at']
    
    def save_model(self, request, obj, form, change):
        """Override to ensure only one active email settings"""
        super().save_model(request, obj, form, change)
        if obj.is_active:
            EmailSettings.objects.exclude(pk=obj.pk).update(is_active=False)


@admin.register(PasswordResetToken)
class PasswordResetTokenAdmin(admin.ModelAdmin):
    """Admin for password reset tokens"""
    
    list_display = ['user', 'token_display', 'is_used', 'created_at', 'expires_at', 'is_valid_display']
    list_filter = ['is_used', 'created_at']
    search_fields = ['user__email', 'token']
    readonly_fields = ['created_at']
    ordering = ['-created_at']
    
    def token_display(self, obj):
        """Display truncated token"""
        return f"{obj.token[:15]}..."
    token_display.short_description = 'Token'
    
    def is_valid_display(self, obj):
        """Display if token is valid"""
        if obj.is_valid():
            return format_html('<span style="color: green;">✓ Valid</span>')
        return format_html('<span style="color: red;">✗ Invalid/Expired</span>')
    is_valid_display.short_description = 'Status'
