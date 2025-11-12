from django.core.management.base import BaseCommand
from django.core.mail import send_mail
from django.conf import settings
from accounts.models import EmailSettings, User
from accounts.utils import create_otp_token
import logging

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Test email configuration and OTP sending'

    def add_arguments(self, parser):
        parser.add_argument(
            '--email',
            type=str,
            help='Email address to send test to',
        )

    def handle(self, *args, **options):
        self.stdout.write(self.style.WARNING('\n=== Email Configuration Test ===\n'))
        
        # Check email settings in database
        email_settings = EmailSettings.objects.filter(is_active=True).first()
        
        if email_settings:
            self.stdout.write(self.style.SUCCESS('✓ Active Email Settings found in database:'))
            self.stdout.write(f'  Name: {email_settings.name}')
            self.stdout.write(f'  Host: {email_settings.host}')
            self.stdout.write(f'  Port: {email_settings.port}')
            self.stdout.write(f'  Username: {email_settings.username}')
            self.stdout.write(f'  From Email: {email_settings.from_email}')
            self.stdout.write(f'  Use TLS: {email_settings.use_tls}')
            self.stdout.write(f'  Use SSL: {email_settings.use_ssl}')
        else:
            self.stdout.write(self.style.ERROR('✗ No active email settings in database'))
            self.stdout.write('Using Django settings.py configuration:')
            self.stdout.write(f'  EMAIL_BACKEND: {settings.EMAIL_BACKEND}')
            self.stdout.write(f'  EMAIL_HOST: {settings.EMAIL_HOST}')
            self.stdout.write(f'  EMAIL_PORT: {settings.EMAIL_PORT}')
            self.stdout.write(f'  EMAIL_HOST_USER: {settings.EMAIL_HOST_USER}')
            self.stdout.write(f'  DEFAULT_FROM_EMAIL: {settings.DEFAULT_FROM_EMAIL}')
        
        # Test email sending
        test_email = options.get('email')
        
        if test_email:
            self.stdout.write(self.style.WARNING(f'\n=== Sending Test Email to {test_email} ===\n'))
            
            try:
                # Try direct send_mail
                result = send_mail(
                    subject='Test Email from Django',
                    message='This is a test email to verify your email configuration is working.',
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[test_email],
                    fail_silently=False,
                )
                
                if result > 0:
                    self.stdout.write(self.style.SUCCESS(f'✓ Test email sent successfully to {test_email}'))
                else:
                    self.stdout.write(self.style.ERROR(f'✗ send_mail returned 0 - email may not have been sent'))
                    
            except Exception as e:
                self.stdout.write(self.style.ERROR(f'✗ Failed to send test email: {str(e)}'))
                logger.exception(e)
            
            # Test OTP creation and sending
            self.stdout.write(self.style.WARNING(f'\n=== Testing OTP Creation for {test_email} ===\n'))
            
            try:
                # Get or create test user
                user, created = User.objects.get_or_create(
                    email=test_email,
                    defaults={'username': test_email.split('@')[0]}
                )
                
                if created:
                    self.stdout.write(self.style.SUCCESS(f'✓ Created test user: {test_email}'))
                else:
                    self.stdout.write(self.style.SUCCESS(f'✓ Using existing user: {test_email}'))
                
                # Create OTP
                otp_token = create_otp_token(user, purpose='login')
                self.stdout.write(self.style.SUCCESS(f'✓ OTP created: {otp_token.otp_code}'))
                self.stdout.write(f'  Expires at: {otp_token.expires_at}')
                self.stdout.write(self.style.WARNING(f'\nCheck your email inbox for the OTP code!'))
                
            except Exception as e:
                self.stdout.write(self.style.ERROR(f'✗ Failed to create OTP: {str(e)}'))
                logger.exception(e)
        else:
            self.stdout.write(self.style.WARNING('\nTo send a test email, use: python manage.py test_email --email=your@email.com'))
        
        self.stdout.write(self.style.SUCCESS('\n=== Test Complete ===\n'))
