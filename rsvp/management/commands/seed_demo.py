from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from hosts.demo import add_cards
from hosts.models import Card
from rsvp import demo
from rsvp.models import Submission


class Command(BaseCommand):
    help = 'Add made-up replies and invitation cards to the local database.'

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true', help='Delete ALL replies and cards first')

    def handle(self, *, reset, **options):
        if not settings.DEBUG:
            raise CommandError('Only for local work, with DJANGO_DEBUG=1.')
        if reset:
            Submission.objects.all().delete()
            Card.objects.all().delete()
        self.stdout.write(f'{demo.seed()} replies added')
        # After the replies they are matched against.
        if not Card.objects.exists():
            cards = add_cards(Submission.objects.prefetch_related('guests').order_by('created_at'))
            self.stdout.write(f'{len(cards)} cards added')
