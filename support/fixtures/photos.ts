/**
 * Synthetic photos for the e2e tests: small gradient JPEGs that get the EXIF
 * data a test needs, so a library with any dates and cameras can be made up
 * without real photos.
 */

// plain color gradients, made with ImageMagick
const GRADIENTS = {
  /** 160 x 120 */
  sunset:
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAB4AKADASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAAMF/8QAFhABAQEAAAAAAAAAAAAAAAAAABIR/8QAFwEBAQEBAAAAAAAAAAAAAAAAAAIDBf/EABURAQEAAAAAAAAAAAAAAAAAAAAR/9oADAMBAAIRAxEAPwDf01KinLjr1XTUqKIVXTUqKIVXTUqKIVXTUqKIVXTUqKIVXTUqKIVXTUqKIVXTUqKIVXTUqKIVOikqKaRNVopKiiFVopKiiFVopKiiFVopKiiFVopKiiFVopKiiFVopKiiFVopKiiFVopKiiFT01PTWsRVNNT00hVNNT00hVNNT00hVNNT00hVNNT00hVNNT00hVNNT00hVNNT00hVNNT00hUqKToppE1Sik6KIVSik6KIVSik6KIVSik6KIVSik6KIVSik6KIVSik6KIVSik6KIVSik6KIVKik9NaxNUopPTSFUopPTSFUopPTSFUopPTSFUopPTSFUopPTSFUopPTSFUopPTSFUopPTSFS01OimsRVNNToohVNNToohVNNToohVNNToohVNNToohVNNToohVNNToohVNNToohVNNToohU6KSoppE1WikqKIVWikqKIVWikqKIVWikqKIVWikqKIVWikqKIVWikqKIVWikqKIVWikqKIVPTQaRJpoEDTQIGmgQNNAgaaBA00CBpoEDTQIGmgQf//Z',
  /** 160 x 120 */
  haze: '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAB4AKADASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAAMF/8QAFhABAQEAAAAAAAAAAAAAAAAAABIR/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAME/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8A3aKSopdnVopKigVopKigVopKigVopKigVopKigVopKigVopKigVopKigVopKigSopOigUopOigUopOigUopOigUopOigUopOigUopOigUopOigUopOigUopOigSopPTQUopPTQUopPTQUopPTQUopPTQUopPTQUopPTQUopPTQUopPTQUopPTQSopLTQVopLTQVopLTQVopLTQVopLTQVopLTQVopLTQVopLTQVopLTQVopLTQTopLTQVopLTQVopLTQVopLTQVopLTQVopLTQVopLTQVopLTQVopLTQVopLTQSopOigUopOigUopOigUopOigUopOigUopOigUopOigUopOigUopOigUopOigSopKigVopKigVopKigVopKigVopKigVopKigVopKigVopKigVopKigVopKigTooAKKACigAooAKKACigAooAKKACigAooAf//Z',
  /** 160 x 120 */
  forest:
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAB4AKADASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAAMF/8QAFRABAQAAAAAAAAAAAAAAAAAAABL/xAAYAQEBAQEBAAAAAAAAAAAAAAAAAQIDBP/EABURAQEAAAAAAAAAAAAAAAAAAAAR/9oADAMBAAIRAxEAPwDfopKingcVaKSooFaKSooFaKSooFaKSooFaKSooFaKSooFaKSooFaKSooFaKSooEaKSopoVopKigVopKigVopKigVopKigVopKigVopKigVopKigVopKigVopKigSopKimkVopKigVopKigVopKigVopKigVopKigVopKigVopKigVopKigVopKigSopGilgtRSNFEFqKRoogtRSNFEFqKRoogtRSNFEFqKRoogtRSNFEFqKRoogtRSNFEEqKSopqIrRSVFEFaKSoogrRSVFEFaKSoogrRSVFEFaKSoogrRSVFEFaKSoogrRSVFEEqKRopoWopGigWopGigWopGigWopGigWopGigWopGigWopGigWopGigWopGigSopKilRWikqKBWikqKBWikqKBWikqKBWikqKBWikqKBWikqKBWikqKBWikqKBKigaCigAooAKKACigAooAKKACigAooAKKAH/2Q==',
  /** 120 x 160, portrait */
  lake: '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCACgAHgDASIAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAMCBf/EABUQAQEAAAAAAAAAAAAAAAAAAAAR/8QAFwEBAQEBAAAAAAAAAAAAAAAAAAEEBf/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AO5SsUrW5bdKxSg3SsUoN0rFKDdKxSg3SsUoN0rFKDdGKAnSp0oqlKnSgpSp0oKUqdKClKnSgpSp0oKUqdKClE6AxSp0oKUqdKClKnSgpSp0oKUqdKClKnSgpSp0oKUToCdKnSiqUqdKClKnSgpSp0oKUqdKClKnSgpSp0oKUToDFKnSgpSp0oKUqdKClKnSgpSp0oKUqdKClKnSgpROgJ0qdKKpSp0oKUqdKClKnSgpSp0oKUqdKClKnSgpROgMUqdKKpSp0oKUqdKClKnSgpSp0oKUqdKClKnSgpROgJ0qdKKpSp0oKUqdKClKnSgpSp0oKUqdKClKnSgpROgJ0rFKDdKxSg3SsUoN0rFKDdKxSg3SsUoN0rFKDdGKAnSp0oqlKnSgpSp0oKUqdKClKnSgpSp0oKUqdKClE6A//9k=',
  /** 160 x 120 */
  dune: '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAB4AKADASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAAMG/8QAFRABAQAAAAAAAAAAAAAAAAAAABL/xAAYAQEBAQEBAAAAAAAAAAAAAAAAAQIEBf/EABURAQEAAAAAAAAAAAAAAAAAAAAR/9oADAMBAAIRAxEAPwDV0UlRTxXarRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFAlRSVFNIrRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFAlRSVFLBWikqKIK0UlRRBWikqKIK0UlRRBWikqKIK0UlRRBWikqKIK0UlRRBWikqKIJUUlRTQrRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFAnRSVFLBWikqKIK0UlRRBWikqKIK0UlRRBWikqKIK0UlRRBWikqKIK0UlRRBWikqKIJUUlRTSK0UlRQK0UlRQK0UlRQK0UlRQK0UlRQK0UlRQK0UlRQK0UlRQK0UlRQJUUlRSitFJUUCtFJUUCtFJUUCtFJUUCtFJUUCtFJUUCtFJUUCtFJUUCtFJUUCVFAoUUAFFABRQAUUAFFABRQAUUAFFABRQA//2Q==',
  /** 240 x 100, panorama */
  dusk: '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCABkAPADASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAAME/8QAFxABAQEBAAAAAAAAAAAAAAAAABIBEf/EABcBAQEBAQAAAAAAAAAAAAAAAAABAwT/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwDdRSVFO1grRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFArRSVFAjRSNFIq1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UCFFI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UCVFI0UKtRSNFAtRSNFAtRSNFAtRSNFAtRSNFAtRSNFAtRSNFAtRSNFAtRSNFAtRSNFAtRSNFAtRSNFAtRSNFAtRSNFAjRSNFIq1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UCNFI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UC1FI0UCPdO6Ap3TugB3TugB3TugB3TugB3TugB3TugB3TugB3TugB3TugB3TugB3TugB3TugB3TugB3TugD/2Q=='
}

export type Gradient = keyof typeof GRADIENTS

export interface SyntheticPhoto {
  /** the moment the photo was taken, the camera's local time */
  taken: Date
  gradient?: Gradient
  camera?: string
  fNumber?: number
  iso?: number
  focalLength?: number
}

const TYPE_ASCII = 2
const TYPE_SHORT = 3
const TYPE_LONG = 4
const TYPE_RATIONAL = 5

const TAG_MAKE = 0x010f
const TAG_MODEL = 0x0110
const TAG_EXIF_IFD = 0x8769
const TAG_F_NUMBER = 0x829d
const TAG_ISO = 0x8827
const TAG_DATE_TIME_ORIGINAL = 0x9003
const TAG_FOCAL_LENGTH = 0x920a

const TIFF_HEADER_LENGTH = 8
const START_OF_IMAGE_LENGTH = 2

interface Entry {
  tag: number
  type: number
  count: number
  /** the value itself, longer than 4 bytes it moves behind the directory */
  data: Buffer
}

function ascii(tag: number, text: string): Entry {
  const data = Buffer.from(`${text}\0`, 'ascii')
  return { tag, type: TYPE_ASCII, count: data.length, data }
}

function short(tag: number, value: number): Entry {
  const data = Buffer.alloc(2)
  data.writeUInt16LE(value)
  return { tag, type: TYPE_SHORT, count: 1, data }
}

function long(tag: number, value: number): Entry {
  const data = Buffer.alloc(4)
  data.writeUInt32LE(value)
  return { tag, type: TYPE_LONG, count: 1, data }
}

function rational(tag: number, value: number): Entry {
  const data = Buffer.alloc(8)
  data.writeUInt32LE(Math.round(value * 100), 0)
  data.writeUInt32LE(100, 4)
  return { tag, type: TYPE_RATIONAL, count: 1, data }
}

/** a TIFF image file directory at the given offset, entries sorted by tag */
function directory(entries: Entry[], offset: number): Buffer {
  const sorted = [...entries].sort((a, b) => a.tag - b.tag)
  const head = Buffer.alloc(2 + sorted.length * 12 + 4)
  head.writeUInt16LE(sorted.length, 0)
  const overflow: Buffer[] = []
  let overflowOffset = offset + head.length
  sorted.forEach((entry, index) => {
    const at = 2 + index * 12
    head.writeUInt16LE(entry.tag, at)
    head.writeUInt16LE(entry.type, at + 2)
    head.writeUInt32LE(entry.count, at + 4)
    if (entry.data.length <= 4) {
      entry.data.copy(head, at + 8)
      return
    }
    head.writeUInt32LE(overflowOffset, at + 8)
    // values start on even offsets
    const padded = entry.data.length % 2 ? Buffer.concat([entry.data, Buffer.alloc(1)]) : entry.data
    overflow.push(padded)
    overflowOffset += padded.length
  })
  return Buffer.concat([head, ...overflow])
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** "YYYY:MM:DD HH:MM:SS", the EXIF notation of a local time */
function exifDateTime(date: Date): string {
  const day = `${date.getFullYear()}:${pad(date.getMonth() + 1)}:${pad(date.getDate())}`
  return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function exifSegment(photo: SyntheticPhoto): Buffer {
  const exifEntries = [
    ascii(TAG_DATE_TIME_ORIGINAL, exifDateTime(photo.taken)),
    ...(photo.fNumber ? [rational(TAG_F_NUMBER, photo.fNumber)] : []),
    ...(photo.iso ? [short(TAG_ISO, photo.iso)] : []),
    ...(photo.focalLength ? [rational(TAG_FOCAL_LENGTH, photo.focalLength)] : [])
  ]
  const cameraEntries = photo.camera
    ? [ascii(TAG_MAKE, 'Synthetic'), ascii(TAG_MODEL, photo.camera)]
    : []
  // the first pass only measures, the pointer to the EXIF directory depends on it
  const measured = directory([...cameraEntries, long(TAG_EXIF_IFD, 0)], TIFF_HEADER_LENGTH)
  const exifOffset = TIFF_HEADER_LENGTH + measured.length
  const main = directory([...cameraEntries, long(TAG_EXIF_IFD, exifOffset)], TIFF_HEADER_LENGTH)
  const exif = directory(exifEntries, exifOffset)

  const tiffHeader = Buffer.from([0x49, 0x49, 0x2a, 0x00, TIFF_HEADER_LENGTH, 0x00, 0x00, 0x00])
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'ascii'), tiffHeader, main, exif])
  const marker = Buffer.alloc(4)
  marker.writeUInt16BE(0xffe1, 0)
  marker.writeUInt16BE(payload.length + 2, 2)
  return Buffer.concat([marker, payload])
}

/** a JPEG with the EXIF data of the photo */
export function syntheticPhoto(photo: SyntheticPhoto): Buffer {
  const jpeg = Buffer.from(GRADIENTS[photo.gradient ?? 'sunset'], 'base64')
  return Buffer.concat([
    jpeg.subarray(0, START_OF_IMAGE_LENGTH),
    exifSegment(photo),
    jpeg.subarray(START_OF_IMAGE_LENGTH)
  ])
}
