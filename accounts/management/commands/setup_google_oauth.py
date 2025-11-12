from django.core.management.base import BaseCommand
from accounts.models import SocialAuthProvider


class Command(BaseCommand):
    help = 'Setup Google OAuth credentials'

    def handle(self, *args, **kwargs):
        # Google OAuth credentials
        # TODO: Replace with your actual credentials
        client_id = 'YOUR_GOOGLE_CLIENT_ID'
        client_secret = 'YOUR_GOOGLE_CLIENT_SECRET'
        redirect_uri = 'http://localhost:3000'
        
        # Create or update Google provider
        google_provider, created = SocialAuthProvider.objects.update_or_create(
            name='google',
            defaults={
                'client_id': client_id,
                'client_secret': client_secret,
                'redirect_uri': redirect_uri,
                'is_active': True,
            }
        )
        
        if created:
            self.stdout.write(self.style.SUCCESS('✓ Google OAuth provider created successfully!'))
        else:
            self.stdout.write(self.style.SUCCESS('✓ Google OAuth provider updated successfully!'))
        
        self.stdout.write(self.style.SUCCESS(f'\nGoogle OAuth Configuration:'))
        self.stdout.write(f'  Client ID: {client_id}')
        self.stdout.write(f'  Client Secret: {client_secret[:20]}...')
        self.stdout.write(f'  Redirect URI: {redirect_uri}')
        self.stdout.write(f'  Status: {"Active" if google_provider.is_active else "Inactive"}')
        self.stdout.write(self.style.SUCCESS('\n✓ You can now use Google OAuth for authentication!'))
