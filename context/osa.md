# OSA

Reglerna för OSA, från QR-koden på kortet till listorna för mat och buss. De är beslutade och byggda om inget annat står. Koden finns i `rsvp/`, och `rsvp/services.py` är det enda stället som skriver svar. Gränser och kontroller finns i `rsvp/rules.py`.

## Gästens flöde

- Samma QR-kod på alla kort leder till en permanent adress, `/osa/<gästkoden>/`. Bröllopsinformationen är publik, men för att svara behövs koden, i QR-koden eller för hand.
- En kontaktperson svarar för sitt hushåll med namn och mejladress. Vid ja anges varje person som kommer. Vid nej räcker namn och mejl, och ett meddelande om man vill.
- Sidan visar direkt att svaret är sparat. Den säger att ett mejl har skickats bara om mejltjänsten har tagit emot det.
- Bekräftelsemejlet har en personlig länk till **Mitt OSA**, där svaret kan ses och ändras. Länken fungerar utan gästkoden.
- Efter sista dagen kan svaret fortfarande läsas, men bara ett värdkonto kan ändra det.

## Vem som kommer

- Varje person är *Kommer* eller *Kommer inte*. En sparad person tas aldrig bort. Då syns det vilka som tackat nej, och det skiljer sig från dem som inte har svarat.
- Den som inte kommer behåller sina val, men räknas inte i mat, buss eller specialkost. Ändras det till *Kommer* är valen kvar. Det gäller även när hela sällskapet går från nej till ja: kontaktpersonen kommer då, och de andra läggs tillbaka med *Ändra till kommer*.
- En värd kan ändra allt i ett svar, även efter sista dagen och utöver gränsen för antal gäster. För den som inte kommer kan värden rätta namnet, men valen står kvar.
- I Mitt OSA finns *Kan inte komma längre* för varje person. En ny gäst som ännu inte är sparad kan tas bort helt.
- Kontaktpersonen kan också lämna återbud när en annan vuxen kommer. Den första vuxna som kommer blir då ny kontaktperson. Mejladressen är kvar och kan ändras. Kommer den gamla kontaktpersonen tillbaka blir hen en gäst som andra.
- Ett spädbarn kan inte vara kontaktperson. Är bara spädbarn kvar kommer ingen i sällskapet.
- Vuxna som kommer väljer kött, fisk eller vegetariskt. Spädbarn har varken matval eller plats på bussen, men specialkost kan anges.
- Allergier kryssas i, flera går bra (Gluten/celiaki, Laktos, Nötter, Skaldjur), och andra allergier skrivs i en fritext. Kostmönster som vegan eller LCHF frågar vi inte om: brudparet har bestämt att matvalet Vegetariskt räcker. Värdarna ser båda och, bland dem som kommer, antalet per allergi.
- En gäst kan ha med sig en vuxen och ett spädbarn (`RSVP_MAX_EXTRA_GUESTS=2`). Bara de som kommer räknas. En värd kan lägga till fler, eller ge sällskapet *Extra platser* på svarets sida så att gästen själv lägger till dem. En extra plats gäller en vuxen eller ett spädbarn. De som en värd lägger till får sina platser på köpet, så den som lämnar återbud kan ångra sig. Tar värden tillbaka platser får de som redan kommer vara kvar.

## Sparregler

1. Servern noterar när förfrågan kommer in. Sista dagen (`RSVP_DEADLINE_DATE`) gäller till midnatt i `Europe/Stockholm`, både för nya svar och gästens ändringar. Det som kom in i tid får sparas klart även om det väntar på databaslåset över midnatt. En värd kan alltid ändra.
2. Varje svar har en version, ett UUID som byts vid varje ändring. Formuläret skickar med versionen det ritades från. Stämmer den inte när svaret är låst sparas inget. Gästen ser svaret som det är nu, en förklaring och vad hen själv skickade. Regeln gäller även värdar.
3. En faktisk ändring byter version och skriver exakt en händelse i samma transaktion. Identiska uppgifter, avslag och konflikter ändrar varken svar eller logg.
4. Extra platser hör inte till svaret: de loggas men byter inte version, så ett öppet formulär går att spara. Händelsen säger om en gäst eller vilken värd som gjorde ändringen, vilka fält som ändrades och för vilka gäster (id). Namn, adresser, allergier och andra värden skrivs aldrig i loggen.

## Mejladresser

- En adress har högst ett svar. Stora och små bokstäver räknas som samma adress. Databasen avgör om två svar kommer samtidigt.
- **Adressen har redan svarat.** Ett nytt svar med samma adress ändrar inget. Kvittot är detsamma som vanligt, så att det inte avslöjar vilka som svarat, och webbläsaren får inte tillgång till det gamla svaret. Till adressen går mejlet *Du har redan svarat* med länken till Mitt OSA. Händelsen loggas.
- **Ny adress.** Ändrar gästen sin mejladress skickas ett mejl till den nya. Adressen byts när gästen öppnar länken där och bekräftar med en knapp, eftersom skräppostfilter också öppnar länkar. Den personliga länken byts då också och den nya mejlas dit. Webbläsaren som bekräftade är kvar i svaret, men andra stängs ute, eftersom den gamla adressen kan ha varit felskriven och någon annans. Ändras adressen igen slutar länken till den förra att gälla. En felskriven adress stänger därför inte ute någon. Används adressen redan av ett annat svar säger sidan som mejlet leder till det och släpper inte in den som öppnade länken. Formuläret ser likadant ut som vanligt, så att det inte avslöjar något. En värd byter adress direkt. Den personliga länken byts samtidigt och den nya mejlas till den rättade adressen, eftersom den gamla kan ha gått till fel person.
- **En aktiv länk per adress.** En adress öppnar högst ett svar. Bara ett svar i taget kan vänta på en adress: den som bad om den sist gäller, och det andra svaret behåller den adress det har. En adress som redan har ett svar öppnar bara det.
- Högst tre mejl med länk i timmen går till samma adress (`LINK_MAILS_PER_HOUR`), utöver bekräftelsen av ett nytt svar.

## Personlig länk

- Länken är signerad och gäller tills mejladressen byts eller en värd byter länken. Ett svar har bara en giltig länk åt gången. Den har ingen annan tidsgräns och innehåller ingen mejladress.
- När länken öppnas minns webbläsaren svaret i sin session, i upp till ett år, och adressfältet visar bara `/osa/mitt/`. Sessionen får samtidigt en ny nyckel.
- **Länken igen.** Gästen kan be om sin länk och får då samma länk som förut. Inget annat ändras, eftersom vem som helst som kan en adress får be om den. Sidan ger alltid samma besked, oavsett om adressen har svarat.
- **Byt personlig länk.** En värd kan byta länken från svaret under `/vardar/`. Den byts också när mejladressen ändras. Gästen får den nya i ett mejl, som säger att den gamla slutar fungera. Även alla webbläsare som öppnat den gamla stängs ute, och en ny mejladress som väntar på bekräftelse glöms.
- **Inte du? Börja om** gör att just den webbläsaren glömmer svaret. Svaret och andra webbläsare påverkas inte.

## Mejl

Bekräftelse, *Du har redan svarat*, *Din länk till Mitt OSA*, *Din nya länk till Mitt OSA* och *Din nya mejladress* har en gemensam layout och en textversion (`templates/emails/`, texterna i `rsvp/mails.py`). De skickas när svaret är sparat. Ett mejl som inte går iväg loggas utan adress och påverkar aldrig svaret. Vanliga ändringar ger inget mejl.

## Listor

`rsvp/selectors.py` ger alla som kommer, busslistan, specialkosten och antalen. Listor ska byggas därifrån, eftersom även den som inte kommer har sina val kvar i databasen.

## Verifiering

Tre Alloy-modeller, körda med Alloy 6.2.0:

- [wedding-rsvp.als](../spec/wedding-rsvp.als): ändringar av sparade svar, med status per person, kontaktperson, spädbarn, allergier, gästgränser, sista dagen, versioner och logg. 15 scenarier är möjliga och 15 regler saknar motexempel. Den avsiktligt felaktiga busslistan ger ett.
- [wedding-links.als](../spec/wedding-links.als): mejladresser, personliga länkar och webbläsare. Modellens sex regler är byggda, och tillsammans ger de en aktiv länk per adress. 12 scenarier är möjliga, bland dem vad som går fel utan reglerna, och 9 regler saknar motexempel.
- [wedding-invitations.als](../spec/wedding-invitations.als): hur svar räknas mot inbjudningar. Förslagen i den är **prövade men ska inte byggas**: alla kort har samma QR-kod, så inget säkert knyter ihop två svar. Svarar två i samma sällskap var för sig blir det två svar, och värdarna får reda ut det.

Modellerna prövar reglerna inom små omfång, inte koden. Testerna i `rsvp/tests/` och `hosts/tests/` prövar koden. Samtidiga svar och ändringar prövas mot PostgreSQL, eftersom SQLite saknar radlås.

## Beslut som återstår

- Datum för sista OSA-dag, och hur gäster når paret efter det.
- Hur länge uppgifterna ska sparas efter bröllopet.
