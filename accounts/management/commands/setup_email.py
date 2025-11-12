from django.core.management.base import BaseCommand
from accounts.models import EmailSettings


class Command(BaseCommand):
    help = 'Setup default email settings for development'

    def handle(self, *args, **kwargs):
        # Default email settings for development (console backend)
        email_settings, created = EmailSettings.objects.update_or_create(
            name='default',
            defaults={
                'host': 'smtp.gmail.com',
                'port': 587,
                'username': 'noreply@example.com',
                'password': 'your-password-here',
                'use_tls': True,
                'use_ssl': False,
                'from_email': 'noreply@signuplogin.com',
                'from_name': 'SignupLogin System',
                'is_active': True,
            }
        )
        
        if created:
            self.stdout.write(self.style.SUCCESS('✓ Email settings created successfully!'))
        else:
            self.stdout.write(self.style.SUCCESS('✓ Email settings updated successfully!'))
        
        self.stdout.write(self.style.SUCCESS(f'\nEmail Configuration:'))
        self.stdout.write(f'  SMTP Host: {email_settings.host}')
        self.stdout.write(f'  SMTP Port: {email_settings.port}')
        self.stdout.write(f'  From Email: {email_settings.from_email}')
        self.stdout.write(f'  From Name: {email_settings.from_name}')
        self.stdout.write(f'  Use TLS: {email_settings.use_tls}')
        self.stdout.write(f'  Status: {"Active" if email_settings.is_active else "Inactive"}')
        
        self.stdout.write(self.style.WARNING('\n⚠ NOTE: Currently using console email backend (for development)'))
        self.stdout.write(self.style.WARNING('  Emails will be printed to the Django console, not sent to real addresses.'))
        self.stdout.write(self.style.WARNING('  To send real emails, update the email settings in the admin panel.'))
