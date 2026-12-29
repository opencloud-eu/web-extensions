# OpenCloud Photos

Your whole photo library on one timeline. Photos gathers the pictures of every space and share you can access and sorts them by the day they were taken, no matter which folder they live in.

There is no import and no second copy. The files stay where they are, the app reads what the search index of OpenCloud already knows about them.

## Highlights

- 🗓️ **One timeline for everything**: every photo by month and day, newest first, loaded as you scroll.
- 🧭 **Jump through the years**: a rail on the side leads to any month of the library.
- 💭 **Memories**: the photos taken on this day in earlier years, on top of the timeline.
- 🔍 **A lightbox that stays out of the way**: slideshow, zoom up to the original file, motion photos and download.
- 📺 **On the big screen**: with [OpenCloud Cast](https://github.com/dschmidt/opencloud-cast), the lightbox and its slideshow show on a TV.
- 📊 **Statistics**: when you shot the most, with which camera and how.
- 🔗 **Links that lead back**: the day you scrolled to and the open photo are part of the URL.
- ⌨️ **Keyboard all the way**: the timeline, the lightbox and the charts work without a mouse.

## Timeline

The timeline is the entry point of the app. It lists the whole library by month and day, newest first.

- The rail on the side jumps to any month, by mouse, touch or keyboard.
- The current day is part of the URL, so a link or a reload leads back to the same spot.
- The memories on top show photos taken on this day in earlier years. A library with fewer than four of them gets the photos of this month in earlier years instead. A click on one jumps to it in the timeline.

## Lightbox

A click on a photo opens it out of its tile, closing sends it back there, so the place in the timeline stays in view.

- A swipe or a drag slides to the neighboring photo, across months. A swipe down closes.
- The slideshow moves on every five seconds.
- Zooming in loads the original file once the preview runs out of pixels.
- Motion photos play their video.
- Browser Back closes the lightbox, a reload keeps the photo open.

## Casting

With the `cast` app of [OpenCloud Cast](https://github.com/dschmidt/opencloud-cast) installed and a device in reach that shows pictures, the lightbox has a cast button to show the photos on that device, e.g. a TV. The button, its menu and the devices come from that app, the photos app only says which photo to show.

- The device shows the photo the lightbox shows, so the slideshow and every step through the photos happen on both.
- The device gets a preview of the photo in HD. It does not show more than that, and the original would take it seconds to load.
- Closing the lightbox during a slideshow on the device asks first. The device keeps the last photo until the cast ends, in the lightbox or in the header of the timeline.
- The device fetches the photos from the server itself, so it has to reach the server under the address the browser uses.

## Statistics

The statistics page summarizes the library: photos over time, a calendar of each year, cameras, tags and how the photos were shot.

- A click on a month of the chart or on a day of the calendar opens the timeline at that date.
- A click on a camera or a tag opens the timeline narrowed to those photos.

## Keyboard

| Where              | Keys                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| Lightbox           | Left and Right step, Space toggles the slideshow, `+` and `-` zoom, `0` resets the zoom, Escape closes    |
| Month rail         | Up and Down move by a month, Page Up and Page Down by a year, Home and End to the newest and oldest month |
| Chart and calendar | The arrow keys move between months or days with photos, Enter opens the timeline there                    |

## Requirements

- OpenCloud 9.3.0 or later, the app needs Graph Search with aggregations.
- OpenCloud Web 9.0.0 or later.
- The [Tika extractor](https://docs.opencloud.eu/docs/dev/server/services/search/information#tika) in the search service. Photos without a taken date do not show up.
- Tika 4.x for motion photos.
