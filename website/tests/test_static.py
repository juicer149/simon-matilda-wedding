"""The static files as they are built for production."""
import json
import re

from django.core.management import call_command

# The address of an import, static or made while running.
IMPORT = re.compile(r"""(?m)(?:^import[^'"\n]*?|\bimport\()['"](\.\.?/[^'"\n]+)['"]""")


def test_every_imported_module_has_a_hashed_name(tmp_path, settings):
    settings.STATIC_ROOT = tmp_path
    settings.STORAGES = {**settings.STORAGES, 'staticfiles': {'BACKEND': 'config.storage.ModuleManifestStorage'}}
    call_command('collectstatic', interactive=False, verbosity=0)
    names = json.loads((tmp_path / 'staticfiles.json').read_text())['paths']
    hashed = {(tmp_path / name).resolve() for name in names.values()}
    imports = [
        (name, address, (tmp_path / built).parent / address)
        for name, built in names.items() if name.startswith('js/') and name.endswith('.js')
        for address in IMPORT.findall((tmp_path / built).read_text())
    ]
    assert any(address.startswith('../') for _, address, _ in imports)
    assert [(name, address) for name, address, target in imports if target.resolve() not in hashed] == []
