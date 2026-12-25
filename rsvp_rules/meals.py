"""Validate the complete multivalue field for one person, before flattening POST data."""

def validate_meal(values, *, meals, attending):
    """Pass e.g. request.POST.getlist(field_name) for each guest, and the keys there are to choose."""
    if not isinstance(values, (tuple, list)):
        raise ValueError('Expected a list of submitted meal choices')
    if not attending and not values:
        return None
    if not attending or len(values) != 1 or values[0] not in meals:
        raise ValueError('Exactly one meal is required per attending guest')
    return values[0]
