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

- `Fjelldalen-A08M2.png` används för mobil. Skriptet tar också ut rankorna från bildens överkant som `ivy.png` med transparent bakgrund innan pappersstrukturen läggs på. Då kan rankorna roteras i formuläret utan att pappret följer med.
- `Fjelldalen-A08.png` används för liggande vyer.
- `paper.svg` ger pappersreliefen i de två WebP-bilderna och den upprepade bakgrunden `paper.png`.

Behåll originalens proportioner och dörrarnas placering. Ändras kompositionen behöver även `--x`, `--y`, `--w` och `--h` i `.scene` i style.css justeras.
