# Animationsgranskning av OSA-prototypen (/osa/#prova)

> Skriven om prototypen (`#prova`), som sedan 2026-12-25 är den vanliga sidan.

Endast granskning. Inget i repot är ändrat av mig och formuläret har inte skickats (alla POST blockerades).

**Så mättes det:** headless Chrome på dator, 390x844 med touch, DPR 3, CPU strypt 4x/6x (1x för rörelsekurvor), grafik i mjukvara (SwiftShader). Det är **inte** en iPad med Safari. Siffrorna visar var arbetet ligger, inte hur snabbt det går på ägarens enhet. iPad-storlek, rotation, riktigt tangentbord och startsidans upplösning av kortet är inte testade.

**Obs:** arbetsträdet ändrades under granskningen (rsvp-pen.css, flower.js, diet_picker.html: större knoppar, 225 px canvas, CSS-skalning 960 ms). En del mätningar kan vara gjorda före och en del efter ändringen. Blomkostnaden bör mätas om.

Filer nedan ligger i static/.

## 1. Verifierade problem

**A. Penseldabbar räknas fram synkront, mest i onödan.** js/rsvp.js:219-238 och 504, js/paint-dab.js:3, js/menu.js:17.
- En dabb tar 18 ms (1x), 59 ms (4x), 92 ms (6x). Vid laddning görs 10 stycken, ca 500 kB data-URL.
- 7 av dem syns aldrig i #prova, eftersom CSS döljer dem (svar, rätter, buss). De 3 i menydialogen behövs först när den öppnas.
- Laddning 4x, 5 körningar: med dabbar DOMContentLoaded ca 1500 ms och en lång uppgift på 790-910 ms. Med dabbarna utslagna ca 730 ms och 70-110 ms.
- "Lägg till gäst" gör 5 nya, alla osynliga. Inget rör sig förrän efter **485 ms (4x), 623 ms (6x)**. Övriga tryck reagerar på 55-160 ms.

**B. Innehållet blinkar när man ångrar sig snabbt.** js/rsvp.js:29, js/motion.js:54-72. Höjden fortsätter från där den är, men målningen börjar alltid om från 0 eller 100 %.
- Gäst 1 och 150 ms senare gäst 2: gäst 1 hoppar från 0 till 100 % synlig, gäst 2 från 86 till 0 %.
- Allergier öppna, stäng, öppna med 200 ms mellanrum: 11 till 100 %, sedan 65 till 0 %.
- Frågorna i Bra att veta och Program har inte felet (disclosure.js delar ett förloppsvärde).

**C. Gästbyte sker i två steg.** js/rsvp.js:90-111. Först fälls panelerna (460 ms) medan raden hålls under fingret. Därefter en separat mjuk scroll (80 px i ett fall, 379 px i ett annat, ca 330 ms). Det blir rörelse, stopp, ny rörelse.

**D. Den tryckta raden flyr i Bra att veta och Program.** js/disclosure.js:29-60. När en öppen rad ovanför fälls ihop flyttas den tryckta raden uppåt under fingret: 138 och 164 px (frågor), 124 och 215 px (program). OSA håller raden kvar, de här sidorna gör det inte (overflow-anchor:none, ingen kompensation).

**E. Första öppningen hackar, senare går jämnt.** js/motion.js:30-38. Maskbilderna görs med toDataURL mitt i animationen (3-14 ms styck). Alla 27 tar 134 ms vid 4x.
- Bra att veta, 4x, första öppningen: 7 av 53 bildrutor över 25 ms. Därefter 0-1.
- Utan maskmålning eller utan blomritning: 0. Det är alltså summan av dem, plus blommans förstagångsarbete, som spräcker budgeten.
- Vid 6x är även upprepningar hackiga (p95 67-117 ms).

**F. Tom sida vid sidbyte.** js/navigation.js:45-65, js/stalk.js:9-14. Allt byggs medan innehållet är dolt. Första gången till Program (4x): en uppgift på ca 1000 ms (getPointAtLength ca 240 ms, menydabbar ca 140 ms). Helt målad efter 1665 ms, återbesök ca 950 ms (nominellt ca 890).

**G. Första svaret tar ca 2 s (1x, ingen last).** js/rsvp.js:394-420. Ringen skrivs 0-680 ms, sedan glider frågan upp 680-1130, svaret slår om vid ca 1200 och gästen målas fram till ca 2030. Stegen går i kö utan överlapp. Vid 4x tillkommer två långa uppgifter på ca 100 ms.

**H. Tiderna går inte ihop.** css/tokens.css:37-40. Gästpanelen tar 460 ms, blomman 960 ms, sedan eventuellt scroll (C). Blomman rör sig alltså en halv sekund efter att kortet stannat. I Bra att veta och Program tar raden 960 ms, mer än dubbelt så lång tid som i OSA.

**Fungerar bra**
- prefers-reduced-motion: inga masker eller Web Animations på de tre testade sidorna. Enda kvar är en färgövergång på frågorna i Bra att veta.
- Ringarna reagerar på ca 90-135 ms och går jämnt efter första uppgiften (ca 110 ms vid 4x).
- Meddelande och allergier öppnas mest jämnt vid 4x.

## 2. Hypoteser (inte verifierade)

- **Safari och masker:** ny data-URL som mask-image varje bildruta kan blinka eller måla om dyrt första gången. Även hela #content maskas vid sidbyte.
- **Blommorna på iPad:** petals.js:32 (willReadFrequently) kan ge CPU-canvas som laddas upp till grafikkortet för varje kronblad. Dessutom CSS-filter (saturate, hue-rotate) på animerade canvas, nu 90 px. Kan vara märkbart dyrare, eller billigare, i Safari än här.
- **openInView på iOS:** scrollBy varje bildruta kan darra mot momentumscroll och adressfältet.
- **Två snabba gästtryck:** den äldre openInView kör hold() en sista gång (rsvp.js:106-108), vilket kan ge ett hopp på en bildruta. Sett i koden, inte uppmätt.
- **Menydialogen** tar 100-135 ms innan den syns (4-6x). Trolig orsak är omräkning av stilar från showModal och `html:has(...)` (css/dialog.css:26).
- **Höjdanimationen** (layout varje bildruta) verkar inte vara flaskhalsen i Chrome, men det kan skilja i Safari.

## 3. Förslag i prioritetsordning

| # | Förslag | Väntad effekt | Storlek |
|---|---------|---------------|---------|
| 1 | Gör dabbar bara när de syns: hoppa över i #prova, menyns vid första öppningen | Laddning ca halverad (mätt). Lägg till gäst bör gå från ca 500 ms mot övriga tryck (inte mätt) | Liten |
| 2 | Låt målningen vända från nuvarande värde i pigment() | Blinkningen (B) försvinner | Liten |
| 3 | Förbered de 27 maskerna i lugn stund efter laddning | Jämnare första öppning. Ensamt räcker det kanske inte | Liten |
| 4 | Håll den tryckta raden stilla i Bra att veta och Program | Inga hopp på 120-215 px | Liten-medel |
| 5 | Gästbyte: en sammanhängande rörelse, scrollen samtidigt med fällningen (glide() i rsvp.js:243 finns redan) | Lugnare, ett förlopp i stället för två | Liten-medel |
| 6 | Prova bloom ca 650-700 ms mot panelens 460, eller blomman som avslutning med avsikt | Bättre samordning. Smakfråga, visa sida vid sida | Mycket liten |
| 7 | Första svaret: börja glidet när ringen är ca 70 % skriven | Ca 2 s blir ca 1,5 s, fortfarande organiskt | Liten |
| 8 | Förbered nästa gästkort i förväg, om 1 inte räcker | Direkt respons på plustecknet | Liten |
| 9 | Program: måla stjälken efter att sidan visats, eller glesare steg och cache | Kortare tom stund | Medel |
| 10 | Blommorna: cacha bildrutor eller ändra canvasupplägget, **först efter mätning på riktig iPad** | Okänd | Medel |

Förslag 1-3 ändrar inte hur rörelserna ser ut. Förslag 4-7 är gestaltningsval. Inget av detta kräver större strukturändringar. Före punkt 9-10 bör en inspelning göras med Safari Web Inspector (Timelines) på ägarens iPad.

Mätskript: scratchpad/anim/h.js och s1-s8.js.
