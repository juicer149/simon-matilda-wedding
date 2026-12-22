# OSA

Det här dokumentet beskriver reglerna för första versionen, från QR-koden på inbjudan till parets gäst-, buss- och specialkostlistor.

## Gästens flöde

- Samma QR-kod på alla kort leder till en permanent adress, `/osa/<gästkoden>/`. Den allmänna bröllopsinformationen är publik.
- En kontaktperson lämnar ett svar för sitt sällskap och anger namn och mejladress. Vid ja ingår en gästrad per person som kommer, inklusive kontaktpersonen om hen deltar. Gäster lägger till personer som omfattas av inbjudan. Paret stämmer av svaren mot sina kort och sin gästlista.
- Efter sparning visar sidan direkt att svaret är mottaget. Ett bekräftelsemejl länkar till **Mitt OSA**, där kontaktpersonen kan se och ändra sällskapets uppgifter. Länken är tidsbegränsad och ger tillgång till just det svaret.
- **Skicka en ny länk till mitt OSA** använder mejladressen från svaret. Det publika formuläret visar samma bekräftelse oavsett om adressen finns. Gästen kan läsa sitt svar även efter deadline och får då en kontaktväg för ändringar.

## Data och planeringslistor

| Del | Ansvar |
| --- | --- |
| `RsvpSubmission` | Kontaktperson, kontaktmejl, sällskapets ja/nej, valfritt meddelande och aktuell versions-UUID. Mejladressen är kontaktuppgift. Varje svar har ett eget ID. |
| `RsvpGuest` | Namn, bussval och specialkost per deltagare, kopplat till sällskapets svar. |
| `RsvpEvent` | Händelse kopplad till svaret med tid, aktör och en kort beskrivning av vad som ändrades. Historiken visas för admin. Vid specialkost räcker det att ange att uppgiften ändrades och för vem. |

Busslistan är de deltagande gäster som valt buss. Specialkostlistan är de deltagande gäster som angett specialkost. Vid ett nej räknas ingen i sällskapet med i planeringen. Admin ska kunna söka på namn och mejl och se antal deltagare, bussresenärer och specialkost per person.

## Sparregler

1. Servern registrerar när förfrågan kommer in. Ett enda slutdatum gäller både nya svar och gäständringar till och med hela datumet i `Europe/Stockholm`. Konfigurationsnamn för v0.1 är `RSVP_DEADLINE_DATE`. Efter gränsen kan endast behörig admin ändra. Ett giltigt försök som kom in före gränsen får slutföras även om det väntar på databaslåset över midnatt.
2. Jämför formulärets UUID med OSA-svarets aktuella UUID när svaret är låst. Regeln gäller även admin. Vid konflikt förblir svaret oförändrat och gästen eller admin hämtar aktuell version.
3. En faktisk ändring byter UUID och lägger till exakt en händelse i samma transaktion. Vid avslag, konflikt eller ett aktuellt svar med identiska uppgifter förblir både data och historik oförändrade.
4. Historiken anger om ändringen gjordes via en gästs OSA-länk eller av en identifierad admin. Appen som äger ändringen skriver händelsen. Tekniska fel hör hemma i applikationsloggen.

Föreslaget skydd på publika formulär är Turnstile för nya OSA-svar och för att begära en ny mejllänk. Om vi använder det verifieras token på servern före transaktionen.

## Ny designriktning före Django

Den sammanhållna [guiden](guide/README.md) visar OSA med en närvarofråga först, kontaktpersonens namn och mejl, individuella matval, valfri buss och specialkost. Vid nej visas kontaktuppgifter och valfritt meddelande. Standardgränsen är två extra gäster. Designstudien visar en medföljande gäst och ett spädbarn, med måltidsval för vanliga deltagare.

[Överlämning inför Django](django-handoff.md) beskriver de modellbeslut som återstår: behörighet via QR och personlig länk, antal inbjudningar och kapacitet, kontaktpersonens individuella närvaro, deltagartyp och spädbarns måltid och bussplats. Dessa förslag måste beslutas och föras in i Alloy och serverreglerna innan modellerna byggs. Tidigare transaktions- och loggregler gäller fortsatt.

## Förslag från prototypen

Prototypen visar dessa tillägg. De behöver beslut och kompletteras i Alloy-modellen innan de byggs i Django.

- **Mejladress som redan har svarat.** Ett nytt svar med en adress som redan har ett svar ändrar inget. Sidan visar samma bekräftelse som vanligt, så att formuläret inte avslöjar vilka som har svarat. Till adressen går mejlet *Du har redan svarat*, som länkar till Mitt OSA för ändringar. Händelsen loggas utan att det befintliga svaret rörs.
- **Ny länk till Mitt OSA.** Sidan nås från en länk under OSA på kortet. Gästen skriver sin adress och får alltid samma besked, och mejlet *Ny länk till Mitt OSA* går bara ut om adressen har svarat. En ny länk ogiltigförklarar den gamla.
- **Webbläsaren minns svaret.** När Mitt OSA öppnas via mejllänken, eller direkt efter ett svar, sparar servern en signerad, långlivad cookie (`HttpOnly`, `Secure`, `SameSite=Lax`) som pekar på svaret. OSA-knappen leder då direkt till Mitt OSA. Med *Inte du? Börja om* raderas cookien. Livslängden behöver beslutas, till exempel fram till deadline, liksom om det är godtagbart på delade enheter. Prototypen simulerar detta med webbläsarens lagring och fiktiva uppgifter.
- **Vet inte ännu för extra gäster.** En tillagd gäst kan markeras som *Vet inte ännu* i stället för *Kommer*. Det behövs ett beslut om hur sådana gäster räknas i deltagar-, buss- och specialkostlistorna, och om de ska påminnas före deadline.
- **Gränser från miljön.** Max antal extra gäster och fältlängder läses från miljövariabler (`RSVP_MAX_EXTRA_GUESTS`, `RSVP_NAME_MAX_LENGTH`, `RSVP_EMAIL_MAX_LENGTH`, `RSVP_DIET_MAX_LENGTH`, `RSVP_MESSAGE_MAX_LENGTH`) av paketet `rsvp_rules`. Webbläsaren får samma värden, men servern, formulären och databasen kontrollerar dem själva.
- **Mejl i sidans stil.** Bekräftelse, *Du har redan svarat* och *Ny länk* byggs som HTML-mejl med en gemensam layout och en textversion (`prototype/emails/`).

## Verifiering inför implementation

[Alloy-modellen](../spec/wedding-rsvp.als) beskriver deadline som öppen eller stängd, UUID som en identitet och ändringar som steg mellan tillstånd. Den täcker sena formulär, adminändringar, två flikar, omspelning av samma formulär, loggregeln och planeringslistorna. Den senaste körningen gav sex möjliga scenarier och inga motexempel för de sex avsedda reglerna inom angiven omfattning. Den avsiktligt felaktiga busslistan gav ett motexempel.

Verifiera midnattsgränsen, radlåset i PostgreSQL, rollback av svar och händelse, samt leverans och förnyelse av mejllänken genom Django-flödet.

## Beslut som återstår

- Faktiskt OSA-datum, kontaktperson och mejladress för sena ändringar.
- Om sparade buss- och specialkostval ska återställas när ett sällskap går från nej till ja igen.
- Om paret senare vill följa vilka namngivna personer som avböjt eller ännu inte svarat. V0.1 utgår från registrerade deltagare och manuell avstämning.
