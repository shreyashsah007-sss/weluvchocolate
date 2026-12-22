# weluvchocolate
# Mihi's Prank Table (Godot 4)

A stealth + cup-shuffle party game where **Meghana** tries to steal real chocolates off **Mihi's** table while dodging chili & rock traps—and hiding whenever Mihi turns around to check the table.

## Controls
- **Click Chocolate / Press `1`, `2`, `3`:** Steal a chocolate while Mihi is distracted.
- **Hold `SPACE` / `SHIFT` (or hold `HideBtn`):** Duck under the table when Mihi gets suspicious (`!?`) or watches (`WATCHING!`).

## Project Structure
- `main.tscn` — Single-scene setup (`Main`, `Background`, `Choco1`–`Choco3`, `HideBtn`, `MihiPortrait`, `MeghanaPortrait`, `ScoreLabel`, `LivesLabel`, `StatusLabel`, `MihiAlertLabel`).
- `main.gd` — Full game loop (shuffle animations, Mihi attention AI, hiding mechanic, streak multiplier, screen shake, and floating popups).

## Next Steps for Handoff
1. Select the **`Main`** node in `main.tscn` and drag custom `.png` sprites into the Inspector slots (`Wrapped Tex`, `Choco Tex`, `Spice Tex`, `Rock Tex`, and character portraits).
2. Add `AudioStreamPlayer` nodes (`ChocoSound`, `SpiceSound`, `RockSound`) under `Main`—`main.gd` already checks for them and plays them automatically if present.
