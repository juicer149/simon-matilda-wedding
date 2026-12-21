# Simon & Matilda's wedding website

A mobile-first wedding website with a shared QR-code RSVP link, an animated watercolor entrance, and a guest photo gallery.

The current static design combines Home, Program, practical information and RSVP. The earlier prototype contains the watercolor entrance, simulated submission, personal editing and email flows. Open [the approved interactive guide](context/guide/index.html) locally, or add `?preview=1` to exercise invitation states and schedule times. Django and PostgreSQL are planned for the next implementation stage.

## Project notes

- [Lead developer brief](BRIEF.md) and [Django handoff](context/django-handoff.md) describe the design baseline, component structure and outstanding model decisions.
- [Wedding guide](context/guide/README.md) documents the current interactive design.

- [RSVP rules](context/osa.md) covers guest access, deadlines, attendance lists, and the admin audit trail.
- [Mobile prototype](context/design.md) describes the entrance animation and the screens to prototype.
- [Alloy model](spec/wedding-rsvp.als) explores stale forms, deadline handling, version changes, and audit events. The deliberately false `RawBusChoicesWouldAlsoWork` assertion is expected to produce a counterexample.

## Shared rules

`rsvp_rules/` holds the RSVP rules that do not need Django: limits read from the environment (`.env.example` lists them, such as `RSVP_MAX_EXTRA_GUESTS`), a check that an address looks deliverable, typo suggestions and autocomplete for common mail domains, and clean-up of names and messages. Django's forms and models are meant to import it, and `python3 -m rsvp_rules.export` writes the same limits to `prototype/config.js` for the browser. Run the tests with `python3 -m unittest discover -s rsvp_rules/tests -t .`.

The planned implementation uses Django templates, CSS, JavaScript, and PostgreSQL. The photo flow builds on [Event Guestbook](https://github.com/juicer149/event-guestbook).
