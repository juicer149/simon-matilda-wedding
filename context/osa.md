# OSA

Det här dokumentet beskriver reglerna för första versionen, från QR-koden på inbjudan till parets gäst-, buss- och specialkostlistor.

## Gästens flöde

- Samma QR-kod på alla kort leder till en permanent adress, `/osa/`. Den allmänna bröllopsinformationen är publik.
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

## Verifiering inför implementation

[Alloy-modellen](../spec/wedding-rsvp.als) beskriver deadline som öppen eller stängd, UUID som en identitet och ändringar som steg mellan tillstånd. Den täcker sena formulär, adminändringar, två flikar, omspelning av samma formulär, loggregeln och planeringslistorna. Den senaste körningen gav sex möjliga scenarier och inga motexempel för de sex avsedda reglerna inom angiven omfattning. Den avsiktligt felaktiga busslistan gav ett motexempel.

Verifiera midnattsgränsen, radlåset i PostgreSQL, rollback av svar och händelse, samt leverans och förnyelse av mejllänken genom Django-flödet.

## Beslut som återstår

- Faktiskt OSA-datum, kontaktperson och mejladress för sena ändringar.
- Om sparade buss- och specialkostval ska återställas när ett sällskap går från nej till ja igen.
- Om paret senare vill följa vilka namngivna personer som avböjt eller ännu inte svarat. V0.1 utgår från registrerade deltagare och manuell avstämning.
