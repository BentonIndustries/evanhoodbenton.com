# evanhoodbenton.com

A front page, a walkable 3D gallery of Evan's work, and the same work on one plain page.

    npm install
    npm run dev       # work on it locally
    npm run build     # writes the site to dist/

Needs Node 20.19+ or 22.12+.

## Adding work

Everything shown comes from `src/collection.json`. Put files in `public/art/` and `public/music/`, then fill in an entry:

    { "title": "...", "year": "...", "medium": "...", "note": "...",
      "src": "/art/file.jpg", "alt": "What the picture shows" }

- Works are hung in order and spaced automatically. Any shape is fine.
- `"place": "feature"` puts a work on the far wall; `"place": "music"` puts it in the music room.
- `"size": 1.3` makes a work larger, `"frame": "none"` leaves out the white mat.
- An entry with an empty `src` shows a generated stand-in.
- Tracks are `{ "title", "year", "note", "src": "/music/file.mp3" }`, played in order.

This repository is public. Only add resized copies (about 2000 px on the long side) with
location data removed, for example: `magick in.jpg -auto-orient -resize 2000x2000\> -strip out.jpg`

## Where things are

- `src/gallery/plan.js`: room sizes, furniture, where work hangs, where you can walk
- `src/gallery/room.js`: builds the rooms
- `src/gallery/light.js`: lighting, worked out once at load
- `src/gallery/controls.js`, `sound.js`: walking, and music that carries through the doorway
- `src/gallery/placeholders.js`: the stand-in art and sound
