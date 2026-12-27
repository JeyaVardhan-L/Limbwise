# The dog for MG995 servos

![The smaller dog](pictures/hero.webp)

You print this dog on a 3D printer, screw it together and drive it with your phone. It has the body of the [larger dog](https://github.com/JeyaVardhan-L/Limbwise) and shorter legs: thigh 80 mm, shin 85 mm, back 211 mm above the floor. It weighs 2.7 kg. You build it the same way. Begin with one leg: two servos are enough for it.

The program is the Arduino sketch in `arduino/`: open it in the Arduino IDE and upload it to the ESP32.

**This dog needs all the strength that MG995 servos have.** It walks 17 cm a second, back 11 cm a second, and turns by 35 degrees a second. With worn servos or an empty battery it does not always get up from its lowest pose: the [report](walk/report.md) has the numbers. A SpotMicro with these servos and longer legs [stands, but falls when it walks](https://github.com/mike4192/spotMicro/issues/66).
Test one servo before you buy twelve. If you have to buy servos anyway, take DS3235 or DS3225: they carry the [larger dog](https://github.com/JeyaVardhan-L/Limbwise) with room to spare.

| | |
|---|---|
| [parts.md](parts.md) | what to buy and to print |
| [build.md](build.md) | the 17 steps; the pictures of the parts show the larger dog |
| `print/`, `arduino/`, `walk/`, `robot.xml` | as [there](https://github.com/JeyaVardhan-L/Limbwise) |

If you build one, we would love to hear how it went: [tell us](https://github.com/JeyaVardhan-L/Limbwise/issues).
