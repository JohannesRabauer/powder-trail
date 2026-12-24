# Playtest, 24 December 2026

**How it was played.** Claude played the real page in a browser, with the clock frozen between decisions: look, decide, play a second or two with real pointer or key events, look again (`tools/freeze.js`). Bots covered long runs, balance and whole duels. No person has playtested this version, and nobody has heard it.

## Round 1: the old build

| Finding | Change |
|---|---|
| The first tap was a single hop, with the chain running away from you. The first real ride came after 10 s, and only with prior knowledge. | Every run opens with a laid trail. The first tap at any moment gives a ride (tested with every powder). It pays little and reaches no goals. |
| Riding was the best moment but hardly showed. | Higher flight, spark trail, the picture leans in, a short freeze per blast, big multiplier and pot beside the runner, a whistle that rises with the ride. |
| Nothing new after 15 s. | Acts: three landed rides bring the next one, in bot runs about every 35 s. |
| New shape, repeat and self-lit factors only appeared afterwards. | New and repeat factors are gone. One visible wish at the top pays double and lights up as soon as your trail fits. |
| Walking straight still earned points. | Only rides pay well. |
| No reason to come back except the high score. | 18 goals, three shown at a time, that open three powders with their own best scores. The end card names what you nearly had. |

## Round 2

| Finding | Change |
|---|---|
| The opening ride completed three goals by itself. | It no longer counts for goals. |
| An obvious ring was called a wave because of a crooked start. | A wished shape counts wherever it is in the trail. |
| Holes from the opening ride were in the way straight afterwards. | They close early. |
| Tight circles without riding earned as much as learning the game. | Wishes need a ride too. |
| The runner could leave the top of the picture. | The picture and the flight height keep the runner in view. |

## Round 3

| Finding | Change |
|---|---|
| Tapping while running into an old bomb killed without warning. | A cross marks a deadly tap before you make it. |
| Measured sound was far too quiet, the launch whistle almost silent. | New mix. The loudest pile-up peaks at 0.94 of full level, a ride at 0.53. |
| The spiral needed slightly more turning than felt right. | 450 instead of 500 degrees. |

The last hands-on stretch, act 3, turned up nothing serious: wait for the dragon to take the bait, light the trail under it, ride away and land the wave.

## Added

1. **Acts and wishes** give a run its rhythm.
2. **Big shells** wait for a chain and throw you 1.3 times as fast and higher. One also lies in the middle of the duel.
3. **The paper dragon** eats gaps into your trail. The more it has eaten, the more it pays when it bursts.
4. **Goals and powders** (quick, feather, heavy).

## Also checked

- Copying the result works, and says so when copying is blocked.
- Reduced motion: no zoom, no shake, everything else playable.
- Storage blocked from page load: runs to the end without errors.
- Sizes 360x640, 390x844, 844x390 and 1440x900. The old best score still loads.

## Still weak

- Never tried by a person or on a real phone; difficulty rests on bots and one careful player with time to think.
- Sound was measured, not heard.
- Spiral and figure eight are hard to lay before the first bombs go off.
- The dragon and shells are explained by one line of text each.
- From act 6 on only the pace rises.
