from datetime import date
from unittest.mock import patch

from django.conf import settings
from django.test import SimpleTestCase, override_settings
from django.urls import reverse

from website import access
from website.content import SAMPLE_ANSWER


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


class PageCase(SimpleTestCase):
    def setUp(self):
        self.client.defaults['HTTP_ACCEPT_LANGUAGE'] = 'sv-SE,sv;q=0.9'

    def invite(self):
        self.client.get(reverse('invite'))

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

    def test_days_left_are_counted_at_the_venue(self):
        with patch('website.views.access.venue_now') as now:
            for day, text in ((date(2027, 8, 5), 'dagar kvar</p>'), (date(2027, 8, 6), 'dag kvar</p>'), (date(2027, 8, 7), '<span class="days">Idag</span>')):
                now.return_value.date.return_value = day
                self.assertContains(self.client.get(reverse('home')), text)

    def test_bus_facts_are_the_same_everywhere(self):
        self.invite()
        for page in ('info', 'rsvp'):
            self.assertContains(self.client.get(reverse(page)), 'Från Halmstad resecentrum går bussen kl. 15.30')


class LanguageTests(PageCase):
    def language(self, header):
        return self.client.get(reverse('home'), headers={'accept-language': header})['Content-Language']

    def test_scandinavians_get_swedish_and_others_english(self):
        for header, expected in (('sv-SE,sv;q=0.9,en;q=0.8', 'sv'), ('nb-NO', 'sv'), ('da', 'sv'), ('en-GB,en;q=0.9', 'en'), ('de-DE,de;q=0.9', 'en'), ('', 'sv')):
            with self.subTest(header):
                self.assertEqual(self.language(header), expected)

    def test_a_choice_wins_over_the_browser(self):
        response = self.client.post(reverse('set_language'), {'language': 'en', 'next': reverse('program')})
        self.assertRedirects(response, reverse('program'), fetch_redirect_response=False)
        self.assertContains(self.client.get(reverse('program')), 'Ceremony')

    def test_every_text_is_translated(self):
        catalogue = (settings.LOCALE_PATHS[0] / 'en/LC_MESSAGES/django.po').read_text(encoding='utf-8')
        entries = catalogue.split('\n\n')[1:]
        self.assertGreater(len(entries), 90)
        self.assertEqual([entry for entry in entries if entry.rstrip().endswith('msgstr ""') or '#, fuzzy' in entry], [])


class AccessTests(PageCase):
    def test_ordinary_visitors_see_the_guide_without_rsvp(self):
        self.assertNotContains(self.client.get(reverse('home')), 'data-view="rsvp"')
        self.assertRedirects(self.client.get(reverse('rsvp')), reverse('invite'))

    def test_the_card_opens_the_rsvp(self):
        self.invite()
        self.assertContains(self.client.get(reverse('home')), 'data-view="rsvp"')
        self.assertEqual(self.client.get(reverse('rsvp')).status_code, 200)

    def test_the_deadline_day_itself_is_open(self):
        self.invite()
        with override_settings(RSVP_DEADLINE_DATE=date(2027, 6, 1)), patch('website.access.venue_now') as now:
            now.return_value.date.return_value = date(2027, 6, 1)
            self.assertEqual(self.reply(answer(attending='')).status_code, 422)
            now.return_value.date.return_value = date(2027, 6, 2)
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


class RsvpTests(PageCase):
    def setUp(self):
        super().setUp()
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

    def test_sample_answer_is_a_valid_shape(self):
        self.assertEqual({guest['kind'] for guest in SAMPLE_ANSWER['guests']}, {'contact', 'guest'})
