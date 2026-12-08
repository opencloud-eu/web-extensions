import { request } from '@playwright/test'
import { getAdminToken } from './getToken'
import config from '../../../playwright.config'

const API_USERS_URL = config.use.baseURL + '/graph/v1.0/users'
const API_GROUPS_URL = config.use.baseURL + '/graph/v1.0/groups'
const adminUsername = process.env.ADMIN_USERNAME ?? 'admin'
const adminPassword = process.env.ADMIN_PASSWORD ?? 'admin'

export async function createUser(username: string, password: string) {
  const adminToken = await getAdminToken(adminUsername, adminPassword)

  const context = await request.newContext()
  const response = await context.post(API_USERS_URL, {
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    data: {
      onPremisesSamAccountName: username,
      displayName: username,
      mail: `${username}@test.com`,
      passwordProfile: { password }
    }
  })

  if (!response.ok()) {
    throw new Error(
      `Failed to create user ${username}: ${response.status()} - ${await response.text()}`
    )
  }

  const data = await response.json()
  return { id: data.id, username, password }
}

export async function createRandomUser() {
  const uniquePrefix = crypto.randomUUID().substring(0, 8)
  return await createUser(`Alice-${uniquePrefix}`, '123')
}

async function createGroup(group: string) {
  const adminToken = await getAdminToken(adminUsername, adminPassword)

  const context = await request.newContext()
  const response = await context.post(API_GROUPS_URL, {
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    data: {
      displayName: group
    }
  })

  if (response.status() === 409) {
    const response = await context.get(`${API_GROUPS_URL}?$search="${group}"`, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json'
      }
    })

    const data = await response.json()
    return { id: data.value[0]?.id, displayName: data.value[0]?.displayName }
  } else if (!response.ok()) {
    throw new Error(
      `Failed to create group ${group}: ${response.status()} - ${await response.text()}`
    )
  }

  const data = await response.json()
  return { id: data.id, displayName: data.displayName }
}

async function addUserToGroup(groupId: string, userId: string) {
  const adminToken = await getAdminToken(adminUsername, adminPassword)
  const context = await request.newContext()
  const response = await context.post(`${API_GROUPS_URL}/${groupId}/members/$ref`, {
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    data: {
      '@odata.id': `${API_USERS_URL}/${userId}`
    }
  })

  if (!response.ok()) {
    throw new Error(
      `Failed to add user ${userId} to group ${groupId}: ${response.status()} - ${await response.text()}`
    )
  }
}

export async function createUserWithGroups(groups: string[], username?: string, password?: string) {
  const user =
    username && password ? await createUser(username, password) : await createRandomUser()

  for (const group of groups) {
    const newGroup = await createGroup(group)
    await addUserToGroup(newGroup.id, user.id)
  }

  return user
}

/** uploads a file into the root of the user's personal space */
export async function uploadFile(
  user: { username: string; password: string },
  name: string,
  content: Buffer
) {
  const context = await request.newContext({
    httpCredentials: { username: user.username, password: user.password, send: 'always' }
  })
  const drives = await context.get(
    `${config.use.baseURL}/graph/v1.0/me/drives?$filter=driveType eq 'personal'`
  )
  if (!drives.ok()) {
    throw new Error(`Failed to look up the personal space of ${user.username}: ${drives.status()}`)
  }
  const driveId = (await drives.json()).value[0].id
  const response = await context.put(
    `${config.use.baseURL}/dav/spaces/${encodeURIComponent(driveId)}/${encodeURIComponent(name)}`,
    { data: content }
  )
  if (!response.ok()) {
    throw new Error(`Failed to upload ${name}: ${response.status()} - ${await response.text()}`)
  }
  await context.dispose()
}
