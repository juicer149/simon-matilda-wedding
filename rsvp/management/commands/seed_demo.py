from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from rsvp import demo
from rsvp.models import Submission


class Command(BaseCommand):
    help = 'Add made-up replies to the local database.'

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true', help='Delete ALL replies first')

    def handle(self, *, reset, **options):
        if not settings.DEBUG:
            raise CommandError('Only for local work, with DJANGO_DEBUG=1.')
        if reset:
            Submission.objects.all().delete()
        self.stdout.write(f'{demo.seed()} replies added')
        # Cards (hosts app): add them here, after the replies they are matched
        # against, and with reset delete them above.
