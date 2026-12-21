# Mobilprototyp för Simon & Matildas bröllop

[Bröllopsguiden före bröllopet](guide/README.md) visar aktuell design för Hem, Program, Bra att veta och OSA. [Överlämning inför Django](django-handoff.md) beskriver komponenter, navigation, dialoger, gästsektioner, akvarellblad och kvarvarande beslut. Beskrivningen nedan dokumenterar den tidigare entré- och OSA-prototypen.

## Första versionen

QR-koden på inbjudningskortet öppnar OSA direkt. Den första mobilvyn ska skapa igenkänning med porten från inbjudan, bekräfta att gästen har kommit till rätt plats och göra det enkelt att svara.

| Vy | Innehåll |
| --- | --- |
| Ankomst | Simon & Matilda, 7 augusti 2027, Halmstad, akvarellporten och en synlig OSA-knapp. |
| OSA | Sista svarsdag, namn, mejl och ja/nej. Vid ja visas deltagare, partybuss och specialkost. En knapp lägger till nästa person från inbjudan. |
| Bekräftelse | Bekräfta att svaret togs emot och visa vad som registrerades. Förklara att länken till Mitt OSA kommer via mejl. |
| Mitt OSA | Aktuellt svar, ändring av deltagare och val per person. Efter datumgränsen visas svaret och en kontaktväg. |

Prova först ankomst, ja/nej och bekräftelse med fiktiva svar. Testa därefter hur flera gästrader, valideringsfel och stängd ändringstid fungerar på en liten mobilskärm. OSA ligger i sidan under porten.

## Akvarellporten

När gästen trycker på OSA lyfter akvarellen från pappret i kontrastordning: de svagaste laveringarna först, sedan fasaden och sist dörren och lyktorna. Namnen är målade in i bilden och lyfter sist, tillsammans med dörren. På det tomma arket målas formuläret fram, först rankorna och sedan rubriken och fälten ett i taget. Det tidigare provet med dörrblad som svänger upp kring gångjärnen finns kvar för jämförelse under `?intro=dorr`.

OSA-knappen är synlig direkt. Vid minskad rörelse visas formuläret utan övergång.

Utgå från Warm Ivory `#F3EEE4`, Soft White `#FAF8F2` och Deep Slate Blue `#536B7A` för formuläret. Prova guidens övriga färger som accenter i illustration och detaljer. Typografiskt första prov är Cinzel för namn, Great Vibes för ampersanden och Cormorant Garamond för välkomsttext.

## Efter prototypen

- Bygg OSA med Django-templates, CSS, lite JavaScript och PostgreSQL enligt [OSA-reglerna](osa.md).
- Lägg till den publika bröllopsguiden med schema, praktiska frågor, platser och nedräkning när innehållet är bekräftat.
- Återanvänd mobiluppladdning, miniatyrer och galleri från [Event Guestbook](https://github.com/juicer149/event-guestbook). Bildfilerna ligger i objektlagringen och databasen håller reda på inlägg och filer.

Inför tryck behöver vi bekräfta domänen och den permanenta OSA-adressen. Inför designprovet behöver vi originalillustrationen, eller bästa tillgängliga underlag, från inbjudningskortet.
