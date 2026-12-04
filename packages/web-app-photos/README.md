# OpenCloud Photos

OpenCloud Photos shows the photos of all spaces and shares a user can access, built on the Graph Search API and its aggregations.

## Timeline

The timeline is the entry point of the app. It lists the whole library by month and day, newest first.

- A scrubber on the side jumps to any month.
- A click on a photo opens the lightbox, with a slideshow, zoom up to the original file and playback of motion photos.
- The current day and the open photo are part of the URL, so a link leads back to the same spot.
- "Do you remember?" on top shows photos taken on this day in earlier years. A click on one jumps to it in the timeline.

## Statistics

The statistics page summarizes the library: photos over time, cameras, places, tags and how the photos were shot. A click on a month, a camera, a place or a tag opens the timeline narrowed to those photos.

## Requirements

- The Graph Search API with aggregations.
- The [Tika extractor](https://docs.opencloud.eu/docs/dev/server/services/search/information#tika) in the search service, it extracts the EXIF data (taken date, camera, location) the app builds on. Photos without a taken date do not show up in the timeline.

## Known limitations

- Places are named from a short built-in list, any other place shows its coordinates.
