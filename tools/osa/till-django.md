# Till Django-leaden

Det designen behöver från Python, värdarnas sidor och driften. Stilregler och
hela planen för att bygga in pennan står i [regler.md](regler.md).

## Före merge av `design/flowers`

1. **Bussvalet.** Det skickas nu som två radioknappar, `guests-N-bus`: tomt värde
   för egen transport, `on` för partybussen. `_typed_rows` i `rsvp/forms.py`
   räknar fältet som valt så fort det finns med. Ändra
   `'bus': f'guests-{i}-bus' in data` till
   `'bus': data.get(f'guests-{i}-bus') == 'on'`.
   Utan det blir bussen vald när servern ritar om formuläret, till exempel när
   man lägger till en gäst utan JavaScript. Lägg gärna ett test för det.

## När pennan byggs in

- Exempeltexterna ("För- och efternamn", "namn@example.se") och `enterkeyhint`
  sätts i dag av skript. De hör till fälten i `rsvp/forms.py`.
- `tips/flat.js` och `tips/pointed.js` importerar `'../…'`, men
  `config/storage.py` hashar bara `'./…'`. Utöka mönstret, eller så flyttar
  designen filerna.
- En ny bussbild över hela sajten kräver ändring i taggen `painting`.

## Tacksidan och serverfel

- Kvitto med gästens val på `/osa/tack/` (skissat, inte valt): vyn `receipt`
  behöver skicka med raderna (`_lines`), och bara när webbläsaren har svaret
  (`access.answer`), aldrig för en adress som redan hade svarat. Allergier i
  egna ord ska stå som text.
- Går sändningen inte igenom (serverfel, inget nät) ska gästen stå kvar på OSA
  med det ifyllda och ett felmeddelande. I dag visas en felsida. Fel i fälten
  stannar redan kvar på formuläret.
- Mitt OSA är redan samma mall som OSA (`my_rsvp.html` ärver `form.html`).

## Ord och delade mallar

- "Specialkost" och "kostpreferenser" finns kvar i `rsvp/forms.py`, `hosts/`,
  exporten och `website/content.py`. Bara allergier gäller.
- Får `dialog.html` ta ett `id` i stället för fyra block, så ändras även
  `hosts/reply_dialog.html`.
- "Svaret har ändrats" står både i `rsvp/form.html` och `hosts/edit.html`.

## Att ta bort

| Vad | När |
| --- | --- |
| `static/js/sequins.js`, `--party`, `--party-ink` | Borttaget |
| `static/img/bus-trial.webp` och mappen `static/img/` | När allergibilderna har flyttat och bussbilden är vald |
| `#prova` i `rsvp.js`, `form.inked` och `MutationObserver` | När pennan är inbyggd |
| Bussbilderna i `tools/osa/bussar/` som inte väljs | När Programmet har fått sin buss |
| Matvalens färgfläckar och den bleka vilan i `meals.css` | När pennan är inbyggd |

## Sett på vägen

- Mejltesterna i `rsvp/tests/test_links_and_mails.py` väntar sig
  `http://127.0.0.1:8000`. De faller sju gånger när datorns `SITE_URL` är en
  annan. Testerna bör sätta adressen själva.
- `python manage.py test` ger falska fel i samtidighetstesterna. Kör `pytest`.

## Knappen på Mitt OSA

Knappen heter nu "Spara" (förut "Spara ändringar"). `website/tests/test_pages.py`
och `rsvp/tests/test_pages.py` nämner fortfarande den gamla texten; den första
faller därför, den andra går igenom utan att pröva något.
