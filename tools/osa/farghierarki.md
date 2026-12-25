# Färg och storlek i OSA (förslag, inte låst)

## Så ser det ut i dag

| Roll | Exempel | Färg | Typsnitt och storlek |
|---|---|---|---|
| Överordnad rubrik | Kan du komma på festen? | #1d3142 | Cinzel 18 px |
| Gästens namn | Gäst 1 | #1d3142 | Cormorant 22 px |
| Fältrubrik | Namn, Matval | #1d3142 | Cinzel 16 px |
| (valfritt) | | #1d3142 | Cormorant kursiv 16 px |
| Inmatad text | | #2e485b | Cormorant 20 px |
| Svar i ord | Ja, gärna | #1c2b47 | Cormorant 18 px |
| Valens namn | Kött, Nötter | #263c4e | Cormorant 18 och 16 px |
| Handlingar | Visa meny, Lägg till gäst | #263c4e | Cormorant kursiv 18 och 20 px |
| Sekundärt | Kontaktperson, hjälptext | #415a6b | Cormorant kursiv 17 och 16 px |
| Platshållare | För- och efternamn | #435767 | Cormorant kursiv |

Rubriker, val och länkar ligger i dag så nära varandra i ton att färgen nästan inte skiljer dem åt.

**Vikter:** Cinzel finns bara i 400 och Cormorant bara i 500. Stilmallen ber om 600 och 650 för Cormorant, men det syns inte. ”Skicka svar” ber om 600 i Cinzel och får därför syntetisk fetstil i dag.

## Förslagen

| Roll | Dagens | Subtil (H2, H3) | Tydligare (H4, H5) |
|---|---|---|---|
| Rubriker och gästens namn | #1d3142 | #182f45 | #102a45 |
| Gästens text och svar | #2e485b | #1c2b47 | #1c2b47 |
| Valens namn | #263c4e | #2f475a | #395366 |
| Handlingar | #263c4e | #3a556a | #4a667a |
| Sekundärt, även (valfritt) | #415a6b | #4a6375 | #567083 |
| Platshållare | #435767 | #4a6375 | #4c6577 |

## Kontrast

Mot papperet (#fff3e3) och mot den mörkaste färgen bakom ett skrivfält (#eadcc4, mörkaste procenten av ytan). Kravet för brödtext är 4,5.

| Roll | Dagens papper / målning | Subtil | Tydligare |
|---|---|---|---|
| Rubriker | 12,2 / 9,9 | 12,5 / 10,1 | 13,3 / 10,8 |
| Gästens text | 8,7 / 7,1 | 12,9 / 10,5 | 12,9 / 10,5 |
| Valens namn | 10,4 / – | 8,8 / – | 7,4 / – |
| Handlingar | 10,4 / – | 7,1 / – | 5,5 / – |
| Sekundärt | 6,6 / – | 5,8 / – | 4,8 / – |
| Platshållare | 6,9 / 5,6 | 5,8 / 4,7 | 5,6 / 4,5 |

”–” betyder att texten inte ligger på en målad yta. Alla klarar kravet. Värdena är räknade på färgerna, inte mätta på de utjämnade bokstavskanterna, och de tunna kursiva stilarna upplevs ljusare än siffran säger.

## Rekommendation

**H3: T2 med den subtila skalan.**

- Storleken gör mest. Färgen ensam (H2) ändrar lite, eftersom rubrikerna redan är mörkast.
- Den subtila skalan gör två nyttiga saker: gästens eget svar blir bläck även i skrivfälten, och länkar och sekundär text backar ett steg.
- Den tydligare skalan bleker valens namn och länkarna så att innehållet tappar närvaro.
- **”Vilken allergi?”** bör stanna på 16 px. I T2 ser den större ut än Allergier, som den hör under.

**Vikt:** behåll 400. Vikt 450 syns knappt och 500 gör rubrikerna tyngre än resten av sidan. Det kräver dessutom en ny typsnittsfil (Cinzel med variabel vikt, omkring 125 kB, samma licens).
