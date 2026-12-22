"""The Railway service's build and start, as code.

Railway does not read this file when it deploys. After a change here run
`make railway-plan` to preview and `make railway-apply` to write it (needs
`pip install -e ".[deploy]"`, the railway CLI and a linked project).

Variables and the PostgreSQL service are made in Railway, see
context/railway.md. Never write a value from there in this file.
"""
from railway_sdk import define_railway, github, project, service

START = ' && '.join((
    'python manage.py migrate --noinput',
    # Old page views, counted tries and failed logins.
    'python manage.py prune_logs',
    # One process, four threads: a slow phone uploading holds one thread, not
    # the whole site. Everything counted or remembered is in the database, so
    # more workers would also be safe.
    'gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 1 --threads 4 --timeout 60',
))


@define_railway
def main(ctx=None):
    return project(
        'simon-matilda-wedding',
        variables={'managed': False},
        resources=[service(
            'wedding',
            source=github('juicer149/simon-matilda-wedding', branch='main', checkSuites=True),
            build={
                # Only collects files, so it runs with local defaults.
                'buildCommand': 'DJANGO_DEBUG=1 DJANGO_SECRET_KEY=build DJANGO_HASHED_STATIC=1 python manage.py collectstatic --noinput',
                'builder': 'RAILPACK',
            },
            start=START,
            replicas={'europe-west4-drams3a': 1},
        )],
    )
