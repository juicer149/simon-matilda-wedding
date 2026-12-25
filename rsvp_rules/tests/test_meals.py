import unittest

from rsvp_rules.meals import validate_meal

MEALS = ('meat', 'fish', 'veg')


class MealTests(unittest.TestCase):
    def test_one_known_choice(self):
        for meal in MEALS:
            self.assertEqual(validate_meal([meal], meals=MEALS, attending=True), meal)

    def test_invalid_or_multiple(self):
        for values in ([], [''], ['other'], ['fish', 'veg'], ['meat', 'meat'], 'veg', None):
            with self.subTest(values=values), self.assertRaises(ValueError):
                validate_meal(values, meals=MEALS, attending=True)

    def test_declined(self):
        self.assertIsNone(validate_meal([], meals=MEALS, attending=False))
        with self.assertRaises(ValueError):
            validate_meal(['fish'], meals=MEALS, attending=False)
