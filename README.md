# Powder Trail

You drop a bomb with every beat, and you have no other weapon. One tap lights the nearest bomb, and the chain runs along your own trail. The hot core of a blast kills, but its outer ring throws you through the air. Every blast also breaks a hole into the roof, and being thrown is the only way across. So your bombs are both the danger and your jump.

**Play:** https://johannesrabauer.github.io/powder-trail/ (German and English, phone and desktop, one or two players)

![Powder Trail: a chain of paper-flower explosions runs along a ring of bombs](docs/screenshots/play.webp)

<p align="center">
  <img src="docs/screenshots/menu.webp" height="200" alt="Start screen">
  <img src="docs/screenshots/two-players.webp" height="200" alt="Two players on one device">
  <img src="docs/screenshots/phone.webp" height="200" alt="On a phone, in German">
</p>

## How to play

- Every run opens with a trail that is already laid. Tap, and the chain carries you across the roof.
- After that you lay your own: you never stop running, you only steer, and each beat leaves a bomb behind you. After 12 seconds it goes off by itself, and then it pays little.
- Before you tap, the game shows the bomb you would light: red hatched core (deadly), dashed ring (throws you) and the spot where you would land. A cross means the tap or the landing would kill you. The dotted line shows which bombs belong to the chain.
- The trick: run a loop back to your own trail, light it there, and ride the chain. You can also light bombs while flying.
- **Points:** only a ride pays well, which means at least two blasts without landing. Each blast is then worth its place in the chain times your flight multiplier. Points are safe once you stand on the roof again.
- **Wishes:** the crowd asks for a shape (arc, ring, wave, spiral, figure eight). The picture at the top fills up as your trail takes shape, and lights up when it is done. A wish you ride pays double. While a spiral or an eight is wanted, bombs last 16 seconds instead of 12.
- **Acts:** three landed rides bring the next act and give a lost life back. Act 2 adds big shells that throw you far, act 3 a paper dragon that eats your trail. From act 4 on you pick one of two programmes for every act: night wind, lantern night, dragon hunt, shell garden, open shafts or quick fuses.
- The applause fades only while you are on the ground. The run ends when it runs out or when you have no lives left.
- **The daily run** gives everyone the same roof and starts with a programme that changes every day.
- **Goals** teach the next trick and open new powders: quick, feather and heavy. They play differently, and each keeps its own best score.

**Two players** share one roof and one device. All bombs join into one chain, no matter who lights it, and the big shell in the middle belongs to both. First to three rounds wins. After 25 seconds the holes stay open.

## Controls

| | Steer | Light |
|---|---|---|
| Touch | drag, the runner follows your finger | lift the finger, or tap with a second one |
| Mouse | move | click |
| Keyboard | arrow keys or WASD | Space or Enter |
| Two players, keyboard | WASD / arrow keys | Space / Enter |
| Two players, touch | drag in your half of the screen | lift the finger |

Esc or P pauses, M mutes, R restarts from the result card.

## Run and test

No build step and no dependencies. Node 22 or newer is only needed for the local server and the tests.

```sh
npm start          # http://localhost:4175/powder-trail/
npm test           # rules, translations, and bots that check the balance
npm run balance    # table of how the bots score
```

- `public/` is everything that gets published. `js/rules.js` holds the rules without any DOM access, with a seeded random generator and a fixed time step.
- `tests/bots.mjs` has the bots. To watch one play, start the local server, start a run and enter this in the browser console:
  `powderTrail.autopilot = (await import('/bots.mjs')).rider(1)`
- The look follows `STYLE.md`. `public/series.css` and `public/js/series.js` are shared by ten games and stay unchanged here. `public/js/paper.js` draws the blooms, runners and audience.
- `tools/audit.js` walks through every card in both languages and lists clipped or tiny text.
- `tools/freeze.js` stops the clock of the page and plays it in short stretches with real pointer and key events. `PLAYTEST.md` has the findings from doing that.
- A push to `main` runs the tests and then publishes `public/` to GitHub Pages.

---

## Deutsch

In jedem Takt fällt hinter dir eine Bombe, eine andere Waffe hast du nicht. Ein Tippen zündet die nächste Bombe, und die Kette läuft deine eigene Spur entlang. Der heiße Kern einer Explosion ist tödlich, der äußere Ring wirft dich durch die Luft. Jede Explosion reißt ein Loch ins Dach, und hinüber kommst du nur im Flug.

**So geht es**

- Jeder Lauf beginnt mit einer fertigen Spur. Tipp, und die Kette trägt dich übers Dach.
- Danach legst du deine eigene: Du rennst immer und lenkst nur, in jedem Takt fällt eine Bombe. Nach 12 Sekunden geht sie von allein los und bringt dann wenig.
- Vor dem Zünden siehst du den roten Kern, den gestrichelten Ring und die Stelle, an der du landen würdest. Ein Kreuz heißt: Das wäre tödlich.
- Der Kniff: Lauf eine Schleife zurück zu deiner Spur, zünde sie dort und reite die Kette. Auch im Flug kannst du zünden.
- **Punkte:** Nur ein Ritt lohnt sich, also mindestens zwei Explosionen ohne Landung. Sicher sind die Punkte erst, wenn du wieder auf dem Dach stehst.
- **Wünsche:** Das Publikum wünscht sich eine Figur. Das Bild oben füllt sich mit deiner Spur und leuchtet, sobald sie passt. Ein gerittener Wunsch zählt doppelt.
- **Akte:** Drei gelandete Ritte bringen den nächsten Akt und ein verlorenes Leben zurück. Erst kommen große Böller, dann ein Papierdrache, der deine Spur frisst. Ab Akt 4 wählst du für jeden Akt eins von zwei Programmen: Nachtwind, Laternenfest, Drachenjagd, Böllergarten, offene Schächte oder schnelle Lunten.
- Der Applaus schwindet nur, solange du am Boden bist. Schluss ist, wenn er verklingt oder du keine Leben mehr hast.
- **Die Tagesrunde** hat für alle das gleiche Dach und jeden Tag ein anderes erstes Programm.
- **Ziele** zeigen dir den nächsten Kniff und öffnen neue Pulver: Blitz-, Feder- und Donnerpulver, jedes mit eigenem Rekord.

**Zu zweit** spielt ihr auf einem Dach und einem Gerät. Alle Bomben bilden eine gemeinsame Kette. Wer zuerst drei Runden holt, gewinnt.

**Steuerung:** Finger ziehen und loslassen, Maus und Klick oder Pfeiltasten/WASD und Leertaste. Zu zweit: WASD und Leertaste gegen Pfeiltasten und Enter, auf dem Touchscreen hat jede Person eine Hälfte.

**Starten und testen:** `npm start` öffnet den lokalen Server auf Port 4175, `npm test` prüft Regeln, Übersetzungen und Balance.

## Licence / Lizenz

[MIT](LICENSE) © 2026 Johannes Rabauer
