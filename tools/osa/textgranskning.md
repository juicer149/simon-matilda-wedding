# Textgranskning av OSA

Förslag att ta ställning till. Inget här är ändrat på sidan, utom rubriken ”Allergier”, som redan var bestämd.

"Python" betyder att texten ändras i den andra chatten.

## Värt att ändra

| Var | Nu | Förslag | Varför |
|---|---|---|---|
| Gäst som avböjt | Ändra till kommer | Kommer ändå | Låter som tal, inte som ett kommando i ett system. |
| Fel i gästens rad | Kontrollera mejlen | Kontrollera mejladressen | ”Mejlen” kan betyda brevet. |
| Fel under namn, gäst 2 och spädbarn (även Python) | Ange gästens namn. | Skriv gästens namn. | ”Skriv” används överallt annars. |
| Fel vid ”Annat …” | Skriv vilken allergi, eller ta bort ringen. | Skriv vilken allergi, eller avmarkera ”Annat”. | ”Ringen” förutsätter att man tänker på markeringen som en ring. |
| Dialog vid borttagning | Är du säker? / Vill du ta bort Kim? | Ta bort gäst? / Kim tas bort från svaret. | Två frågor i rad säger samma sak. |
| Om bussen (Python, content.py) | …15.30 och tar er sedan tillbaka från lokalen klockan 02.00. Ange gärna i OSA om ni önskar åka partybussen. | Bussen går från Halmstad resecentrum klockan 15.30 och kör tillbaka från lokalen klockan 02.00. | Gästen är redan i OSA, valet finns precis under. ”Önskar” är stelt. |
| Svaret har ändrats | Ditt OSA sparades från en annan flik eller telefon efter att du öppnade den här sidan. Därför sparades inte det du nyss skickade. Nedan ser du svaret som det är nu. Gör ändringen igen om den fortfarande gäller. | Svaret ändrades från en annan flik eller telefon medan sidan var öppen, så det du nyss skickade sparades inte. Här nedanför ser du svaret som det är nu. Gör om ändringen om den fortfarande behövs. | Kortare och varmare. |
| Stängd OSA, rubrik | OSA är stängd | Svarstiden är slut | ”OSA är stängd” skaver språkligt. |
| Robotkontrollen (tre ställen) | Vi behöver se att du inte är en robot. Vänta tills rutan här under är klar och tryck sedan på Skicka svar. | Vänta tills rutan här under är klar och tryck sedan på Skicka svar igen. | Rutan förklarar sig själv. |
| Fel kod i länken | Koden i länken stämmer inte. Skriv den från inbjudan i stället. | Koden i länken stämmer inte. Skriv koden som står på inbjudan. | ”Den från inbjudan” är svårt att läsa. |

## Smaksak

| Var | Nu | Förslag | Varför, och vad som talar emot |
|---|---|---|---|
| Transport | Jag har egen transport / Jag vill åka med partybussen | Egen transport / Åker med partybussen | ”Jag” blir konstigt när man svarar för en annan gäst. Mot: dagens ord är personligare. |

## Behåll

- **Välj en eller flera.** Matval precis ovanför ser likadant ut men tillåter bara ett val, så raden gör nytta (A2).
- Kan du komma på festen? / Ja, gärna / Tyvärr inte, och felet ”Välj om du kan komma på festen.”
- Namn, Mejl, Matval, Transport, Meddelande (valfritt), Skriv en hälsning till oss …
- För- och efternamn, namn@example.se, Vilken allergi?, Till exempel ägg eller sesam
- Välj kött, fisk eller vegetariskt. Skriv ditt namn. Skriv din mejladress. Skriv en hel mejladress, till exempel namn@example.se.
- Sammanfattningen i raden: ”Namn och matval saknas”, ”Skriv vilken allergi”
- Visa meny, Om bussen, Meny, ”Kött · Menyn kommer senare.”
- Lägg till gäst, Lägg till spädbarn, Ta bort gäst, Kan inte komma längre, Ta bort, Behåll, Stäng
- Skicka svar, Spara ändringar, Fortsätt, Skicka länk, Inte du? Börja om
- Tacksidan, sidan för ny länk, sidan för ny mejladress och kodsidan i övrigt
- Hjälpen under robotkontrollen: lång, men syns bara när något gått fel och varje steg behövs.

## Skickas till den andra chatten

Etiketterna ”Allergier eller specialkost” och ”Annan allergi eller specialkost” i `rsvp/forms.py` nämner specialkost, som ni har bestämt att inte fråga om. Gästen ser dem inte i pennvarianten.
