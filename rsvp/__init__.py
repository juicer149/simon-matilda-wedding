"""The replies: who comes, what they eat and how they travel.

Modules
    models.py    Submission (a household's reply) and Guest (one person in it)
    datatypes.py Party and Person, and what a person can choose
    rules.py     limits, the deadline and how a household adds up
    errors.py    why a reply was not saved
    services.py  the only code that writes replies, each change with its log event
    selectors.py who is coming, the bus and diet lists, and the totals
    links.py     the personal link to Mitt OSA, and this browser's reply
    mails.py     confirmation, "you have already replied", the link, a new address
    forms.py     the form as the guest sees it
    views.py     the guest's pages under /osa/
    demo.py      made-up replies for local work (manage.py seed_demo)

Decided by the couple and the owner
    - A person who cannot come is marked NOT_COMING, never deleted. Their
      choices stay but are not counted, and "no" is distinguishable from "has
      not answered".
    - The contact person can drop out while others come. The next adult becomes
      the contact; the email address stays and can be changed. An infant can
      not take over: with no adult left the whole party is not coming.
    - Infants have no meal and no seat on the bus.
    - Guests may add one companion and one infant. A host may add more, and
      the guest can then keep them but not add beyond that. Only people who
      are coming count.
    - A reply with an address that has already replied changes nothing. The page
      looks the same as always, and the address gets a mail with its link.
    - An address the guest changes is used once confirmed from the mail sent to it.
      If another reply has it, that mail says so and the page does not.
    - Asking for the link sends the same one again. Only a host replaces it,
      and a host who corrects the address does so too.
    - Every save compares the version the form was drawn from (context/osa.md).
"""
