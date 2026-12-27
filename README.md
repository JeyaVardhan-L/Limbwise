# Limbwise

A 12-servo robot dog you print at home, sized for MG995 servos and set up for PLA
and TPU. Website: https://jeyavardhan-l.github.io/Limbwise/

It walks at about 17 cm a second in simulation. We have not printed or built it.

## Print

1. Print the two `TEST_FIRST` files in `dog/print/` and check your servo and horn.
2. Follow `dog/build.md`. Buy from `dog/parts.md`, one leg's worth first.
3. Full print beds are in `dog/print/plates/`.

## Before you buy twelve servos

- Buy 180 degree MG995 servos; some are sold as 360 degree.
- One must lift 1.1 kg at 8 cm on 6 V. The design needs all of its strength.
- PLA softens near 55 degrees. The design and its strength checks assumed PETG,
  and they were not rerun for PLA.

## Layout

| Path | Content |
|---|---|
| `dog/` | print files, build guide, parts list, Arduino sketches, simulation model |
| `generator/` | the Python source that makes the print files |
| `index.html`, `assets/`, `tools/` | the website and the script that records its data |

To change a dimension, edit `generator/dog.py`, then with Python 3.12:

    pip install -r requirements.txt
    python generator/dog.py check
    python generator/dog.py

## Credit and license

Modified from an MIT-licensed design. See `NOTICE` and `LICENSE`.
