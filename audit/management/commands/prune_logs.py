from datetime import timedelta

from axes.models import AccessAttempt
from django.core.management.base import BaseCommand
from django.utils import timezone

from audit.services import prune_page_views
from protection import attempts


class Command(BaseCommand):
    help = 'Delete page views older than 400 days, and counted tries older than a day'

    def handle(self, *args, **options):
        views, tries = prune_page_views(), attempts.prune()
        # Failed logins, with name and address. Axes stops counting them after
        # 15 minutes but only deletes them at the next login.
        logins = AccessAttempt.objects.filter(attempt_time__lt=timezone.now() - timedelta(days=1)).delete()[0]
        self.stdout.write(f'Deleted {views} page views, {tries} tries and {logins} failed logins')
