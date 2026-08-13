# My Life Tour

A personal concert archive and tour-merch designer, built as a single self-contained HTML file.

## Features
- Log every show you've attended: artist, date, venue, city, attendance, sold-out status, ticket image, and setlist
- **Search tab**: look up a show you can't remember the date for, across setlist.fm, Pollstar, Songkick, Bandsintown, Concert Archives, Wikipedia, and (for The Doors) MildEquator — including a best-effort ticket-image match
- **Tour Merch tab**: generate a shirt, poster, or ticket-collage design from your archive, in multiple colorways, downloadable as SVG

## Running it
Just open `my-life-tour.html` in any modern browser. No build step, no server required.

## Notes
- Personal data is stored via the in-browser storage API when run inside Claude.ai artifacts. Outside that environment, you'll need to adapt the storage layer (e.g. to `localStorage` or a backend) for data to persist.
- The show-lookup feature calls the Anthropic API with web search enabled. Outside of Claude.ai's artifact sandbox, this call will need your own API key wired in — do not commit that key to this repo (see `.gitignore`).
