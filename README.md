# Room Acoustics Studio

Compare low-frequency room modes with octave-band decay, tune absorbers and estimate free-field sound levels in Markdown. Mardo 1.2.8+ · API v1 · MIT.

```sh
mardo plugin install mardo.acoustics-audio-room
```

For a local checkout run `mardo plugin install ./acoustics-audio-room` from the repository root.

Put the caret in an `acoustics`, `room` or `spl` fence. Open **View → Command Palette** and search **Acoustics**. Choose **Open Room Acoustics Studio** for a snapshot, or copy the standalone SVG, report, full mode CSV or example. Escape closes the studio. A single matching fence can be run from anywhere in the document.

```acoustics
room 6.4 4.5 2.8
cutoff 220
temperature 21
q 2
walls gypsum
floor wood
ceiling tile
patch back 4 wool
helmholtz .04 .037 .08
panel .12 .003 .032 .012
quarter 125
spl 78 80 74
coherent 74 74
distance 85 1 4
```

This 80.64 m³ room has **131 modes** through 220 Hz. The empty band near 31 Hz breaks Bonello monotonicity. With the specified finishes, midband Eyring RT60 is 0.390 s and the Schroeder frequency is 139 Hz.

![Room modes, Bonello counts, decay curves and treatment results](docs/example.svg)

## Block reference

Use one instruction per line. Spaces, commas and `=` separate fields. Use decimal points, metres, square or cubic metres, hertz, °C and dB SPL. A `#` starts a comment. All three fence names share this grammar.

| Instruction | Meaning |
| --- | --- |
| `room L W H` | Rectangular dimensions. Omit the room for sound or tuning calculations alone. |
| `cutoff 200` · `temperature 20` · `q 1` | Defaults for modal ceiling, dry air temperature and source directivity. |
| `walls gypsum` · `floor wood` · `ceiling plaster` | Default finishes. Override any of `front`, `back`, `left`, `right`, `floor`, `ceiling` individually. |
| `patch left 3 panel` | Replace 3 m² of the left face. Repeat for more patches. Areas must fit. |
| `helmholtz V r length [k]` | Cavity volume, neck radius and physical neck length must all be positive. Use k = 0 to omit end correction. |
| `panel depth r pitch thickness [k]` | Sealed cavity with round holes on a square grid. Use centre spacing for pitch. |
| `quarter 125` | Distance from a rigid wall to the first velocity maximum, c/(4f). |
| `spl 80 80` · `coherent 80 80` | Incoherent energy sum gives 83.010 dB. In-phase pressure sum gives 86.021 dB. |
| `distance 90 1 2` | 90 dB at 1 m gives 83.979 dB at 2 m in a free field. |

Any finish accepts one α or six values from 0 to 1 at **125, 250, 500, 1000, 2000, 4000 Hz**. For instance, `patch back 4 .18 .43 .75 .9 .95 .9` replaces four square metres with measured data. Presets are illustrative. Choose from `concrete`, `brick`, `plaster`, `gypsum`, `glass`, `wood`, `carpet`, `drape`, `panel`, `wool`, `tile`, `rigid` and `anechoic`.

## Reading the results

- The comb enumerates every nonzero nonnegative integer triple through the inclusive cutoff. Degenerate modes count separately. The CSV indices p, q, r refer to L, W, H in input order.
- Bonello checks **nondecreasing counts** in complete base-2 third octaves referenced to 1 kHz. Coincident frequencies also fail in a band with fewer than five modes. The report lists both tests. Gray marks an incomplete terminal band. With fewer than two complete bands the density comparison is N/A.
- In a cube, three axial fundamentals coincide. The next frequency is √2 times higher, so the first band contains only those three modes. Once the fundamental is reached, the cube fails the coincidence test even if that band is incomplete.
- The Bolt screen sorts the dimensions, normalizes the two longest to the shortest and tests `1.1w ≤ l ≤ 4.5w − 4` with both ratios below 3.
- For total area S, volume V and area-weighted mean α, Sabine gives `0.161V/(Sα)`. Norris–Eyring replaces α with `−ln(1−α)`. Fitzroy uses `(0.161V/S²) Σ Sᵢ/[−ln(1−αᵢ)]` over opposing face pairs. Front and back are perpendicular to L. At α = 0 all three times are ∞. At α = 1 Eyring and Fitzroy are zero and Sabine remains finite.
- The mean of 500 Hz and 1 kHz Eyring times gives T for `2000√(T/V)` Hz and the approximate critical distance `0.057√(QV/T)` m. These estimates assume diffuse decay without air loss.
- Tuning uses `c = 331.3√(1 + °C/273.15)` and `f = c/(2π) √[πr²/(V(length + kr))]`. The end correction k defaults to 1.7. A panel uses one cavity cell of volume depth × pitch² per hole.

## Operation and checks

Offline, dependency-free, with no default shortcuts. The only permission is `clipboard`, used to write explicit copies. The editor reads one matching block in Markdown or text and leaves source unchanged. Blocks allow 16,384 UTF-16 units and 96 instructions. The mode search rejects more than 60,000 candidate cells or 12,000 modes with a diagnostic. Lower the cutoff to fit.

From this directory run `npm test` for Node, `npm run bench` for 500 rooms and 50 SVGs, or `node test/verify.mjs` for both working directories, Node and Apple JSC, byte comparisons and offline XML validation. No package install is required.
