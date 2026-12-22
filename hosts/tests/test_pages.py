import csv
import io
import re
from pathlib import Path

from django.conf import settings
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse

from audit.models import Event, PageView
from hosts import events
from hosts.demo import add_invitations
from hosts.models import Invitation, Match
from rsvp import selectors

from .helpers import HostCase, reply

HOSTILE = '=HYPERLINK("x")<script>alert(1)</script>'


class AccessTests(HostCase):
    def test_every_page_wants_a_login(self):
        self.client.logout()
        pages = [('guests', ()), ('reply', (1,)), ('edit_reply', (1,)), ('export', ()), ('invitations', ()), ('log', ())]
        posts = [('edit_reply', (1,)), ('replace_link', (1,)), ('add_invitations', ()), ('change_invitation', (1,)), ('remove_invitation', (1,)),
                 ('add_match', ()), ('remove_match', (1,)), ('dismiss_match', ())]
        for method, names in (('get', pages), ('post', posts)):
            for name, args in names:
                with self.subTest(name):
                    address = reverse(f'hosts:{name}', args=args)
                    response = getattr(self.client, method)(address)
                    self.assertRedirects(response, f'{reverse("hosts:login")}?next={address}', fetch_redirect_response=False)

    def test_changes_are_posts_with_csrf(self):
        self.assertEqual(self.client.get(reverse('hosts:add_invitations')).status_code, 405)
        client = self.client_class(enforce_csrf_checks=True)
        client.force_login(self.host, backend='django.contrib.auth.backends.ModelBackend')
        self.assertEqual(client.post(reverse('hosts:add_invitations'), {'lines': 'Anna Berg'}).status_code, 403)
        self.assertFalse(Invitation.objects.exists())


class GuestTests(HostCase):
    def setUp(self):
        super().setUp()
        reply({'name': 'Östen Test', 'bus': True, 'diet': 'gluten'}, {'name': 'Liten Test', 'kind': 'infant'}, message='Vi ses!')
        reply({'name': 'Anna Berg', 'meal': 'fish'}, {'name': 'Erik Berg', 'status': 'not_coming', 'meal': 'meat', 'bus': True, 'diet': 'nötter'},
              email='anna@example.se')

    def names(self, query=''):
        return [row['guest'].name for row in self.client.get(reverse('hosts:guests') + query).context['rows']]

    def totals(self, query=''):
        return {total['label']: total['number'] for total in self.client.get(reverse('hosts:guests') + query).context['totals']}

    def test_filters_combine_and_count_only_those_who_come(self):
        self.assertEqual(self.names(), ['Anna Berg', 'Erik Berg', 'Liten Test', 'Östen Test'])
        self.assertEqual(self.names('?svar=inte'), ['Erik Berg'])
        self.assertEqual(self.names('?mat=meat'), ['Östen Test'])
        self.assertEqual(self.names('?buss=ja&kost=ja'), ['Östen Test'])
        self.assertEqual(self.names('?barn=ja'), ['Liten Test'])
        self.assertEqual(self.names('?q=ANNA@exam&svar=kommer'), ['Anna Berg'])
        self.assertEqual(self.names('?q=östen'), ['Östen Test'])
        self.assertEqual(self.names('?mat=påhitt&sortera=x'), self.names())
        totals = self.totals()
        self.assertEqual((totals['kommer'], totals['kött'], totals['fisk'], totals['på bussen'], totals['med specialkost']), (3, 1, 1, 1, 1))
        self.assertEqual(self.totals('?mat=fish')['kommer'], 1)

    def test_chosen_allergies_count_as_special_food_and_are_shown(self):
        reply({'name': 'Vera Val', 'allergies': ['nuts', 'lactose']}, {'name': 'Bo Both', 'allergies': ['nuts'], 'diet': 'kiwi'},
              {'name': 'Nej Val', 'status': 'not_coming', 'allergies': ['nuts', 'vegan']}, email='val@example.se')
        self.assertEqual(self.names('?kost=ja'), ['Bo Both', 'Vera Val', 'Östen Test'])
        self.assertEqual((self.totals()['med specialkost'], selectors.counts()['diet']), (3, 3))
        self.assertEqual({guest.name for guest in selectors.diet_list()}, {'Bo Both', 'Vera Val', 'Östen Test'})
        response = self.client.get(reverse('hosts:guests'))
        self.assertEqual({total['label']: total['number'] for total in response.context['allergy_totals']},
                         {'gluten/celiaki': 0, 'laktos': 1, 'nötter': 2, 'skaldjur': 0, 'vegan': 0, 'med egen text': 2})
        for text in ('Laktos, Nötter', 'Nötter, kiwi'):
            self.assertContains(response, text)
        content = self.client.get(reverse('hosts:export') + '?q=val@').content.decode()
        for cell in ('"Laktos, Nötter"', '"Nötter, kiwi"'):
            self.assertIn(cell, content)
        self.assertNotIn('Vegan', content)     # who stays at home orders no food
        submission = self.client.get(reverse('hosts:guests') + '?q=vera').context['rows'][0]['submission']
        self.assertContains(self.client.get(reverse('hosts:reply', args=[submission.pk])), 'Laktos, Nötter')

    def test_the_totals_agree_with_the_rsvp_lists(self):
        reply({'name': 'Stannar Hemma', 'status': 'not_coming', 'meal': 'veg', 'bus': True, 'diet': 'ägg'},
              {'name': 'Lill Hemma', 'kind': 'infant', 'status': 'not_coming', 'diet': 'mjölk'})
        reply({'name': 'Mor Test'}, {'name': 'Bebis Test', 'kind': 'infant', 'diet': 'mjölk'})
        shown, counted = self.totals(), selectors.counts()
        names = {'kommer': 'coming', 'kommer inte': 'not_coming', 'kött': 'meat', 'fisk': 'fish', 'vegetariskt': 'veg',
                 'på bussen': 'bus', 'med specialkost': 'diet', 'spädbarn': 'infants'}
        self.assertEqual(shown, {label: counted[key] for label, key in names.items()})
        for query, key in (('svar=kommer', 'coming'), ('mat=meat', 'meat'), ('buss=ja', 'bus'), ('kost=ja', 'diet')):
            self.assertEqual(len(self.names(f'?{query}')), counted[key])

    def test_sorting(self):
        self.assertEqual(self.names('?sortera=sallskap'), ['Anna Berg', 'Erik Berg', 'Östen Test', 'Liten Test'])
        self.assertEqual(self.names('?sortera=senast')[:2], ['Anna Berg', 'Erik Berg'])

    def test_links_keep_the_other_filters(self):
        response = self.client.get(reverse('hosts:guests') + '?mat=meat&q=test')
        self.assertContains(response, 'href="?mat=meat&amp;q=test&amp;buss=ja"')
        self.assertContains(response, 'href="?q=test"')   # the chosen dish again takes it off
        self.assertContains(response, f'{reverse("hosts:export")}?mat=meat&amp;q=test')

    def test_the_reply_has_its_own_page(self):
        submission = self.client.get(reverse('hosts:guests') + '?q=anna').context['rows'][0]['submission']
        response = self.client.get(reverse('hosts:reply', args=[submission.pk]))
        for text in ('mailto:anna@example.se', 'Anna Berg', 'Erik Berg'):
            self.assertContains(response, text)
        self.assertEqual(self.client.get(reverse('hosts:reply', args=[999])).status_code, 404)

    def test_the_number_of_queries_does_not_grow(self):
        def count():
            with CaptureQueriesContext(connection) as queries:
                self.client.get(reverse('hosts:guests'))
            return len(queries)
        count()
        before = count()
        for number in range(10):
            reply({'name': f'Gäst {number}', 'allergies': ['nuts']})
        self.assertEqual(count(), before)
        with CaptureQueriesContext(connection) as queries:
            self.client.get(reverse('hosts:export'))
        self.assertEqual(sum('rsvp_guestallergy' in query['sql'] for query in queries), 1)

    def test_hostile_names_are_text(self):
        reply({'name': HOSTILE, 'diet': '@SUM(1)'}, {'name': '+46 Test', 'status': 'not_coming'})
        self.assertNotContains(self.client.get(reverse('hosts:guests')), '<script>alert')
        response = self.client.get(reverse('hosts:export'))
        content = response.content.decode()
        self.assertTrue(content.startswith('\ufeff"Namn";"Svar";'))
        self.assertIn('attachment', response['Content-Disposition'])
        cells = [cell for line in csv.reader(io.StringIO(content[1:]), delimiter=';') for cell in line]
        self.assertIn("'" + HOSTILE, cells)
        self.assertIn("'@SUM(1)", cells)
        self.assertIn("'+46 Test", cells)
        self.assertFalse([cell for cell in cells if cell.startswith(('=', '+', '-', '@', '\t', '\r'))])

    def test_the_export_follows_the_filter(self):
        content = self.client.get(reverse('hosts:export') + '?svar=inte').content.decode()
        self.assertEqual(content.splitlines()[1:], ['"Erik Berg";"Kommer inte";"";"";"";"";"Anna Berg"'])


class InvitationTests(HostCase):
    def post(self, name, *args, **data):
        return self.client.post(reverse(f'hosts:{name}', args=args), data, follow=True)

    def overview(self):
        return self.client.get(reverse('hosts:invitations')).context

    def test_pasting_skips_what_is_there(self):
        self.post('add_invitations', lines='Anna Berg, Erik Berg\n\nLiv Ek')
        response = self.post('add_invitations', lines='erik berg och anna berg\nNy Person\nNy  person')
        self.assertContains(response, '1 nya inbjudningar. 2 fanns redan.')
        self.assertEqual(Invitation.objects.count(), 3)
        self.assertEqual([event.details for event in Event.objects.filter(kind='hosts.invitations_added')], [{'count': 1}, {'count': 2}])

    def test_a_invitation_can_be_changed_and_removed(self):
        self.post('add_invitations', lines='Anna Berg\nLiv Ek')
        invitation = Invitation.objects.get(names='Anna Berg')
        self.assertContains(self.post('change_invitation', invitation.pk, names='liv ek'), 'ändrades inte')
        self.post('change_invitation', invitation.pk, names='Anna Bergh')
        self.post('remove_invitation', invitation.pk)
        self.assertEqual([c.names for c in Invitation.objects.all()], ['Liv Ek'])
        self.assertEqual(Event.objects.get(kind='hosts.invitation_removed').subject_id, str(invitation.pk))
        self.assertNotIn('Anna', str(list(Event.objects.values('details'))))

    def test_confirming_and_undoing_a_suggestion(self):
        submission = reply('Asa Lind')
        self.post('add_invitations', lines='Åsa Lind\nUtan Svar')
        invitation = Invitation.objects.get(names='Åsa Lind')
        before = self.overview()
        self.assertEqual((len(before['answered']), len(before['suggested']), len(before['waiting']), len(before['loose'])), (0, 1, 1, 1))
        self.post('add_match', invitation=invitation.pk, submission=submission.pk)
        self.post('add_match', invitation=invitation.pk, submission=submission.pk)
        after = self.overview()
        self.assertEqual((len(after['answered']), len(after['suggested']), len(after['loose'])), (1, 0, 0))
        self.post('remove_match', Match.objects.get().pk)
        self.assertFalse(Match.objects.exists())
        self.assertEqual(len(self.overview()['suggested']), 1)
        self.assertEqual(Event.objects.filter(kind='hosts.match_added').count(), 1)
        self.assertEqual(Event.objects.filter(kind='hosts.match_removed').count(), 1)

    def test_bad_ids_are_not_found(self):
        for invitation in ('x', '9' * 30, '9' * 5000):
            self.assertEqual(self.post('add_match', invitation=invitation, submission='1').status_code, 404)

    def test_odd_lines(self):
        self.assertContains(self.post('add_invitations', lines='An\0na Berg\n' + 'Lång ' * 100), 'Raden är för lång')
        self.assertEqual(Invitation.objects.get().names, 'Anna Berg')

    def test_a_no_ends_a_match_by_name_until_linked_by_hand(self):
        submission = reply('Anna Berg')
        self.post('add_invitations', lines='Anna Berg')
        invitation = Invitation.objects.get()
        self.assertContains(self.client.get(reverse('hosts:invitations')), 'Stämmer inte')
        self.post('dismiss_match', invitation=invitation.pk, submission=submission.pk)
        after = self.overview()
        self.assertEqual((len(after['answered']), len(after['suggested']), len(after['waiting']), len(after['loose'])), (0, 0, 1, 1))
        self.post('add_match', invitation=invitation.pk, submission=submission.pk)
        self.assertEqual(len(self.overview()['answered']), 1)

    def test_hostile_invitation_names_are_text(self):
        self.post('add_invitations', lines='<img src=x onerror=alert(1)>')
        self.assertNotContains(self.client.get(reverse('hosts:invitations')), '<img src=x')

    def test_demo_invitations(self):
        names = ['Alva', 'Bo', 'Cleo', 'Dag', 'Ebba', 'Frans', 'Greta', 'Hugo', 'Iris', 'Jack', 'Kajsa', 'Loke']
        submissions = [reply(f'{name} {name[::-1].title()}ström') for name in names]
        add_invitations(submissions)
        context = self.overview()
        self.assertTrue(context['answered'] and context['suggested'] and context['waiting'] and context['loose'])


class LogTests(HostCase):
    def test_events_in_swedish_with_names_and_unknown_kinds(self):
        submission = reply('Anna Berg')
        Event.objects.create(kind='rsvp.changed', actor='guest', subject_type='rsvp.submission', subject_id=str(submission.pk),
                             details={'fields': ['diet'], 'guests': [submission.guests.get().pk]})
        Event.objects.create(kind='photos.uploaded', actor='system')
        response = self.client.get(reverse('hosts:log'))
        for text in ('Ändrat svar', 'Anna Berg', '(specialkost för Anna Berg)', 'photos.uploaded'):
            self.assertContains(response, text)
        filtered = self.client.get(reverse('hosts:log') + '?typ=photos.uploaded')
        self.assertEqual([event['what'] for event in filtered.context['events']], ['photos.uploaded'])

    def test_pagination(self):
        for _ in range(60):
            Event.objects.create(kind='rsvp.created', actor='guest')
        self.assertContains(self.client.get(reverse('hosts:log')), 'Sida 1 av 2')
        self.assertEqual(len(self.client.get(reverse('hosts:log') + '?sida=2').context['events']), 10)

    def test_usage(self):
        for page, visit in (('home', 'a'), ('home', 'a'), ('home', ''), ('info', 'b')):
            PageView.objects.create(page=page, visit=visit)
        context = self.client.get(reverse('hosts:log')).context
        self.assertEqual([(row['title'], row['views'], row['share']) for row in context['pages'][:2]], [('Hem', 3, 100), ('Bra att veta', 1, 33)])
        self.assertEqual((context['days'][0]['views'], context['days'][0]['visits'], context['visits']), (4, 2, 2))

    def test_every_recorded_kind_is_in_swedish(self):
        recorded = set()
        for app in ('audit', 'hosts', 'protection', 'rsvp', 'website'):
            for source in (Path(settings.BASE_DIR) / app).rglob('*.py'):
                if 'tests' not in source.parts:
                    recorded.update(re.findall(r"(?:record|_log)\(\s*'([a-z_]+\.[a-z_]+)'", source.read_text(encoding='utf-8')))
        self.assertLessEqual({'rsvp.created', 'rsvp.link_replaced', 'hosts.logged_in'}, recorded)
        self.assertFalse(recorded - set(events.KINDS))
