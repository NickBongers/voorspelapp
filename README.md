# De Zwemvoorspel App

Spel voor zwemwedstrijden: zwemmers gokken hun tijden, de app vergelijkt dit met de uitslag.
Gebouwd met React + Vite en als Android-app verpakt met Capacitor. Alle gegevens blijven op het toestel.

## APK laten bouwen
Zet het project in een (privé) GitHub-repository. De workflow `.github/workflows/build-apk.yml`
bouwt dan automatisch een APK: tabblad **Actions** → laatste run → onderaan **zwemvoorspel-apk**.

## Zelf draaien
    npm install
    npm run dev      # in de browser
    npm test         # tests (de PDF-tests slaan zichzelf over zonder src/test/fixtures/*.pdf)

## Scoreberekening
Per afstand: |gok − gezwommen tijd| ÷ (afstand ÷ 50). Het totaal wordt vermenigvuldigd met
(maximaal aantal afstanden met uitslag ÷ aantal afstanden van de zwemmer). Laagste score wint.
