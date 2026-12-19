# Pappersbakgrunder

Sidan är statisk. Bilderna i `assets/generated/` används direkt av CSS.
Ingen installation behövs för att visa sidan.

## Bygg om efter ändringar

Kör från katalogen `prototype` med Node.js 20 eller senare, npm och Google Chrome installerade.

```sh
npm install
npm run build:paper
```

Alternativt kan du köra `node scripts/build-paper.cjs` när playwright-core finns installerat.
Sätt miljövariabeln `CHROME_PATH` till sökvägen till Chrome eller Chromium om webbläsaren finns på en annan plats, exempelvis i WSL.

Redigera originalen i `assets/` eller filtret i `assets/paper.svg`. Justera styrkan med `opacity` i skriptet. Skriptet skriver bara till `assets/generated/` och ersätter tidigare genererade filer. Ladda om sidan efteråt.

- Startsidan visar H i både stående och liggande vy. `?bild=29b` visar de tidigare 29B-bilderna. Alla använder samma dörranimation med separata mått i CSS för varje format.
- `?port=g` visar ett prov med försiktigt förenklade ornament under dörrglaset i F. Mobilbilden är oförändrad.
- `?port=h` visar standardversionen. Båda formaten har lättare penseldrag i dörrens ornament och lyktornas metallramar. Skriptet bevarar glaset och de tidigare fasaderna.
- `?bild=c` visar C i båda formaten. Skriptet kombinerar mobilens nya akvarell med originalportens trä och beslag. På desktop används 29B med fönsterglas från B och dörrglas från C. Varje vy laddar en enda färdig akvarell med pappersstruktur.
- `?bild=c&fonster=d` och `?bild=c&fonster=e` provar nya karmar och spröjs på de två nedre sidofönstren i liggande vy. `?bild=c&fonster=f` blandar C och E i lika delar på just dessa ytor. Stående vy visar samma mobilbild som C.
- `Fjelldalen-P27.png` visas med `?bild=p27`.
- `Fjelldalen-A08M2.png` används för mobil med `?bild=p20`. Skriptet tar också ut rankorna från bildens överkant som `ivy.png` med transparent bakgrund innan pappersstrukturen läggs på. Då kan rankorna roteras i formuläret utan att pappret följer med.
- `Fjelldalen-A08.png` används för liggande vyer med `?bild=p20`.
- `paper.svg` ger pappersreliefen i WebP-bilderna och den upprepade bakgrunden `paper.png`.

Behåll originalens proportioner och dörrarnas placering. Ändras kompositionen behöver även `--x`, `--y`, `--w` och `--h` i `.scene` i style.css justeras.
