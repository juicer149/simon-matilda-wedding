from whitenoise.storage import CompressedManifestStaticFilesStorage


class ModuleManifestStorage(CompressedManifestStaticFilesStorage):
    """Hashed names also for the files JavaScript modules import, so a deploy
    never mixes a new module with an old one from the browser's cache.

    Django's own support for this needs a semicolon after each import, which
    this project does not write.
    """
    patterns = (*CompressedManifestStaticFilesStorage.patterns, ('*.js', (
        (r"""(?m)^(?P<matched>(?P<names>import[^'"\n]*?)['"](?P<url>\.\.?/[^'"\n]+)['"])""", """%(names)s'%(url)s'"""),
        (r"""(?P<matched>import\(['"](?P<url>\.\.?/[^'"\n]+)['"]\))""", """import('%(url)s')"""),
    )))
