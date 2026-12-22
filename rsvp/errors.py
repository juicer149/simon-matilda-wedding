"""Why a reply was not saved."""


class ReplyError(Exception):
    pass


class AlreadyReplied(ReplyError):
    """The address has another reply."""


class StaleVersion(ReplyError):
    """The reply has changed since the form was drawn."""


class DeadlinePassed(ReplyError):
    pass


class InvalidParty(ReplyError):
    """Does not add up. The text can be shown to the guest."""

    def __init__(self, message='Något i svaret stämmer inte. Ladda om sidan och försök igen.'):
        super().__init__(message)


class TooMany(InvalidParty):
    def __init__(self):
        super().__init__('Sällskapet har fler gäster än inbjudan gäller för. Hör av dig till oss om något inte stämmer.')
