# Simon & Matilda's wedding website

A mobile-first wedding website with a shared QR-code RSVP link, an animated watercolor entrance, and a guest photo gallery.

The current static design combines Home, Program, practical information and RSVP. The earlier prototype contains the watercolor entrance, simulated submission, personal editing and email flows. Open [the approved interactive guide](context/guide/index.html) locally, or add `?preview=1` to exercise invitation states and schedule times. The Django site below is built from it.

## Project notes

- [Lead developer brief](BRIEF.md) and [Django handoff](context/django-handoff.md) describe the design baseline, component structure and outstanding model decisions.
- [Wedding guide](context/guide/README.md) documents the current interactive design.

- [RSVP rules](context/osa.md) covers guest access, deadlines, attendance lists, and the admin audit trail.
- [Mobile prototype](context/design.md) describes the entrance animation and the screens to prototype.
- [Alloy model](spec/wedding-rsvp.als) explores stale forms, deadline handling, version changes, and audit events. The deliberately false `RawBusChoicesWouldAlsoWork` assertion is expected to produce a counterexample.

## Shared rules

`rsvp_rules/` holds the RSVP rules that do not need Django: limits read from the environment (`.env.example` lists them, such as `RSVP_MAX_EXTRA_GUESTS`), a check that an address looks deliverable, typo suggestions and autocomplete for common mail domains, and clean-up of names and messages. Django's forms and models import it, and `python3 -m rsvp_rules.export` writes the same limits to `prototype/config.js` for the browser. Run the tests with `python3 -m unittest discover -s rsvp_rules/tests -t .`.

## The site

```sh
make setup      # .env, virtual environment, dependencies, database (SQLite)
make seed       # made-up replies and invitations
make account    # a login for the hosts' pages
make run        # http://127.0.0.1:8000/
```

`make help` lists the rest. Locally the guest code is `123456`, so the QR address is `/osa/123456/`. The hosts' pages are at `/vardar/`. Add `?preview=1` to try kinds of visit and times of the wedding day (only with `DJANGO_DEBUG=1`).

| Path | Contents |
| --- | --- |
| `website/` | The guide and the card. Texts are in `content.py`, who may see what in `access.py`. |
| `rsvp/` | Replies: models, rules, the services that write them, mails and personal links. |
| `protection/` | The shared guest code, Turnstile and counting of tries. |
| `hosts/` | The couple's own pages: guests, export, guest list and log. |
| `audit/` | What happened, and how much the site is used. |
| `photos/` | The plan for the shared album. Not built yet. |
| `rsvp_rules/` | Limits and checks without Django. |
| `templates/`, `static/` | One small file per part. Values come from `palette.css` and `tokens.css`. |

Each app's docstring (`__init__.py`) says what it does and which decisions it rests on. Paintings, fonts and washes are served from `prototype/assets/` under `/static/assets/`, so new illustrations are picked up without copying.

```sh
make test       # Python, then the pages in Chrome (npm install first)
make verify     # lint, checks, migrations and tests
```

CI runs the Python tests on PostgreSQL. Hosting, settings and what to check before the cards are printed: [context/railway.md](context/railway.md).
