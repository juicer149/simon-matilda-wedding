"""Every write to a reply goes through here.

Contract (raise, never return error codes):

    create(party, received_at) -> Submission
        A new reply. AlreadyReplied if the address has one.
    change(submission_id, party, expected_version, *, host=None, received_at) -> Submission
        Locks the row, compares versions (StaleVersion), checks the deadline
        for guests (DeadlinePassed; a host may always change), applies the
        party. Identical facts change neither data, version nor log.
    new_link(email) -> Submission | None
        Replaces link_key, which ends the old link.

A party is a plain structure (Party/Person dataclasses, defined here), so the
guest's form and the host's page save the same way. Each real change writes
exactly one audit event in the same transaction, naming the changed fields but
never their values. Mails are sent with transaction.on_commit.
"""


class ReplyError(Exception):
    pass


class AlreadyReplied(ReplyError):
    pass


class StaleVersion(ReplyError):
    pass


class DeadlinePassed(ReplyError):
    pass
