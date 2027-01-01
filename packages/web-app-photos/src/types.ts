import type { SearchResource } from '@opencloud-eu/web-client'
import type { MotionPhoto } from '@opencloud-eu/web-client/graph/generated'

// the search request and response shapes come from the generated graph client
import type { MetricDefinition } from '@opencloud-eu/web-client/graph/generated'

export type MetricKind = MetricDefinition['kind']

export type {
  AggregationOption,
  SearchAggregation,
  SearchBucket,
  SearchHit,
  SearchHitsContainer,
  SearchRequest
} from '@opencloud-eu/web-client/graph/generated'

/** Photos taken around the same date, n years ago */
export interface MemoryGroup {
  yearsAgo: number
  year: number
  photos: Photo[]
}

/** A photo of the library */
export interface Photo {
  id: string
  name: string
  takenDateTime: string
  fNumber?: number
  iso?: number
  width?: number
  height?: number
  /** the hit as a resource, it knows where the photo lives (path, drive, share) */
  resource: SearchResource
  thumbnailUrl?: string
  size?: number
  motionPhoto?: MotionPhoto
}

export interface LibraryStats {
  totalPhotos: number
  totalBytes?: number
  cameraCount?: number
  videoCount?: number
}
