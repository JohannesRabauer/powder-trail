# Powder Trail

You drop a bomb with every beat, and you have no other weapon. One tap lights the nearest bomb, and the chain runs along your own trail. The hot core of a blast kills, but its outer ring throws you through the air. Every blast also breaks a hole into the roof, and being thrown is the only way across. So your bombs are both the danger and your jump.

**Play:** https://johannesrabauer.github.io/powder-trail/ (German and English, phone and desktop, one or two players)

## How to play

- You never stop running, you only steer. Each beat leaves a bomb behind you. After 12 seconds it goes off by itself, and then it pays little.
- Before you tap, the game shows the bomb you would light: red hatched core (deadly), dashed ring (throws you) and the spot where you would land. A cross means you would land in a hole.
- Each blast in a chain pays more than the last. Each blast that throws you on **without landing** raises the multiplier. Points are only safe once you stand on the roof again.
- The trick: run a loop back to your own trail, light it there, and ride the chain.
- You can also light bombs while flying.
- Fly through lanterns for applause and a higher multiplier.
- Every trail shape (line, arc, wave, ring, spiral, figure eight) makes its own firework. A new shape pays 1.5 times, the same one twice in a row only half.
- The run ends when the applause runs out or after three falls.

**Two players** share one roof and one device. All bombs join into one chain, no matter who lights it. First to three rounds wins. After 25 seconds the holes stay open.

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
- A push to `main` runs the tests and then publishes `public/` to GitHub Pages.

---

## Deutsch

In jedem Takt fällt hinter dir eine Bombe, eine andere Waffe hast du nicht. Ein Tippen zündet die nächste Bombe, und die Kette läuft deine eigene Spur entlang. Der heiße Kern einer Explosion ist tödlich, der äußere Ring wirft dich durch die Luft. Jede Explosion reißt ein Loch ins Dach, und hinüber kommst du nur im Flug.

**So geht es**

- Du rennst immer und lenkst nur. Nach 12 Sekunden geht eine Bombe von allein los und bringt dann wenig.
- Vor dem Zünden siehst du den roten Kern, den gestrichelten Ring und die Stelle, an der du landen würdest. Ein Kreuz heißt: Dort ist ein Loch.
- Jede weitere Explosion einer Kette zählt mehr, und jeder Wurf ohne Landung erhöht den Multiplikator. Sicher sind die Punkte erst, wenn du wieder auf dem Dach stehst.
- Der Kniff: Lauf eine Schleife zurück zu deiner Spur, zünde sie dort und reite die Kette. Auch im Flug kannst du zünden.
- Laternen fängst du nur im Flug. Neue Figuren bringen das 1,5-Fache, dieselbe Figur zweimal hintereinander nur die Hälfte.
- Schluss ist, wenn der Applaus verklingt oder du dreimal abgestürzt bist.

**Zu zweit** spielt ihr auf einem Dach und einem Gerät. Alle Bomben bilden eine gemeinsame Kette. Wer zuerst drei Runden holt, gewinnt.

**Steuerung:** Finger ziehen und loslassen, Maus und Klick oder Pfeiltasten/WASD und Leertaste. Zu zweit: WASD und Leertaste gegen Pfeiltasten und Enter, auf dem Touchscreen hat jede Person eine Hälfte.

**Starten und testen:** `npm start` öffnet den lokalen Server auf Port 4175, `npm test` prüft Regeln, Übersetzungen und Balance.
