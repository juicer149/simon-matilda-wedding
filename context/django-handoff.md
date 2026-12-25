# Överlämning inför Django

Bröllopet är den 7 augusti 2027 i Halmstad. Sidan ska vara redo när inbjudningskorten skickas i mars 2027. Det här dokumentet sammanfattar den senaste designriktningen, föreslagen mallstruktur och de OSA-regler som behöver beslutas före datamodellen. Läs även [designkontexten](design.md), [OSA-reglerna](osa.md), [guiden](guide/README.md) och [Alloy-modellen](../spec/wedding-rsvp.als).

## Lägesbild och överlämning

| Del | Status |
| --- | --- |
| Akvarellentré och tidigare OSA-flöde | Finns i `prototype/`. Dörrillustrationen ska ersättas senare. |
| Bröllopsguide | `context/guide/index.html` är den sammanhållna, aktuella designreferensen. PR #7 och #8 ingår i dess historik. |
| Matval | PR #7 (`design/osa-watercolor-controls`) innehåller vald ko, fisk och morot som frilagda PNG, dämpat viloläge, individuella färgmarkeringar och gemensam målarkomponent. |
| Antal gäster | PR #8 (`design/rsvp-extra-guest-limit`) ändrar standardvärdet till två extra gäster och bevarar miljövariabel för gränsen. |
| Sammanhållen design | Den sammanhållna guiden samlar Hem, Program, Bra att veta och OSA, inklusive gästsektioner, gemensamma dialoger, stabil navigation och en bistjälk för middagen. Öppna lokalt. Lägg till `?preview=1` för att prova olika behörighetslägen och tider. |
| Django, första steget | Etablerat: mallar, gemensamma komponenter, statiskt innehåll. Sidan är bara på svenska. Se projektets README. |
| Modeller och PostgreSQL | Etablerat: `rsvp`, `protection`, `hosts` och `audit`. |
| Bildflödet | Planerat i `photos/__init__.py`, inte byggt. |

PR #8 bygger vidare på PR #7. Båda dessa grenar ingår i den sammanhållna överlämningen. Undvik att lägga provbilder, referensbilder eller jämförelsevarianter i repot. Behåll valda, transparenta bildassets och använd Git-historiken för äldre genomarbetade alternativ.

## Etablera Django i två steg

**Första steg – frontend och mallar.** Skapa Django-projektet, namngivna URL:er och templates för hela guiden. Rendera med fiktiva uppgifter eller en liten statisk innehållskälla, befintlig konfiguration och samma design som den godkända prototypen. Körbara lokala vyer, navigation, språk, tillgänglighet, animationer och responsivitet kan utvecklas innan databasmodellerna bestäms. Ett provsvar ska tydligt vara ett provsvar.

**Andra steg – OSA, modeller och PostgreSQL.** Besluta deltagar- och behörighetsreglerna nedan. Ändra Alloy-modellen och de gemensamma Python-reglerna först eller i samma förändring som Django-formulären. Inför sedan databasmodeller, migreringar, versionerade ändringar, admin, mejl och serverbaserad validering. Testa transaktioner, behörighet och verkliga formulärflöden innan publicering.

## Läget efter första steget

Utseendet finns nu i `templates/` och `static/` och är jämfört med den fristående guiden. Ändra det där framöver. Nya illustrationer läggs som tidigare i `prototype/assets/`. Guidens egna bilder (programmet, paret, laveringarna, rankan och monogrammet) finns i `static/images/`.

Besluten som har tagits därefter:

- **En gemensam gästkod** på sex siffror finns i QR-koden på alla kort och öppnar OSA, toastmasters kontaktuppgifter och senare bilderna. Inga gästkonton. Webbläsaren minns koden.
- **Turnstile** krävs först efter tre felaktiga koder från samma adress. Ingen adress låses, eftersom gäster kan dela nät.
- **Den som får förhinder** markeras "kommer inte" och raderas aldrig. Faller kontaktpersonen bort tar nästa vuxna över, med samma mejladress.
- **Spädbarn** har varken matval eller bussplats. Andra barn är inte bjudna. Paret kan lägga till undantag.
- **Parets egna sidor** ersätter Django admin, med två konton med samma rättigheter.
- **Gästlistan** har en rad per inbjudan (`Invitation`). Exakta namn prickas av automatiskt, liknande namn godkänns av paret.
- **Nedräkningen** går till vigseln 12.30. Därefter ska Hem bli ett gemensamt bildflöde.
- **Ingen språkväxlare.** Alla gäster kan svenska.
- `/osa/` leder till `/kod/` tills webbläsaren har fått gästkoden, i fältet eller genom QR-kodens adress `/osa/<koden>/`. Reglerna står i `protection/__init__.py` och vem som ser vad i `website/access.py`.
- `RSVP_DEADLINE_DATE` är tom, vilket betyder öppet. Servern nekar svar och ändringar efter datumet.

Kvar att bestämma: sista OSA-datum, domän, gästkod, hur Anton och Ronja vill bli nådda, hur länge bilder kan laddas upp samt svar om boende, presenter, parkering, taxi, fotografering under vigseln och kontaktperson.

Avsnitten längre ned beskriver läget före besluten och finns kvar för designens skull. Där de skiljer sig gäller listan ovan och apparnas docstrings.

Förslagen vid stavfel i mejladressen (`prototype/validate.js`) och den målade scrollisten är inte överförda. Dörranimationen väntar på den nya porten.

## Föreslagen mallstruktur

```text
templates/
  base.html
  partials/
    header.html
    navigation.html
    dialog.html
    field.html
    meal_picker.html
    guest_panel.html
    disclosure.html
  wedding/
    invite.html
    home.html
    program.html
    info.html
  rsvp/
    form.html
    receipt.html
    my_rsvp.html
    recover.html
    closed.html
```

Namnen är förslag och kan anpassas till projektets Django-layout. `base.html` laddar typsnitt, gemensam CSS, scripts och header, med ett block för huvudinnehållet. `partials/header.html` innehåller monogram och inkluderar `partials/navigation.html`. Entrén kan använda ett eget header-block när kortet ska visas utan navigation. `base.html` äger sidans pappersyta och layout, medan varje sidmall äger sitt innehåll.

```django
{% block header %}
  {% include "partials/header.html" %}
{% endblock %}
<main id="content">
  {% block content %}{% endblock %}
</main>
```

Använd riktiga länkar med namngivna Django-URL:er, exempelvis Hem, Program, Bra att veta, OSA, Mitt OSA och ny länk. Navigationen får aktiv sida och tillgång till OSA från serverns kontext. `aria-current="page"` beskriver aktiv länk. Den gyllene markeringen flyttar sig i samma rad och headern ligger kvar när innehållet löses upp. Ingen länk ska byta plats eller målas om i sin helhet varje gång en sida ändras. Navigering och formulär ska fungera även utan JavaScript. JS kan därefter förbättra övergången och bevara fokus, historik och oskickat formulärinnehåll.

## Gemensamma designkomponenter

Utgå från befintlig uppdelning i `prototype/css/` och `prototype/` och återanvänd de funktioner som redan fungerar. Den fristående guiden har inbäddade kopior av komponenter och assets för att kunna öppnas lokalt. När Django införs flyttas dessa till gemensamma templates och statiska filer, så de inte behöver underhållas på två ställen.

| Komponent | Ansvar |
| --- | --- |
| Palett, tokens och typografi | Gemensamma pigmentroller, pappersfärg, färgpar, fokus, formstorlekar, rubriknivåer, avstånd, easing och tider. Utgå från `palette.css` och `tokens.css`. Samla OSA:s h2-, h3-, fält- och sektionsavstånd i samma tokens. |
| Header och navigation | Gemensam mall, stabil länkplacering, monogram till Hem, aktivt gyllene penseldrag och serverbaserad tillgänglighet till OSA. |
| Målade textfält | Etikett och inmatning på ett penseldrag, starkare pigment i vila, blå lavering och mörkare blå underkant vid fokus. Kontrast, valideringsfel och hjälptexter måste fungera på riktiga telefoner. |
| Matval | En native radiogrupp per deltagare, återanvändbar i OSA. `prototype/meals.js`, `prototype/css/meals.css`, `prototype/paint-dab.js` och de tre transparenta PNG-filerna under `prototype/assets/generated/meals/` är utgångspunkten. Viloläget har dämpad egen färg. Det aktiva valet visar ett målat penseldrag och mörk text i rött, blått eller grönt, med beräknad kontrast minst 4,5:1 mot heltäckande pigment. Menyn kan läsas utan att ändra gästens val. |
| Gästsektion | Ett öppet gästkort åt gången. Ihopfällt visas namn, vald matillustration, bussillustration om buss valts samt status om ett obligatoriskt svar saknas. Öppning och stängning använder gemensam höjdövergång följd av akvarellupplösning. Kontrollera att fokus och dold validering fungerar. |
| Informationsdialog | En gemensam dialogkomponent för buss, meny och annan hjälp. Varmt papper, rubrik med gyllene linjer, illustration där det hjälper och en tydlig stängknapp. Använd native `dialog`, placerad i den synliga viewportens mitt, med inert bakgrund, Escape och återställt fokus. Pappersarket, dess skugga och bakgrundstoningen visas först. Innehållet målas därefter fram på arket. Vid stängning löses innehållet upp i omvänd riktning innan pappret och skuggan tonas bort tillsammans. Dialogen ska aldrig flytta sidans scrollposition. |
| Disclosure och blomknopp | Återanvänd `context/guide/disclosure.js`, `disclosure.css` samt gemensam dissolve. Hela raden ska vara en knapp med `aria-expanded` och kontrollerat innehåll. Återöppning och snabba byten ska fortsätta från aktuell progress. |
| Program | Huvudstjälken med utvalda illustrationer och tider, endast en öppen händelse åt gången. En mindre bistjälk växer nedifrån och upp från huvudstjälken, med salviagröna akvarellblad och korta undertider. Den ansluter längre ned och följer huvudstjälkens tangent innan den böjer sig ut. Bladet i `prototype/assets/generated/program-leaf.png` är hämtat från vänstra entrérankan och omfärgat med bibehållna pigmentskiftningar. Tid och händelse räcker för dessa delpunkter. Passerade händelser och deras illustrationer tonas ned men går fortfarande att öppna. |
| Bra att veta | En tematisk frågelista med samma blom- och disclosurebeteende. Praktiska instruktioner, kontaktvägar, toastmasters och boende hör hemma här. Återanvänd bussfakta i hela guiden. |
| Entré och sidövergångar | Behåll WebGL-upplösningen, rankorna och övriga utvalda illustrationer. Länkarna fungerar även när animationer är avstängda. Gemensam rörelseinställning ska respektera `prefers-reduced-motion`. |

## Formulärets senaste designriktning

- Starta OSA med en centrerad närvarofråga och två svar. Välj först, sedan flyttar frågan sig upp och resten målas fram. Skicka svar och meddelande visas först efter valet.
- Vid ja får kontaktpersonen gästraden Gäst 1. Namnet uppdaterar rubriken när det skrivs och enbart första gästen får texten Kontaktperson. Mejl ligger i första gästens sektion. Ett vanligt gästs namn står för sig när det har fyllts i.
- Vid nej visas namn och mejl direkt, utan ihopfällbar gästrubrik. Det valfria meddelandet öppnas vid behov.
- Matval, specialkost och transport hör till respektive deltagare. Matvalet är obligatoriskt enligt nuvarande regel och partybuss är ett frivilligt kryssval. Inget separat val för egen transport behövs.
- Lägg till medföljande gäst och Lägg till spädbarn ska fungera oberoende av varandra, med respektive tillåten gräns. I designstudien har spädbarn inget obligatoriskt matval, vilket måste beslutas i modellen.
- Valen ska ligga kvar när sektionerna stängs eller svarsvalet ändras. Ingen Klar-knapp eller automatisk stängning efter ett enskilt svar. När det valfria, tomma meddelandefältet öppnas första gången får det fokus.

## OSA-behörighet och sändningstid

`context/osa.md` beskriver tidigare regel med en publik gemensam QR-adress och personlig redigeringslänk. Den nya designriktningen är en QR-baserad inträdesbehörighet, skild från redigeringsbehörigheten. Utforma dem innan modellen och URL:erna låses.

- Visa ny OSA bara när svarstiden är öppen och besökaren har nått sidan via den avsedda inbjudningsvägen. En gemensam ogenomskinlig inbjudningskod kan växlas in till en serverbaserad inträdessession och en ren URL. Vanliga besökare ska kunna läsa all bröllopsinformation.
- En personlig OSA-länk eller auktoriserad session kopplas till precis ett OSA-svar. Visa då Mitt OSA. Efter deadline kan ägaren läsa sitt svar och får en kontaktväg för ändring. Servern avgör skrivbehörighet. Navigationsvisningen är en följd av den behörigheten.
- En gemensam QR-kod per alla kort ger begränsad åtkomstkontroll och möjliggör inte spårning av unika nådda kort. Om individuella kort behöver kunna följas krävs olika inbjudningsidentiteter. Beslutet är en gemensam kod.
- `RSVP_INVITATION_COUNT` är ett förslag för antal utskickade kort. Följ antal unika registrerade svar, ja och nej, skilt från totalt antal deltagare. Ta beslut om en varningsgräns eller ett hårt tak med buffert och adminundantag. Om en hård kapacitetsgräns införs måste nya svar och kontrollen ligga i samma transaktion, och uppdatering av befintligt svar ska fungera även vid uppnådd gräns. Hantera trafik och spam med den redan föreslagna servervalideringen av Turnstile, frekvensbegränsning och teknisk loggning.

## Deltagare, kontaktperson och Alloy

Nuvarande `RsvpSubmission` äger kontaktuppgifter och `RsvpGuest` beskriver deltagare. Alloy använder sällskapets status och kräver en rätt för varje gäst i ett ja-sällskap. Följande förslag behöver förankras och modelleras före Django-implementationen.

| Fråga | Förslag och beslut som behövs |
| --- | --- |
| Kontaktperson avböjer | Separera kontaktuppgift och deltagarstatus. Första OSA kan använda en deltagande kontaktperson som Gäst 1. Vid ändring kan den personen markeras som icke-deltagande medan andra fortsätter att delta, utan att förlora svar eller mejlbehörighet. Besluta om första OSA också ska kunna ha icke-deltagande kontaktperson samt hur en eventuell kontaktöverföring verifieras. |
| Medföljande gäst och spädbarn | Standard är numeriskt högst två extra. För att upprätthålla en medföljande gäst plus ett spädbarn måste deltagartyp och inbjudans tillåtelse kontrolleras på servern. Admin kan bevilja explicita undantag. Befintliga svar ska inte tappa gäster om en gräns ändras efter inskick. |
| Spädbarns måltid | Bekräfta om spädbarn undantas från obligatoriskt matval, hur eventuell specialkost ska hanteras och om bussval kräver egen plats. Modellera måltidskravet separat från deltagandet. |
| Osäkra gäster | Den äldre prototypen har Vet inte ännu. Besluta om statusen behövs och hur den påverkar planeringslistor och påminnelser. |
| Dubbletter och återställning | Befintliga förslag i `osa.md` om dubblettmejl, ny länk, sessionens livslängd, invalidering och återställda val behöver slutligt beslut. |

Utöka vid behov Alloy med en mängd faktiska deltagare, individuellt deltagande, deltagartyp och mängden deltagare som omfattas av måltidskravet. Härled sällskapets deltagarstatus och listorna från de faktiskt deltagande personerna. Bevara reglerna om mottagningstid på servern, `Europe/Stockholm`, versions-UUID, konflikt, exakt en logghändelse per ändring och atomär uppdatering. Verifiera även att kontaktpersonens ändrade närvaro bevarar andra deltagares svar, att spädbarn och undantag följer rätt gränser och att nyregistreringsgränsen fungerar vid samtidiga inkommande svar.

## Återstående arbete

- Den sammanhållna skissen har granskats i mobil- och datorformat. Fortsätt från denna version och finjustera illustrationerna i nästa designpass.
- Färdigställ kvarvarande illustrationer, inklusive porten när underlaget är valt. Bekräfta faktisk meny, eventuella undertider i Program, ankomsttid, boende, klädkod, kontaktuppgifter och OSA-datum. De visade måltidstiderna utöver den bekräftade middagsstarten är designexempel.
- Samla gemensam CSS i tokens, komponentfiler och de statiska Django-resurserna i stället för att bevara guiden som en enda växande inline-fil. Genomför det i samband med Django-frontenden när designen är vald, med en visuell jämförelse mot skissen efter varje större flytt.
- Testa verklig mobil, särskilt iOS Safari, tangentbordsnavigering, autofyll, minskad rörelse, smala skärmar, översättning, kontrast, formulärfel och navigering tillbaka. De befintliga Python- och webbläsartesterna ger en bas men täcker inte ännu hela den nya guiden eller autentiseringsflödet.

Håll frontendförfining och förändringar i OSA-reglerna i egna begripliga PR:er. Lägg Django-templates som första separat implementation när designen är färdiggranskad och bygg databasen efter de uttryckliga besluten ovan.
