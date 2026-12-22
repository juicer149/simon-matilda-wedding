"""The replies: who comes, what they eat and how they travel.

Modules
    models.py    Submission (a household's reply) and Guest (one person in it)
    services.py  the only code that writes them, each change with its log event
    links.py     the personal link to Mitt OSA, and this browser's reply
    mails.py     confirmation, "you have already replied" and new link
    forms.py     the form as the guest sees it
    views.py     the guest's pages under /osa/

Decided by the couple and the owner
    - A person who cannot come is marked NOT_COMING, never deleted. Their
      choices stay but are not counted, and "no" is distinguishable from "has
      not answered".
    - The contact person can drop out while others come. The next adult becomes
      the contact; the email address stays and can be changed. An infant can
      not take over: with no adult left the whole party is not coming.
    - Infants have no meal and no seat on the bus.
    - Guests may add one companion and one infant. A host may add more.
    - A reply with an address that has already replied changes nothing. The page
      looks the same as always, and the address gets a mail with its link.
    - Every save compares the version the form was drawn from (context/osa.md).
"""
