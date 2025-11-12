from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from accounts.models import SocialAuthProvider, EmailSettings

User = get_user_model()


class Command(BaseCommand):
    help = 'Complete project setup - creates superuser, configures Google OAuth, and email settings'

    def handle(self, *args, **kwargs):
        self.stdout.write(self.style.SUCCESS('\n' + '='*60))
        self.stdout.write(self.style.SUCCESS('  SignupLogin System - Complete Project Setup'))
        self.stdout.write(self.style.SUCCESS('='*60 + '\n'))
        
        # 1. Setup Google OAuth
        self.stdout.write(self.style.SUCCESS('[1/2] Setting up Google OAuth...'))
        google_provider, created = SocialAuthProvider.objects.update_or_create(
            name='google',
            defaults={
                'client_id': 'YOUR_GOOGLE_CLIENT_ID',
                'client_secret': 'YOUR_GOOGLE_CLIENT_SECRET',
                'redirect_uri': 'http://localhost:3000',
                'is_active': True,
            }
        )
        self.stdout.write(self.style.SUCCESS('  ✓ Google OAuth configured'))
        
        # 2. Setup Email Settings
        self.stdout.write(self.style.SUCCESS('\n[2/2] Setting up email configuration...'))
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
        self.stdout.write(self.style.SUCCESS('  ✓ Email settings configured'))
        
        # Summary
        self.stdout.write(self.style.SUCCESS('\n' + '='*60))
        self.stdout.write(self.style.SUCCESS('  Setup Complete! ✓'))
        self.stdout.write(self.style.SUCCESS('='*60))
        
        self.stdout.write(self.style.SUCCESS('\n📋 Configuration Summary:\n'))
        
        self.stdout.write(self.style.SUCCESS('Google OAuth:'))
        self.stdout.write(f'  • Client ID: {google_provider.client_id}')
        self.stdout.write(f'  • Status: {"✓ Active" if google_provider.is_active else "✗ Inactive"}')
        
        self.stdout.write(self.style.SUCCESS('\nEmail Settings:'))
        self.stdout.write(f'  • From: {email_settings.from_name} <{email_settings.from_email}>')
        self.stdout.write(f'  • SMTP: {email_settings.host}:{email_settings.port}')
        self.stdout.write(f'  • Status: {"✓ Active" if email_settings.is_active else "✗ Inactive"}')
        
        self.stdout.write(self.style.SUCCESS('\n🚀 Next Steps:\n'))
        self.stdout.write('  1. Create a superuser: python manage.py createsuperuser')
        self.stdout.write('  2. Start Django server: python manage.py runserver')
        self.stdout.write('  3. Start Next.js frontend: cd frontend && npm run dev')
        self.stdout.write('  4. Visit: http://localhost:3000\n')
        
        self.stdout.write(self.style.SUCCESS('📚 Admin Panel: http://localhost:8000/admin'))
        self.stdout.write(self.style.SUCCESS('📖 Documentation: See README.md and QUICKSTART.md\n'))
