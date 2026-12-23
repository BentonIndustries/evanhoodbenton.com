# evanhoodbenton.com

A walkable 3D gallery of Evan's work, with everything also on one plain page (`#list`).
If the gallery can't open, visitors get a simple page with his name and links (`#links`),
which is also in `index.html` itself, so it shows without JavaScript.

    npm install
    npm run dev       # work on it locally
    npm run build     # writes the site to dist/

Needs Node 20.19+ or 22.12+.

## Publishing

Push to `main`. `.github/workflows/publish.yml` builds the site and puts it on the `gh-pages`
branch, which GitHub Pages serves at evanhoodbenton.com. Don't edit `gh-pages` by hand.

## Adding work

Everything shown comes from `src/collection.json`. Put files in
`public/art/`, `public/photos/` and `public/music/`, then add an entry under `works`:

    { "title": "...", "year": "...", "medium": "...", "note": "...",
      "src": "/art/file.jpg", "alt": "What the picture shows" }

- `"place"` is the room: `"art"`, `"photos"`, `"childhood"` or `"music"`.
- Works hang in the order listed, clockwise from the left of the entrance, spaced automatically.
  Any shape is fine. If a wall gets crowded they shrink a little; to make a room bigger,
  change its numbers in `src/gallery/plan.js`.
- `"feature": true` gives a work the wall you see first (one each in art and photos).
- `title`, `year`, `medium` and `note` are all optional.
- `"size": 1.3` makes a work larger, `"frame": "none"` leaves out the white mat.
- An entry with an empty `src` shows a generated stand-in.

Songs go under `tracks`, and each can have its own photo:

    { "title": "...", "year": "...", "note": "...", "src": "/music/file.mp3",
      "photo": "/photos/photo.jpg", "photoAlt": "What the photo shows", "photoCaption": "..." }

- Each song becomes a record on the music room wall. They play in order, or pick one.
- While a song plays, its photo and name are shown above the record player.
- A song without a photo shows just its name.
- `"volume"` evens out songs recorded at different levels: 1 leaves one as it is, 0.5 halves it.

### Preparing pictures

This repository is public, and anything pushed stays in its history even if deleted later.
Only add resized copies with location data removed. Put originals in `originals/`, which git
ignores, then (needs `brew install imagemagick exiftool`):

    magick mogrify -path public/art -auto-orient -resize '2000x2000>' -quality 88 -format jpg originals/*   # or public/photos
    exiftool -all= --icc_profile:all -overwrite_original public/art
    exiftool -r -if '$GPSLatitude' -filename public/art

The second line removes location, camera and other metadata but keeps the color profile.
The last line lists any file that still has a location; it should name none.

## Where things are

- `src/gallery/plan.js`: room sizes, doorways, furniture, where work hangs, finding a way around
- `src/gallery/room.js`: builds the rooms
- `src/gallery/light.js`: lighting, worked out once at load
- `src/gallery/controls.js`, `sound.js`: walking, and music that carries through the doorway
- `src/gallery/signs.js`: the link signs
- `src/gallery/songs.js`: the records, and the photo and name of the current song
- `src/gallery/placeholders.js`: the stand-in art and sound
