import unittest

from rsvp_rules.meals import validate_meal


class MealTests(unittest.TestCase):
    def test_one_known_choice(self):
        for meal in ('meat', 'fish', 'veg'):
            self.assertEqual(validate_meal([meal], attending=True), meal)

    def test_invalid_or_multiple(self):
        for values in ([], [''], ['other'], ['fish', 'veg'], ['meat', 'meat'], 'veg', None):
            with self.subTest(values=values), self.assertRaises(ValueError):
                validate_meal(values, attending=True)

    def test_declined(self):
        self.assertIsNone(validate_meal([], attending=False))
        with self.assertRaises(ValueError):
            validate_meal(['fish'], attending=False)
