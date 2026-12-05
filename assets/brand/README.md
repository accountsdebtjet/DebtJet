# DebtJet brand files

Current logo (from 5 Dec 2026): the paper plane, then "Debt" in Signal Yellow `#FFC72C` and "Jet" in Jet Blue `#1E6FD9`, set in Google Sans Bold (letter-spacing -0.02em, the font's own kerning). The letters are outlined shapes, so the files look the same everywhere without the font installed.

| File | Use |
| --- | --- |
| `debtjet-logo.svg` / `.png` (1040 px) | Light backgrounds: statements, letters, website |
| `debtjet-logo-dark.svg` / `.png` | Dark or royal-blue backgrounds ("Jet" in lighter blue `#5B9BF5`) |
| `debtjet-mark.svg` / `.png` (128 px, square) | The plane alone: browser tab icon, activity log source mark, app icon |
| `old/` | The previous navy logo and mark, for reference only |

Yellow "Debt" is faint on white (1.6:1), so on white backgrounds use the logo at 120 px wide or more.

Built by Claude from Google Sans Bold (SIL Open Font License 1.1; outlined logos are documents made with the font, not the font itself). Rebuild: outline the glyphs with fontTools at the positions a browser lays out "DebtJet" at, plus the plane from `index.html`'s sidebar.
