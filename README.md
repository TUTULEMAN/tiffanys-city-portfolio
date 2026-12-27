# Tiffany's City

An interactive 3D architecture portfolio designed as an expanding coastal city. Explore properties across commercial, civic, residential, and beach districts, inspect each building's field notebook and white CAD drawings, and step inside furnished 1st-person and 3rd-person interior tours.

## Running Locally

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080` in your browser.

## Adding New Designs via `git push`

1. Export a render image to `designs/<PLOT_ID>/render.png`.
2. Update the matching plot entry in `data/city-plots.json` (`status: "built"`, `title`, `buildingType`, `software`, `inspiration`, `materials`, `history`).
3. Commit and push to `main`.

## Structure

- `index.html`, `styles.css`: Layout, typography (`Newsreader`, `Instrument Sans`, `IBM Plex Mono`, `Caveat`), field notebook, white CAD overlay, interior tour bar, and live market ledger.
- `app.js`: Three.js scene, stylized 3D cloud intro, district navigation, collision-free spiral camera, guide figure, and interior tour loop.
- `js/buildings.js`: Modular procedural 3D architecture with recessed mullion glazing and zero Z-fighting.
- `js/interior.js`: Property guide figure and furnished 3D interior room generator.
- `blueprints.js`: White modern CAD SVG generator (`Floor Plan`, `Elevation`, `Section`).
- `data/city-plots.json`: Masterplot grid and project metadata.
- `vendor/`: Locally vendored Three.js `r147` and `OrbitControls`.
- `AI_HARNESS_SANDBOX_IDEA.md`: Expanded blueprint for evolving the city into a global non-generative AI harness sandbox toward AGI (Parents, School, Doctor, Skill Market, Homes, Courthouse, Library, Museum of Failed Ideas, Factory, Power Grid/Central Bank, Observatory, Playground, Post Office, Town Hall, City Planner, Embassy).
