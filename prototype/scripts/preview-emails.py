"""Render the emails with sample values, to look at them in a browser.

    python3 scripts/preview-emails.py

Fills emails/_layout.html with each message in emails/messages.json and
writes emails/preview/<message>-<lang>.html and .txt (the plain-text part)
plus an index. The real site
renders the same layout as a Django template with the guest's own values.
"""
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EMAILS = ROOT / 'emails'
OUT = EMAILS / 'preview'
SAMPLE = {'name': 'Anna', 'link': '../../index.html?osa', 'deadline': '30 april 2027', 'site': '../..'}


def fill(text, values):
    for key, value in values.items():
        text = text.replace('{{ ' + key + ' }}', value)
    return text


layout = (EMAILS / '_layout.html').read_text(encoding='utf-8')
messages = json.loads((EMAILS / 'messages.json').read_text(encoding='utf-8'))
OUT.mkdir(exist_ok=True)
links = []
for key, langs in messages.items():
    if key.startswith('_'):
        continue
    for lang, parts in langs.items():
        deadline = SAMPLE['deadline'] if lang == 'sv' else '30 April 2027'
        values = {**SAMPLE, 'deadline': deadline}
        texts = {name: html.escape(fill(text, values)) for name, text in parts.items()}
        page = fill(layout, {**values, **texts, 'lang': lang})
        name = f'{key}-{lang}.html'
        (OUT / name).write_text(page, encoding='utf-8')
        # The plain-text part sent alongside, for mail programs without HTML.
        plain = {name: fill(text, values) for name, text in parts.items()}
        text = f"{plain['heading']}\n\n{plain['body']}\n\n{plain['button']}: {values['link']}\n\n{plain['note']}\n\n-- \n{plain['footer']}\n"
        (OUT / name.replace('.html', '.txt')).write_text(text, encoding='utf-8')
        links.append(f'<li><a href="{name}">{html.escape(parts["subject"])}</a> ({lang})</li>')
(OUT / 'index.html').write_text('<!doctype html><meta charset="utf-8"><title>Mejl</title><ul>' + ''.join(links) + '</ul>', encoding='utf-8')
print('wrote', len(links), 'emails to', OUT.relative_to(ROOT))
