import re
from datetime import date, datetime
from unittest.mock import patch

from django.conf import settings
from django.test import TestCase, override_settings
from django.urls import reverse

from website import access
from website.content import PROGRAM, SAMPLE_ANSWER, TOPICS


def answer(**changes):
    """A reply for one, as the form posts it. None leaves a field out."""
    data = {
        'attending': 'yes', 'name': 'Astrid Exempel', 'email': 'astrid@example.se', 'message': '',
        'guests-TOTAL_FORMS': '1', 'guests-INITIAL_FORMS': '0',
        'guests-0-kind': 'contact', 'guests-0-meal': 'fish',
    }
    data.update({key.replace('guests_', 'guests-').replace('__', '-'): value for key, value in changes.items()})
    return {key: value for key, value in data.items() if value is not None}


def extra(number, kind='guest', **fields):
    return {f'guests-{number}-kind': kind, **{f'guests-{number}-{key}': value for key, value in fields.items()}}


class PageCase(TestCase):
    def invite(self):
        self.client.get(reverse('protection:card_link', args=[settings.GUEST_CODE]))

    def reply(self, data, page='rsvp'):
        return self.client.post(reverse(page), data)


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

    def test_the_deadline_day_itself_is_open(self):
        self.invite()
        with override_settings(RSVP_DEADLINE_DATE=date(2027, 6, 1)), patch('website.access.venue_now') as now:
            now.return_value = datetime(2027, 6, 1, 12)
            self.assertEqual(self.reply(answer(attending='')).status_code, 422)
            now.return_value = datetime(2027, 6, 2, 12)
            self.assertContains(self.reply(answer()), 'OSA är stängd')
            self.assertNotIn(access.ANSWER, self.client.session)
            self.assertNotContains(self.client.get(reverse('home')), 'data-view="rsvp"')

    def test_after_the_deadline_an_answer_can_be_read_but_not_changed(self):
        self.invite()
        self.reply(answer())
        with override_settings(RSVP_DEADLINE_DATE=date(2020, 1, 1)):
            page = self.reply(answer(name='Annan Person'), 'my_rsvp')
            self.assertContains(page, 'Astrid Exempel')
            self.assertNotContains(page, 'Spara ändringar')
        self.assertEqual(self.client.session[access.ANSWER]['name'], 'Astrid Exempel')

    def test_an_answer_is_kept_when_the_code_changes(self):
        self.invite()
        self.reply(answer())
        with override_settings(GUEST_CODE='654321'):
            self.assertContains(self.client.get(reverse('home')), 'Mitt OSA')
            self.assertContains(self.client.get(reverse('my_rsvp')), 'Astrid Exempel')


class RsvpTests(PageCase):
    def setUp(self):
        self.invite()

    def saved(self):
        return self.client.session.get(access.ANSWER)

    def test_reply_change_and_start_over(self):
        self.assertRedirects(self.reply(answer()), reverse('receipt'))
        self.assertEqual(self.saved()['guests'][0]['meal'], 'fish')
        self.assertRedirects(self.client.get(reverse('rsvp')), reverse('my_rsvp'))
        self.assertContains(self.client.get(reverse('my_rsvp')), 'value="fish" checked')
        self.reply(answer(guests_0__meal='veg'), 'my_rsvp')
        self.assertEqual(self.saved()['guests'][0]['meal'], 'veg')
        self.client.post(reverse('forget'))
        self.assertIsNone(self.saved())

    def test_a_no_needs_only_name_and_email(self):
        self.assertRedirects(self.reply(answer(attending='no', guests_0__meal=None)), reverse('receipt'))
        self.assertEqual(self.saved()['guests'], [])

    def test_a_no_with_an_error_does_not_ask_for_meals(self):
        page = self.reply(answer(attending='no', email='', guests_0__meal=None))
        self.assertContains(page, 'Skriv din mejladress.', status_code=422)
        self.assertRegex(page.content.decode(), r'id="id_guests-0-meal_error" role="alert" hidden')

    def test_exactly_one_known_meal_per_guest(self):
        for meals in (None, ['fish', 'meat'], 'soup'):
            with self.subTest(meals):
                self.assertEqual(self.reply(answer(guests_0__meal=meals)).status_code, 422)
        self.assertIsNone(self.saved())

    def test_one_companion_and_one_infant(self):
        party = answer(**{'guests-TOTAL_FORMS': '3'}, **extra(1, name='Nils Provsson', meal='veg', bus='on'), **extra(2, 'infant', name='Maja Testberg'))
        self.assertRedirects(self.reply(party), reverse('receipt'))
        self.assertEqual([(g['kind'], g['meal'], g['bus']) for g in self.saved()['guests']], [('contact', 'fish', False), ('guest', 'veg', True), ('infant', None, False)])

    def test_the_server_holds_the_guest_limits(self):
        two = answer(**{'guests-TOTAL_FORMS': '3'}, **extra(1, name='Nils', meal='veg'), **extra(2, name='Maja', meal='veg'))
        many = answer(**{'guests-TOTAL_FORMS': '4'}, **extra(1, name='Nils', meal='veg'), **extra(2, 'infant', name='Maja'), **extra(3, 'infant', name='Olle'))
        no_contact = answer(**{'guests-0-kind': 'guest', 'guests-0-name': 'Nils'})
        for data in (two, many, no_contact, answer(**{'guests-TOTAL_FORMS': '0'}), answer(**{'guests-TOTAL_FORMS': 'x'})):
            self.assertEqual(self.reply(data).status_code, 422)
        self.assertIsNone(self.saved())

    def test_guests_can_be_added_and_removed_without_javascript(self):
        page = self.reply(answer(add='guest', message='Hej!'))
        self.assertContains(page, 'name="guests-1-name"')
        self.assertContains(page, 'value="Astrid Exempel"')
        self.assertContains(page, 'Hej!')
        page = self.reply(answer(remove='1', **{'guests-TOTAL_FORMS': '2'}, **extra(1, name='Nils')))
        self.assertNotContains(page, 'name="guests-1-name"')
        self.assertIsNone(self.saved())

    def test_an_incomplete_address_is_explained(self):
        self.assertContains(self.reply(answer(email='astrid')), 'Skriv en hel mejladress', status_code=422)

    def test_typed_text_is_escaped(self):
        page = self.reply(answer(name='<script>x</script>', email=''))
        self.assertNotContains(page, '<script>x', status_code=422)

    def test_a_new_link_gives_the_same_reply_to_everyone(self):
        self.reply(answer())
        pages = [self.client.post(reverse('recover'), {'email': email}).content.decode().replace(email, 'X') for email in ('astrid@example.se', 'okand@example.se')]
        strip = [page.split('<main')[1].split('csrfmiddlewaretoken')[0] for page in pages]
        self.assertIn('Om X har svarat', strip[0])
        self.assertEqual(*strip)


class PreviewTests(PageCase):
    @override_settings(DESIGN_PREVIEW=False)
    def test_nothing_is_shown_in_production(self):
        self.assertNotContains(self.client.get('/?preview=1'), 'preview-bar')

    @override_settings(DESIGN_PREVIEW=True)
    def test_the_kinds_of_visit(self):
        for visit, label in (('public', None), ('invited', 'OSA'), ('answered', 'Mitt OSA'), ('closed', None), ('answered-closed', 'Mitt OSA')):
            with self.subTest(visit):
                if not self.preview(visit):
                    self.skipTest('The preview is only there with DJANGO_DEBUG=1')
                page = self.client.get('/').content.decode()
                self.assertEqual(re.findall(r'data-view="rsvp"[^>]*>([^<]+)', page), [label] if label else [])

    def preview(self, visit):
        return self.client.get('/forhandsvisning/', {'visit': visit}).status_code == 302

    def test_sample_answer_is_a_valid_shape(self):
        self.assertEqual({guest['kind'] for guest in SAMPLE_ANSWER['guests']}, {'contact', 'guest'})
