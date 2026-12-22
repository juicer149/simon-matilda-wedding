import pytest

from hosts.matching import match, normalise, similar, sort_key
from hosts.rules import parse_names


@pytest.mark.parametrize('a, b', [('Anna  Berg', 'anna berg '), ('André Lind', 'Andre Lind'), ('Anna-Karin Ek', 'Anna Karin Ek'), ('ÅSA', 'a\u030asa')])
def test_case_accents_and_spacing_are_ignored(a, b):
    assert normalise(a) == normalise(b)


def test_swedish_letters_are_letters():
    assert normalise('Åsa') != normalise('Asa')
    assert similar('Åsa Berg', 'Asa Berg')
    assert sorted(['Östen', 'Zara', 'Åke'], key=sort_key) == ['Zara', 'Åke', 'Östen']


@pytest.mark.parametrize('a, b, expected', [
    ('Erik Berg', 'Erik Borg', True), ('Alex Berg', 'Alexandra Berg', True), ('Al Berg', 'Alexandra Berg', False),
    ('Alex Berg', 'Alexandra Lind', False), ('Anna Berg', 'Johan Berg', False),
])
def test_similar(a, b, expected):
    assert similar(a, b) is expected


def test_one_exact_name_answers_the_invitation():
    answered, suggestions, loose = match({1: ['Anna Berg', 'Erik Berg']}, {7: ['erik berg']}, {})
    assert (answered, suggestions, loose) == ({1: {7: 'exact'}}, {}, [])


def test_a_similar_name_is_only_suggested():
    answered, suggestions, loose = match({1: ['Asa Lind']}, {7: ['Åsa Lind'], 8: ['Okänd Person']}, {})
    assert (answered, suggestions, loose) == ({}, {1: [7]}, [7, 8])


@pytest.mark.parametrize('invitations, replies', [
    ({1: ['Anna Berg'], 2: ['Anna Berg']}, {7: ['Anna Berg']}),
    ({1: ['Anna Berg']}, {7: ['Anna Berg'], 8: ['Anna Berg']}),
])
def test_a_shared_name_is_never_ticked_off_by_itself(invitations, replies):
    answered, suggestions, loose = match(invitations, replies, {})
    assert not answered
    assert suggestions[1] == list(replies)
    assert loose == list(replies)


def test_the_hosts_yes_answers_and_ends_the_suggestions():
    answered, suggestions, loose = match({1: ['Anna Berg'], 2: ['Anna Berg']}, {7: ['Anna Berg']}, {7: 2})
    assert (answered, suggestions, loose) == ({2: {7: 'confirmed'}}, {}, [])


def test_a_first_name_borrows_the_surname_on_the_invitation():
    _, suggestions, _ = match({1: ['Anna', 'Erik Berg']}, {7: ['Anna Berg']}, {})
    assert suggestions == {1: [7]}


def test_lines_are_split_on_commas_and_and():
    assert parse_names(' Anna Berg och  Erik Berg & Liv Berg, ') == 'Anna Berg, Erik Berg, Liv Berg'
    assert parse_names('Rochelle Ek') == 'Rochelle Ek'
    assert parse_names(' - ') == ''
