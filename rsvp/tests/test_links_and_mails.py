from datetime import date
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import mail
from django.test import Client, TransactionTestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from protection.models import Attempt
from rsvp import errors, links, mails, services
from rsvp.models import Submission

from .helpers import PageCase, adult, answer, as_saved, contact, create, party


def path(submission):
    return links.url(submission).removeprefix('http://127.0.0.1:8000')


class LinkTests(PageCase):
    def setUp(self):
        super().setUp()
        self.reply = create()
        self.other = Client()    # a browser without the guest code

    def test_the_link_opens_the_reply_at_a_clean_address(self):
        self.assertRedirects(self.other.get(path(self.reply)), reverse('my_rsvp'))
        self.assertContains(self.other.get(reverse('my_rsvp')), 'Astrid Exempel')
        self.assertNotIn('astrid', links.url(self.reply))

    def test_asking_again_gives_the_same_link_and_logs_nobody_out(self):
        self.other.get(path(self.reply))
        self.client.post(reverse('recover'), {'email': 'Astrid@example.se'})
        self.assertIn(links.url(self.reply), mail.outbox[0].body)
        self.assertContains(self.other.get(reverse('my_rsvp')), 'Astrid Exempel')
        self.assertEqual(Submission.objects.get().link_key, self.reply.link_key)

    def test_a_replaced_link_ends_the_old_one_and_its_browsers(self):
        self.other.get(path(self.reply))
        host = get_user_model().objects.create_user('vard')
        replaced = services.replace_link(self.reply.pk, host=host)
        self.assertRedirects(self.other.get(reverse('my_rsvp')), reverse('recover'))
        self.assertContains(self.other.get(path(self.reply), follow=True), 'Länken gäller inte längre')
        self.assertContains(self.other.get(path(replaced), follow=True), 'Astrid Exempel')

    def test_a_replaced_link_drops_a_waiting_address_and_stops_a_save_on_its_way(self):
        guest = self.reply.guests.get()
        asked = services.change(self.reply.pk, party(as_saved(guest), email='fel@example.se'), self.reply.version, received_at=timezone.now())
        waiting = links.url(asked, for_pending_email=True).removeprefix(settings.SITE_URL)
        replaced = services.replace_link(self.reply.pk, host=get_user_model().objects.create_user('vard'))
        self.assertEqual((replaced.email, replaced.pending_email), ('astrid@example.se', ''))
        self.assertRedirects(self.other.post(waiting), reverse('recover') + '?gammal')
        with self.assertRaises(errors.StaleVersion):
            services.change(self.reply.pk, party(as_saved(guest), message='Hej'), asked.version, received_at=timezone.now())

    def test_made_up_links(self):
        for token in ('x', 'x:y', path(self.reply).split('/')[-2] + 'x'):
            with self.subTest(token):
                self.assertRedirects(self.other.get(reverse('open_link', args=[token])), reverse('recover') + '?gammal')

    def test_a_link_stays_out_of_logs_and_caches(self):
        with self.assertNoLogs('django.request'):
            self.assertRedirects(self.other.head(path(self.reply)), reverse('my_rsvp'), fetch_redirect_response=False)
        self.assertIn('no-store', self.other.get(path(self.reply))['Cache-Control'])
        self.assertIn('no-store', self.client.post(reverse('rsvp'), answer(email='ny@example.se'), follow=True)['Cache-Control'])

    def test_the_same_answer_for_every_address(self):
        pages = [self.client.post(reverse('recover'), {'email': email}).content.decode().replace(email, 'X') for email in ('astrid@example.se', 'okand@example.se')]
        self.assertIn('Om X har svarat', pages[0])
        self.assertEqual(*pages)
        self.assertEqual([message.to for message in mail.outbox], [['astrid@example.se']])
        self.assertEqual(Attempt.objects.filter(kind='link').values('key').distinct().count(), 3)     # both addresses and the visitor's IP

    def test_at_most_three_mails_an_hour_and_the_link_lives_on(self):
        for _ in range(3):
            self.client.post(reverse('recover'), {'email': 'astrid@example.se'})
        key = Submission.objects.get().link_key
        with patch('protection.turnstile.passed', return_value=True):
            self.assertContains(self.client.post(reverse('recover'), {'email': 'astrid@example.se'}), 'Om astrid@example.se har svarat')
        self.assertEqual((len(mail.outbox), Submission.objects.get().link_key), (3, key))

    def test_one_visitor_needs_the_check_after_three_addresses(self):
        for number in range(3):
            self.assertNotContains(self.client.post(reverse('recover'), {'email': f'gast{number}@example.se'}), 'cf-turnstile')
        with patch('protection.turnstile.passed', return_value=False):
            page = self.client.post(reverse('recover'), {'email': 'astrid@example.se'})
        self.assertContains(page, 'cf-turnstile', status_code=422)
        self.assertContains(page, 'value="astrid@example.se"', status_code=422)
        self.assertEqual(mail.outbox, [])
        self.assertContains(self.client.get(reverse('recover')), 'cf-turnstile')


class MailTests(PageCase):
    def test_every_mail_is_swedish_with_a_link_and_a_text_version(self):
        reply = create(contact('Åsa <b>Berg'))
        reply.pending_email = 'ny@example.se'
        for build in (mails.confirmation, mails.already_replied, mails.link_again, mails.replaced_link, mails.new_address):
            with self.subTest(build.__name__), override_settings(RSVP_DEADLINE_DATE=date(2027, 6, 1)):
                message = build(reply)
                html = message.alternatives[0][0]
                self.assertIn('Hej Åsa <b>Berg!', message.body)
                self.assertIn('Hej Åsa &lt;b&gt;Berg!', html)
                self.assertIn('http://127.0.0.1:8000/osa/mitt/', message.body)
                self.assertIn('src="http://127.0.0.1:8000/static/assets/generated/monogram.png"', html)
                self.assertNotIn('{', message.subject + message.body)
        self.assertIn('Mitt OSA, till och med 1 juni.', mails_text(reply, date(2027, 6, 1)))
        self.assertIn('Mitt OSA.', mails_text(reply, None))

    def test_a_failed_mail_keeps_the_reply_and_the_page_is_honest(self):
        with patch('django.core.mail.backends.locmem.EmailBackend.send_messages', side_effect=OSError('astrid@example.se refused')), self.assertLogs('rsvp.mails') as log:
            page = self.client.post(reverse('rsvp'), answer(), follow=True)
        self.assertContains(page, 'kom tyvärr inte iväg')
        self.assertNotContains(page, 'Vi har skickat')
        self.assertEqual(Submission.objects.count(), 1)
        self.assertIn('OSError', log.output[0])
        self.assertNotIn('astrid', log.output[0].lower())


def mails_text(reply, deadline):
    with override_settings(RSVP_DEADLINE_DATE=deadline):
        return mails.confirmation(reply).body


class CommittedTests(TransactionTestCase):
    """The same without the tests' own transaction."""

    def test_a_reply_and_its_mail(self):
        self.client.get(reverse('protection:card_link', args=[settings.GUEST_CODE]))
        page = self.client.post(reverse('rsvp'), answer(), follow=True)
        self.assertContains(page, 'Vi har skickat ett mejl till astrid@example.se')
        self.assertEqual(len(mail.outbox), 1)

    def test_an_event_that_can_not_be_written_undoes_the_reply(self):
        with patch('rsvp.services.record', side_effect=RuntimeError), self.assertRaises(RuntimeError):
            create(contact(), adult('Nils'))
        self.assertFalse(Submission.objects.exists())
        reply = create()
        host = get_user_model().objects.create_user('vard')
        with patch('rsvp.services.record', side_effect=RuntimeError), self.assertRaises(RuntimeError):
            services.replace_link(reply.pk, host=host)
        self.assertEqual(Submission.objects.get().link_key, reply.link_key)
