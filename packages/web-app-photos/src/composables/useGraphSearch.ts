import { useClientService } from '@opencloud-eu/web-pkg'
import { buildSearchResource } from '@opencloud-eu/web-client'
import { displaySize } from '../helpers'
import { Photo, SearchHit, SearchHitsContainer, SearchRequest } from '../types'

/** a search request of the spec, always over driveItems */
export type PhotoSearchRequest = Omit<SearchRequest, 'entityTypes'>

export function useGraphSearch() {
  const clientService = useClientService()

  /** without a size the request only counts and aggregates */
  async function search(request: PhotoSearchRequest): Promise<SearchHitsContainer> {
    const response = await clientService.graphAuthenticated.search.query(
      { entityTypes: ['driveItem'], size: 0, ...request },
      {},
      { signal: AbortSignal.timeout(30000) }
    )
    // one container per queried entity type, so the only one for driveItem
    return response?.hitsContainers?.[0] ?? {}
  }

  /** null for a hit the app cannot place, it needs an id, a name and a taken date */
  function hitToPhoto(hit: SearchHit): Photo | null {
    const resource = hit.resource
    if (!resource?.id || !resource.name || !resource.photo?.takenDateTime) {
      return null
    }
    return {
      id: resource.id,
      name: resource.name,
      takenDateTime: resource.photo.takenDateTime,
      fNumber: resource.photo.fNumber,
      iso: resource.photo.iso,
      ...displaySize(resource.image?.width, resource.image?.height, resource.photo.orientation),
      resource: buildSearchResource(hit),
      size: resource.size,
      motionPhoto: resource['@libre.graph.motionPhoto']
    }
  }

  return { search, hitToPhoto }
}
