# Imported building packs

The website uses 23 buildings compiled from the user-supplied archives:

- `low-poly-business-buildings-pack.zip`: Restaurant, Pizza (with its tables, light and board), Burger and Cafe serve meals. Shop, Shopping Center and Cinema are non-ordering facilities.
- `low-poly-accommodations-buildings.zip`: all ten accommodation buildings are delivery destinations.
- `low-poly-public-buildings-pack.zip`: Pharmacy, Police, City Hall, Hospital, Gas Station and School are non-ordering facilities.

The archives' `Collider` objects are excluded. Building pivots are centred on their footprints and placed at ground height; scale is uniform, preserving the source proportions. Polygon contours are triangulated, original normals are retained, and the atlas's palette colours are baked into indexed geometry. This avoids runtime texture/OBJ network loading and supports opening `index.html` locally.

`building-assets.js` is the generated runtime asset library. The three supplied texture atlases are retained here. Rebuild it with:

```sh
python3 scripts/import-building-packs.py /path/to/the/three/archives
```

The importer needs Pillow. The procedural bridge remains because these packs do not contain bridge models. Building selection, the editor thumbnails and historical artwork refresh all use the same imported-model catalog.

The runtime now applies the approved mint/ivory/peach/blue palette through `art-style.js`, with baked stepped face shading, model-local pixel grain and blue-grey geometry outlines. The original packed palette data remains intact, so this art direction can be changed without reimporting the OBJ files. The map uses procedural stone paving, mint grass and water shaders at native display resolution; it does not use a whole-screen pixelation filter. Live scenes and regenerated historical previews share these materials and the wooden bridge catalog.
