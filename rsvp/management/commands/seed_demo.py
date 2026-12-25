from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from hosts.demo import add_invitations
from hosts.models import Invitation
from rsvp import demo
from rsvp.models import Submission


class Command(BaseCommand):
    help = 'Add made-up replies and invitations to the local database.'

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true', help='Delete ALL replies and invitations first')

    def handle(self, *, reset, **options):
        if not settings.DEBUG:
            raise CommandError('Only for local work, with DJANGO_DEBUG=1.')
        if reset:
            Submission.objects.all().delete()
            Invitation.objects.all().delete()
        self.stdout.write(f'{demo.seed()} replies added')
        # After the replies they are matched against.
        if not Invitation.objects.exists():
            invitations = add_invitations(Submission.objects.prefetch_related('guests').order_by('created_at'))
            self.stdout.write(f'{len(invitations)} invitations added')
