# Adding Your Architectural Designs to Her City

Every property (plot) in the city is controlled by a single file:

`data/city-plots.json`

That means you can design buildings in **any software you like** — Rhino, Revit, SketchUp, AutoCAD, Blender, Archicad, Enscape, Twinmotion, or even hand-drawn scans — and publish them straight to the city with `git push`.

## How to add a building to an empty lot

1. **Pick an open lot** in the city (toggle **Plot IDs** on the map or click any empty lot to see its ID, like `A3`, `C4`, or `D1`).
2. **Export your render** as a `.png` or `.jpg` (transparent background PNG looks best on the isometric lot!) and place it here:
   ```
   designs/A3/render.png
   ```
3. **Update that plot** in `data/city-plots.json`:
   ```json
   {
     "id": "A3",
     "gx": 6, "gy": 1, "w": 2, "h": 2,
     "status": "built",
     "style": "custom",
     "title": "Sunlit Courtyard Gallery",
     "date": "2027-01",
     "software": "Rhino + V-Ray",
     "category": "Cultural",
     "description": "A gallery organized around natural zenithal light.",
     "image": "designs/A3/render.png",
     "history": [
       { "date": "2027-01", "note": "First render published to Lot A3" }
     ]
   }
   ```
4. **Commit and push**:
   ```bash
   git add .
   git commit -m "Build Sunlit Courtyard Gallery on plot A3"
   git push
   ```

## Status options
- `"empty"` — open grassy zoned lot awaiting a design
- `"in-progress"` — active construction site (shows foundation, crane/framing marker, and progress status)
- `"built"` — completed design (renders either your custom `image` or a built-in architectural `style`: `"cabin"`, `"courtyard"`, `"pavilion"`, `"tower"`, `"modern"`)
