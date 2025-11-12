from rest_framework import serializers
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from .models import User, SocialAuthProvider
from .utils import create_otp_token, verify_otp
import logging

logger = logging.getLogger(__name__)


class UserSerializer(serializers.ModelSerializer):
    """Serializer for User model"""
    
    # Add custom fields
    profile_image_display = serializers.SerializerMethodField()
    has_password = serializers.SerializerMethodField()
    
    class Meta:
        model = User
        fields = [
            'id', 'email', 'username', 'first_name', 'last_name', 
            'profile_image', 'profile_image_url', 'profile_image_display', 'has_custom_image',
            'phone', 'date_of_birth', 'gender',
            'address_line1', 'address_line2', 'city', 'state', 
            'postal_code', 'country',
            'kyc_status', 'kyc_document_type', 'kyc_rejection_reason', 
            'kyc_submitted_at', 'kyc_verified_at',
            'google_id', 'facebook_id', 'has_password',
            'is_email_verified', 'is_active', 'is_blocked', 'is_profile_public',
            'date_joined', 'last_login'
        ]
        read_only_fields = ['id', 'is_email_verified', 'is_active', 'is_blocked', 
                           'date_joined', 'last_login', 'profile_image_display', 'has_custom_image',
                           'google_id', 'facebook_id', 'has_password', 'kyc_status', 'kyc_rejection_reason',
                           'kyc_submitted_at', 'kyc_verified_at', 'is_profile_public']
    
    def get_profile_image_display(self, obj):
        """
        Return the profile image URL with priority system:
        1. Custom uploaded image (if has_custom_image=True)
        2. Social media image URL (Google/Facebook)
        3. None (will show first letter)
        """
        # Priority 1: User uploaded custom image
        if obj.has_custom_image and obj.profile_image:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.profile_image.url)
            return obj.profile_image.url
        # Priority 2: Social media image URL (Google, Facebook, etc.)
        elif obj.profile_image_url:
            return obj.profile_image_url
        # Priority 3: No image - frontend will show first letter
        return None
    
    def get_has_password(self, obj):
        """Check if user has manually set a password"""
        return obj.has_password


class UserRegistrationSerializer(serializers.ModelSerializer):
    """Serializer for user registration"""
    
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    password2 = serializers.CharField(write_only=True, required=True, label='Confirm Password')
    
    class Meta:
        model = User
        fields = ['email', 'password', 'password2']
    
    def validate(self, attrs):
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({"password": "Password fields didn't match."})
        return attrs
    
    def create(self, validated_data):
        validated_data.pop('password2')
        user = User.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password']
        )
        
        # Create and send OTP for email verification
        create_otp_token(user, purpose='signup')
        
        return user


class EmailLoginSerializer(serializers.Serializer):
    """Serializer for email/password login"""
    
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    
    def validate(self, attrs):
        email = attrs.get('email')
        password = attrs.get('password')
        
        if email and password:
            user = authenticate(email=email, password=password)
            
            if not user:
                raise serializers.ValidationError('Invalid email or password.')
            
            if user.is_blocked:
                raise serializers.ValidationError('Your account has been blocked. Please contact support.')
            
            if not user.is_active:
                raise serializers.ValidationError('Your account is inactive.')
            
            attrs['user'] = user
            return attrs
        else:
            raise serializers.ValidationError('Must include "email" and "password".')


class OTPLoginRequestSerializer(serializers.Serializer):
    """Serializer to request OTP for login"""
    
    email = serializers.EmailField()
    
    def validate_email(self, value):
        try:
            user = User.objects.get(email=value)
            if user.is_blocked:
                raise serializers.ValidationError('Your account has been blocked.')
            if not user.is_active:
                raise serializers.ValidationError('Your account is inactive.')
        except User.DoesNotExist:
            raise serializers.ValidationError('No account found with this email.')
        
        return value


class OTPVerifySerializer(serializers.Serializer):
    """Serializer to verify OTP"""
    
    email = serializers.EmailField()
    otp_code = serializers.CharField(max_length=6, min_length=6)
    purpose = serializers.ChoiceField(
        choices=['login', 'signup', 'password_reset', 'email_verification'],
        default='login'
    )
    
    def validate(self, attrs):
        email = attrs.get('email')
        otp_code = attrs.get('otp_code')
        purpose = attrs.get('purpose')
        
        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            raise serializers.ValidationError({'email': 'User not found.'})
        
        is_valid, message = verify_otp(user, otp_code, purpose)
        
        if not is_valid:
            raise serializers.ValidationError({'otp_code': message})
        
        attrs['user'] = user
        return attrs


class GoogleAuthSerializer(serializers.Serializer):
    """Serializer for Google OAuth authentication"""
    
    token = serializers.CharField()
    
    def validate_token(self, value):
        # Token validation will be done in the view
        return value


class PasswordChangeSerializer(serializers.Serializer):
    """Serializer for changing password"""
    
    old_password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    new_password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    new_password2 = serializers.CharField(write_only=True, required=True)
    
    def validate(self, attrs):
        user = self.context['request'].user
        
        # If user has a usable password, old_password is required
        if user.has_usable_password():
            if not attrs.get('old_password'):
                raise serializers.ValidationError({"old_password": "This field is required for users with existing passwords."})
        
        if attrs['new_password'] != attrs['new_password2']:
            raise serializers.ValidationError({"new_password": "Password fields didn't match."})
        return attrs
    
    def validate_old_password(self, value):
        user = self.context['request'].user
        
        # Only validate old_password if user has a usable password
        if user.has_usable_password() and value:
            if not user.check_password(value):
                raise serializers.ValidationError("Old password is incorrect.")
        return value


class PasswordResetRequestSerializer(serializers.Serializer):
    """Serializer for requesting password reset"""
    
    email = serializers.EmailField()
    
    def validate_email(self, value):
        try:
            User.objects.get(email=value)
        except User.DoesNotExist:
            # Don't reveal that user doesn't exist for security
            pass
        return value


class PasswordResetConfirmSerializer(serializers.Serializer):
    """Serializer for confirming password reset with token"""
    
    email = serializers.EmailField()
    otp_code = serializers.CharField(max_length=6)
    new_password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    new_password2 = serializers.CharField(write_only=True, required=True)
    
    def validate(self, attrs):
        if attrs['new_password'] != attrs['new_password2']:
            raise serializers.ValidationError({"new_password": "Password fields didn't match."})
        
        email = attrs.get('email')
        otp_code = attrs.get('otp_code')
        
        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            raise serializers.ValidationError({'email': 'User not found.'})
        
        is_valid, message = verify_otp(user, otp_code, 'password_reset')
        
        if not is_valid:
            raise serializers.ValidationError({'otp_code': message})
        
        attrs['user'] = user
        return attrs


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating user profile"""
    
    class Meta:
        model = User
        fields = [
            'username', 'first_name', 'last_name', 'profile_image', 
            'phone', 'date_of_birth', 'gender', 'address_line1', 'address_line2', 
            'city', 'state', 'postal_code', 'country'
        ]
    
    def validate_username(self, value):
        user = self.context['request'].user
        if User.objects.exclude(pk=user.pk).filter(username=value).exists():
            raise serializers.ValidationError("This username is already taken.")
        return value
    
    def validate_phone(self, value):
        if value:
            user = self.context['request'].user
            if User.objects.exclude(pk=user.pk).filter(phone=value).exists():
                raise serializers.ValidationError("This phone number is already registered.")
        return value


class KYCUploadSerializer(serializers.ModelSerializer):
    """Serializer for KYC document upload/resubmit"""
    
    class Meta:
        model = User
        fields = ['kyc_document', 'kyc_document_type']
    
    def validate(self, attrs):
        if 'kyc_document' in attrs and not attrs.get('kyc_document_type'):
            raise serializers.ValidationError({
                "kyc_document_type": "Document type is required when uploading a document."
            })
        return attrs
    
    def update(self, instance, validated_data):
        instance.kyc_document = validated_data.get('kyc_document', instance.kyc_document)
        instance.kyc_document_type = validated_data.get('kyc_document_type', instance.kyc_document_type)
        instance.kyc_status = 'pending'
        instance.kyc_submitted_at = timezone.now()
        instance.kyc_rejection_reason = ''  # Clear previous rejection reason
        instance.save()
        return instance


class KYCReviewSerializer(serializers.Serializer):
    """Serializer for admin KYC review (approve/reject)"""
    
    action = serializers.ChoiceField(choices=['approve', 'reject'])
    rejection_reason = serializers.CharField(required=False, allow_blank=True)
    
    def validate(self, attrs):
        if attrs['action'] == 'reject' and not attrs.get('rejection_reason'):
            raise serializers.ValidationError({
                "rejection_reason": "Rejection reason is required when rejecting KYC."
            })
        return attrs


class EmailChangeRequestSerializer(serializers.Serializer):
    """Serializer to request email change (sends OTP to new email)"""
    
    new_email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    
    def validate_new_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("This email is already registered.")
        return value
    
    def validate_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError("Incorrect password.")
        return value


class EmailChangeConfirmSerializer(serializers.Serializer):
    """Serializer to confirm email change with OTP"""
    
    new_email = serializers.EmailField()
    otp_code = serializers.CharField(max_length=6, min_length=6)
    
    def validate(self, attrs):
        new_email = attrs.get('new_email')
        
        # Check if email is still available
        if User.objects.filter(email=new_email).exists():
            raise serializers.ValidationError({
                'new_email': 'This email is already registered.'
            })
        
        return attrs
