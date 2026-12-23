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

Songs go under `tracks`, and each can have its own photo:

    { "title": "...", "year": "...", "note": "...", "src": "/music/file.mp3",
      "photo": "/art/photo.jpg", "photoAlt": "What the photo shows", "photoCaption": "..." }

- Each song becomes a record on the music room wall. They play in order, or pick one.
- While a song plays, its photo and name are shown above the record player.
- A song without a photo shows just its name.

### Preparing pictures

This repository is public, and anything pushed stays in its history even if deleted later.
Only add resized copies with location data removed. Put originals in `originals/`, which git
ignores, then (needs `brew install imagemagick exiftool`):

    magick mogrify -path public/art -auto-orient -resize '2000x2000>' -quality 88 -format jpg originals/*
    exiftool -all= --icc_profile:all -overwrite_original public/art
    exiftool -r -if '$GPSLatitude' -filename public/art

The second line removes location, camera and other metadata but keeps the color profile.
The last line lists any file that still has a location; it should name none.

## Where things are

- `src/gallery/plan.js`: room sizes, furniture, where work hangs, where you can walk
- `src/gallery/room.js`: builds the rooms
- `src/gallery/light.js`: lighting, worked out once at load
- `src/gallery/controls.js`, `sound.js`: walking, and music that carries through the doorway
- `src/gallery/songs.js`: the records, and the photo and name of the current song
- `src/gallery/placeholders.js`: the stand-in art and sound
