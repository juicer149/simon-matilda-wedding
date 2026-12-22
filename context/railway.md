# Drift på Railway

Tjänsten beskrivs i `.railway/railway.py`. Railway läser inte filen vid deploy: ändra den, förhandsgranska med `make railway-plan` och skriv den med `make railway-apply`. Värden och hemligheter ligger bara i Railway.

## Första gången

1. Skapa ett projekt med en PostgreSQL-tjänst och en tjänst som kopplas till repot. Kör sedan `railway link` och `make railway-apply`.
2. Sätt variablerna nedan på webbtjänsten. Saknas någon stoppar starten med dess namn i loggen. Det är avsiktligt: sidan ska aldrig tyst köra på SQLite eller utan skydd.
3. Skapa kontona, ett för paret och ett för ägaren: `railway ssh -- python manage.py createsuperuser`.

| Variabel | Värde |
| --- | --- |
| `DJANGO_SECRET_KEY` | Lång och slumpad: `python -c "import secrets; print(secrets.token_urlsafe(50))"` |
| `DJANGO_ALLOWED_HOSTS` | Domänen, till en början Railways egen |
| `SITE_URL` | `https://` och domänen. Används i mejl och QR-koder |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Referenser till PostgreSQL-tjänsten |
| `GUEST_CODE` | Sex siffror. Får inte vara lätt att gissa eller ligga i repot |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Från en Turnstile-widget i Cloudflare |
| `BREVO_API_KEY`, `DEFAULT_FROM_EMAIL` | Mejl går via Brevos API, eftersom Railway blockerar SMTP. Avsändardomänen verifieras i Brevo |
| `RSVP_DEADLINE_DATE` | Valfri tills datumet är bestämt |
| `TOASTMASTER_CONTACTS` | Valfri, till exempel `Anton=sms:+46…,Ronja=mailto:…` |

`DJANGO_DEBUG` ska aldrig sättas på Railway.

Varje start rensar gamla sidvisningar, räknade försök och misslyckade inloggningar (`prune_logs`). Dröjer det länge mellan deployerna kan samma kommando köras för hand med `railway ssh`.

Railways egna loggar visar troligen adresser som gästerna öppnar, även QR-adressen med koden och de personliga länkarna. Släpp därför bara in dem som behöver det i projektet, och slå inte på gunicorns access-logg. I Brevo ska klickspårning vara avstängd, annars skrivs de personliga länkarna om.

## Lärdomar från tidigare projekt

- **Gästens IP-adress** läses från `X-Real-IP`, som Railways kant skriver över. `X-Forwarded-For` används aldrig.
- **Cloudflare bara för DNS** (grått moln). Med proxyn påslagen blir adressen Cloudflares i stället för gästens.
- **Turnstile** har en lista över tillåtna domäner. Lägg till både Railways adress och den egna domänen, annars visas inte rutan.
- **Filer på serverns disk** försvinner vid deploy. Bilderna behöver en bucket.
- **Räknare och sessioner** ligger i databasen, eftersom minnescachen töms vid deploy.
- **En process med fyra trådar**, så att en långsam uppladdning inte stoppar alla andra.

## Kontroll efter första deploy och efter ändrat nätverk

1. Fel gästkod från ett känt nät tre gånger: Turnstile visas. Från ett annat nät visas den inte.
2. Samma försök med `curl -H "X-Real-IP: 1.2.3.4"` ska räknas på den riktiga adressen, inte den påhittade.
3. Rätt kod släpper in även när Turnstile har visats.
4. Skicka ett OSA till en egen adress: mejlet kommer fram och länken öppnar Mitt OSA.
5. Inloggningen på `/vardar/` fungerar och låser efter fem fel.

## Före tryck av korten

- Domänen är köpt och pekar på Railway.
- `GUEST_CODE` är bestämd. QR-koden innehåller `SITE_URL/osa/<koden>/`. Skriv också adress och kod i klartext på kortet.
- Skanna ett provtryck med både iPhone och Android över mobilnätet.

Efter att korten skickats ändras inte `GUEST_CODE`, och migreringar som nått `main` redigeras aldrig. Fram till dess går det bra att börja om med en tom databas. Slå på Railways säkerhetskopior av databasen innan korten skickas.
