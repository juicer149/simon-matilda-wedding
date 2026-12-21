# Bröllopsguiden före bröllopet

Öppna [index.html](index.html) lokalt i webbläsaren för den senaste klickbara skissen. Den startar på OSA och innehåller även Hem, Program och Bra att veta. Skissen är fristående och skickar inga svar. Bilderna visar den svenska mobilskissen vid 375 CSS-pixlar. Den klickbara OSA-prototypen i `prototype/` är en tidigare version med egen navigation.

| Hem | Program | Bra att veta | OSA |
| --- | --- | --- | --- |
| ![Nedräkning och porträtt](home.webp) | ![Blomkvist med öppen vigselinformation](day.webp) | ![Frågor grupperade efter ämne](info.webp) | ![OSA med matval](osa.webp) |

## Två ingångar

Den vanliga adressen leder till Hem. QR-koden på kortet leder till akvarellporten där OSA öppnar dörrarna till formuläret. Monogrammet på undersidorna leder till Hem. Menyn rymmer Program, Bra att veta och OSA.

## Hem

Placera antalet dagar till vänster om paret och skriv ”dagar kvar” under siffran. Räkna kalenderdagar i Europe/Stockholm till den 7 augusti 2027. Datum och ort står under kompositionen. Låt pappret synas runt paret och under nedräkningen. Det dansande paret är en tillfällig illustration. Nedräkningen på bilden visar ett exempel.

## Program

Den valda varianten heter Blomkvist. En oregelbunden stjälk binder ihop händelserna. Knoppar sitter på korta sidoskott och slår ut till små målade blommor. En mindre illustration med fast storlek ligger till höger. Under händelsen står en centrerad rubrik, ett gyllene penseldrag och kursiv text.

Högst en händelse är öppen. Tryck igen för att stänga. Blomman, textens upplösning och höjden följer samma rörelse baklänges vid stängning. Vid snabba byten fortsätter rörelsen från aktuellt läge. Reservera det längsta svarets höjd för den aktuella bredden och språket. Stjälken fortsätter ned mot de nedre rankorna och slutar på samma plats när innehållet växlar. Visa slutläget direkt vid minskad rörelse.

## Bra att veta

Börja direkt under menyn med Resan dit och hem, följt av Festen och Ditt svar. Centrera ämnesrubrikerna mellan tunna guldlinjer och lämna extra luft mellan grupperna. Samma öppningslogik som i programmet gäller över alla ämnen. Använd samma uppgifter om bussresan i programmet, i frågelistan och i OSA-formulärets hjälpdialog. Den senare öppnas med en separat informationsknapp som lämnar kryssrutan orörd.

Bekräfta ankomsttid till kyrkan, kvällstider, boende, meny, kontaktvägar och sista svarsdag inför publicering. Illustrationen av bussen är preliminär.

## Första besöket på varje sida

Ange `WEDDING_DATE=2027-08-07` och `WEDDING_TIME_ZONE=Europe/Stockholm` i rotens `.env`. Kör `python -m rsvp_rules.export` för att uppdatera `prototype/config.js`. Hem och Program använder `renderWeddingDates` i `program-start.js`. Fristående skisser innehåller en kopia av inställningarna vid export. Datumgrafiken på den tidigare OSA-sidan är separat. Använd ett IANA-namn som `Europe/Stockholm` så att sommartid hanteras automatiskt. Nedräkningen och programmet använder samma klocka.

Bra att veta öppnar den första frågan. Program öppnar vigseln före bröllopet. Den 7 augusti 2027 väljer `program-start.js` den senast påbörjade programpunkten i svensk tid, med vigseln som förval före kl. 12.30. Efter midnatt fortsätter Fest fram till kl. 02.00. Därefter visas Tack för ikväll under resten av den 8 augusti.

Registreringen av en rad returnerar en funktion för att visa den med blomning och akvarell utan att flytta raderna under. Anropa den när sidan blir synlig första gången. Läs klockan då, även om besökaren har haft Hem öppet länge. Vid navigering tillbaka behålls sidans tillstånd, även om allt stängts. En omladdning startar ett nytt besök.

## Svarens höjd och penseldrag

Anropa `reservePanelSpace` från `reserve-space.js` för både frågelistan och programmet när alla rader skapats. Den mäter det högsta svaret på aktuell bredd och räknar om efter typsnittsbyte. Frågelistan har dessutom 30 pixlar extra luft nedtill. Markeringen av en öppen fråga får inte ändra radbrytningen.

Skissen har ett eget akvarellmotiv per rad. Två till fem drag med olika riktning, längd och pigmentansamlingar följer textens övergång. Behåll samma motiv när raden öppnas igen.

## Komponentgranskning

I skissen styrde samma funktion både stjälkens geometri och frågornas beteende. Kopplingen till närmaste förälder gjorde att en ny behållare per ämne kunde tillåta flera öppna svar. De två komponenterna i `disclosure.js` och `disclosure.css` används nu i den fristående skissen. De är ännu inte inkopplade i OSA-prototypen.

- **createDisclosureGroup** håller reda på öppen rad, knapparnas koppling till svaren och den gemensamma rörelsen. Skapa en grupp för hela frågelistan och en för programmet. Den valfria funktionen `paint(content, progress, done)` ger texten akvarellövergången.
- **createBloom** ritar knoppen. På dator förstoras den något när pekaren ligger över en stängd rad. Knoppen sitter på stjälken i Program och till höger i Bra att veta. Hela raden är en knapp.
- **Program** ansvarar för stjälk, illustrationer, klockslag och reserverad höjd. **Bra att veta** ansvarar för ämnesrubriker och den öppna frågans mörkare text. OSA-hjälpen är en dialog med egen fokushantering.

Exempel för en rad där panelen ligger direkt i raden och innehållet behåller sin naturliga höjd även när panelen är stängd.

```js
import { createBloom, createDisclosureGroup } from './disclosure.js';

const register = createDisclosureGroup();
for (const item of document.querySelectorAll('.question')) {
  const button = item.querySelector('button');
  const panel = item.querySelector('.fold');
  const flower = createBloom();
  button.append(flower);
  register({ item, button, panel, content: panel.firstElementChild, flower, id: panel.id });
}
```

Ladda även `disclosure.css` och ge varje panel ett unikt id. Prova snabba byten mellan ämnen, Enter, mellanslag och minskad rörelse. Låt gärna någon som inte har sett sidan hitta varifrån partybussen går utan att först visa hur frågorna öppnas.

## Fortsätt med OSA

Den aktiva menylänken fungerar som sidrubrik. Ja markeras med en blå fläck och nej med en varmgrå. Båda använder slumpade akvarellformer utan bock eller understrykning. Partybussens knopp slår ut till en salviagrön blomma. Exempelnamn och mejladresser är platshållare.

Den fristående skissen innehåller egna kopior av komponenterna, konfigurationen och bilderna. Uppdatera även skissen när gemensamma komponenter ändras. Nästa steg är att fortsätta finslipa OSA och fylla på menydialogen när rätterna är klara.

Skissen använder standardgränsen två extra gäster utöver kontaktpersonen, från `RSVP_MAX_EXTRA_GUESTS` i `.env.example`.

## Matval i OSA

Varje gäst i ett sällskap som tackat ja väljer en rätt. Inget matval är förvalt. Grupperna har olika namn, så ett byte för en gäst påverkar bara den gästen. Allergier och specialkost anges separat. När hela sällskapet tackar nej sparas inget matval.

`prototype/meals.js` skapar radioknapparna och den gemensamma menydialogen. Dialogen visar gästens val eller börjar med kött. Den ändrar aldrig svaret. Ersätt texten för `pendingMenu` med menyinnehåll när det är klart.

De tre valda akvarellerna finns som transparenta PNG-filer i `prototype/assets/generated/meals/`. I vila visas varje motiv i sin egen dämpade färg. Vid val får motivet sin fulla färg och texten målas fram på en lavering i rött, blått respektive grönt. Samma färgpar används i menydialogen. Textfärgerna har minst 4,5:1 i beräknad kontrast mot respektive heltäckande pigmentfärg. Skissen innehåller samma tre bilder inbäddade så att den kan öppnas utan server.

När Django-formuläret byggs ska det för varje person anropa `validate_meal(request.POST.getlist(field_name), attending=attending)` från `rsvp_rules/meals.py` innan data sparas. Läs hela listan så att dubbla värden inte försvinner. Spara ett enda värde per gäst. Alloy-modellen använder sällskapets närvarostatus och har ännu ingen egen status för en osäker gäst.
