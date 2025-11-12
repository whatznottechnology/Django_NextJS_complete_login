"""
Custom email backend that uses EmailSettings model for SMTP configuration
"""
from django.core.mail.backends.smtp import EmailBackend as SMTPBackend
from django.conf import settings
import logging

logger = logging.getLogger(__name__)


class DatabaseEmailBackend(SMTPBackend):
    """
    Email backend that reads SMTP settings from the EmailSettings model
    Falls back to Django settings if no active EmailSettings found
    """
    
    def __init__(self, *args, **kwargs):
        # Initialize with default settings first
        super().__init__(*args, **kwargs)
        
        try:
            from accounts.models import EmailSettings
            email_settings = EmailSettings.objects.filter(is_active=True).first()
            
            if email_settings:
                self.host = email_settings.host
                self.port = email_settings.port
                self.username = email_settings.username
                self.password = email_settings.password
                self.use_tls = email_settings.use_tls
                self.use_ssl = email_settings.use_ssl
                
                logger.info(f"Using database email settings: {email_settings.name} (Host: {self.host}:{self.port})")
            else:
                logger.warning("No active email settings in database, using settings.py configuration")
                
        except Exception as e:
            logger.warning(f"Could not load email settings from database: {e}. Using settings.py configuration")
