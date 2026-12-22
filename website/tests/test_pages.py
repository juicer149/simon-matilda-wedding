import re
from datetime import datetime
from unittest.mock import patch

from django.conf import settings
from django.test import TestCase, override_settings
from django.urls import reverse

from website.content import PROGRAM, TOPICS
from website.views import preview


class PageCase(TestCase):
    def invite(self):
        self.client.get(reverse('protection:card_link', args=[settings.GUEST_CODE]))


class GuideTests(PageCase):
    def test_every_page_marks_its_place_in_the_menu(self):
        self.invite()
        for page in ('program', 'info', 'rsvp'):
            with self.subTest(page):
                html = self.client.get(reverse(page)).content.decode()
                self.assertEqual(html.count('aria-current="page"'), 1)
                self.assertRegex(html, rf'data-view="{page}" aria-current="page"')

    def test_the_card_has_no_menu(self):
        self.assertNotContains(self.client.get(reverse('invite')), 'site-nav')

    def test_the_site_is_swedish_whatever_the_browser_asks_for(self):
        page = self.client.get(reverse('program'), headers={'accept-language': 'en-GB'})
        self.assertContains(page, 'Lördag 7 augusti 2027')

    def test_bus_facts_are_the_same_everywhere(self):
        self.invite()
        for page in ('info', 'rsvp'):
            self.assertContains(self.client.get(reverse(page)), 'Bussen går från Halmstad resecentrum 15.30')


class InfoTests(PageCase):
    def info(self):
        return self.client.get(reverse('info')).content.decode()

    def test_every_question_has_its_own_valid_id(self):
        html = self.info()
        ids = re.findall(r' id="([^"]*)"', html)
        self.assertEqual(len(ids), len(set(ids)))
        for value in ids:
            self.assertRegex(value, r'^[a-z][a-z0-9_-]*$')
        controls = re.findall(r'aria-controls="(question-[^"]*)"', html)
        self.assertEqual(len(controls), sum(len(topic.questions) for topic in TOPICS))
        self.assertLessEqual(set(controls), set(ids))

    def test_the_dress_code_has_an_i_and_a_link_that_needs_no_script(self):
        html = self.info()
        self.assertIn('data-dialog="question-vad-ar-kladkoden-info"', html)
        self.assertIn('<dialog class="wedding-dialog" id="question-vad-ar-kladkoden-info"', html)
        self.assertRegex(html, r'class="question-extra without-js">[^<]*<a class="text-link" href="https://www.kladkoder.nu/kavaj/"')

    def test_addresses_lead_to_a_map(self):
        for page in ('info', 'program'):
            html = self.client.get(reverse(page)).content.decode()
            for query in ('Vapn%C3%B6%20kyrka%2C%20305%2091%20Halmstad', 'Fjelldalens%20slott%2C%20Fjelldalens%20G%C3%A5rd%20602'):
                self.assertIn(f'href="https://www.google.com/maps/search/?api=1&amp;query={query}', html)


@override_settings(TOASTMASTER_CONTACTS={
    'Anton': 'sms:+46700000000', 'Ronja': 'https://example.se/r?a=1&b="x"',
})
class ContactTests(PageCase):
    def test_without_the_code_the_names_are_plain_text(self):
        page = self.client.get(reverse('info'))
        self.assertContains(page, 'toastmasters Anton och Ronja.')
        for secret in ('+4670', 'sms:', 'example.se/r'):
            self.assertNotContains(page, secret)

    def test_with_the_code_the_names_are_links(self):
        self.invite()
        page = self.client.get(reverse('info'))
        self.assertContains(page, 'href="sms:+46700000000">Anton</a> och <a')
        self.assertContains(page, 'href="https://example.se/r?a=1&amp;b=&quot;x&quot;">Ronja</a>.')

    @override_settings(TOASTMASTER_CONTACTS={'Anton': 'javascript:alert(1)', 'Ronja': 'http://example.se'})
    def test_other_kinds_of_links_are_left_out(self):
        self.invite()
        page = self.client.get(reverse('info'))
        self.assertContains(page, 'toastmasters Anton och Ronja.')
        self.assertNotContains(page, 'javascript:')


class CountdownTests(PageCase):
    def home(self, *when):
        with patch('website.views.access.venue_now', return_value=datetime(*when)):
            html = self.client.get(reverse('home')).content.decode()
        big = re.search(r'<span class="days">(.*)</span>\n', html)[1]
        return re.sub('<[^>]*>', '', big), re.search(r'<p class="until">(.*)</p>', html)[1]

    def test_it_counts_to_the_ceremony_at_the_venue(self):
        self.assertEqual(next(event.time for event in PROGRAM if event.slug == 'church'), '12.30')
        for when, shown in (
            ((2027, 8, 5, 23, 59), ('2', 'dagar kvar')),
            ((2027, 8, 6, 12, 30), ('1', 'dag kvar')),
            ((2027, 8, 7, 0, 0), ('12 tim 30 min', 'kvar')),
            ((2027, 8, 7, 9, 18), ('3 tim 12 min', 'kvar')),
            ((2027, 8, 7, 11, 30), ('1 tim 0 min', 'kvar')),
            ((2027, 8, 7, 11, 31), ('59 min', 'kvar')),
            ((2027, 8, 7, 12, 29), ('1 min', 'kvar')),
            ((2027, 8, 7, 12, 30), ('Idag', '')),
            ((2027, 8, 7, 23, 59), ('Idag', '')),
            ((2027, 8, 8, 0, 0), ('Tack', '')),
        ):
            with self.subTest(when):
                self.assertEqual(self.home(*when), shown)

    @override_settings(DESIGN_PREVIEW=True)
    def test_the_preview_time_is_honoured(self):
        self.client.get(reverse('preview') + '?minutes=558')
        self.assertContains(self.client.get(reverse('home')), '<span>3 tim</span> <span>12 min</span>')

    @override_settings(DESIGN_PREVIEW=True)
    def test_a_malformed_preview_time_is_ignored(self):
        for minutes in ('--5', '٣', '5-'):
            self.client.get(reverse('preview'), {'minutes': minutes})
            self.assertContains(self.client.get(reverse('home')), 'data-preview-minutes=""')


class AccessTests(PageCase):
    def test_ordinary_visitors_see_the_guide_without_rsvp(self):
        self.assertNotContains(self.client.get(reverse('home')), 'data-view="rsvp"')
        self.assertRedirects(self.client.get(reverse('rsvp')), '/kod/?next=/osa/')

    def test_the_card_alone_does_not_open_the_rsvp(self):
        self.assertContains(self.client.get(reverse('invite')), 'href="/osa/"')
        self.assertRedirects(self.client.get(reverse('rsvp')), '/kod/?next=/osa/')

    def test_the_code_opens_the_rsvp(self):
        self.invite()
        self.assertContains(self.client.get(reverse('home')), 'data-view="rsvp"')
        self.assertEqual(self.client.get(reverse('rsvp')).status_code, 200)


class PreviewTests(PageCase):
    @override_settings(DESIGN_PREVIEW=False)
    def test_nothing_is_shown_in_production(self):
        self.assertNotContains(self.client.get('/?preview=1'), 'preview-bar')

    @override_settings(DESIGN_PREVIEW=True)
    def test_each_kind_of_visit(self):
        for visit, page, text in (('answered', 'my_rsvp', 'Spara ändringar'), ('answered-closed', 'my_rsvp', 'Nils Provsson'), ('closed', 'rsvp', 'OSA är stängd')):
            with self.subTest(visit):
                request = self.client.get('/').wsgi_request
                request.GET = {'visit': visit}
                preview(request)
                request.session.save()
                self.client.cookies['sessionid'] = request.session.session_key
                self.assertContains(self.client.get(reverse(page)), text)
