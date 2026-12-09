import { z } from 'zod'

export const OpenTalkConfigSchema = z.object({
  /**
   * URL of the OpenTalk web frontend that meetings are embedded from. Defaults to the server URL
   * with its first host label replaced by `talk`, e.g. https://talk.example.com for
   * https://cloud.example.com.
   */
  frontendUrl: z.url().optional(),
  /**
   * URL of the OpenTalk controller, whose API the app calls. Defaults to the server URL with its
   * first host label replaced by `talk-controller`, e.g. https://talk-controller.example.com.
   */
  apiUrl: z.url().optional(),
  /** Create a shared OpenCloud folder for every meeting started from a file or folder. */
  sharedFolderForResources: z.boolean().default(true)
})

export type OpenTalkConfig = z.infer<typeof OpenTalkConfigSchema>

export interface OpenTalkUserProfile {
  id: string
  display_name: string
  email?: string
  avatar_url?: string
}

/**
 * An invitee of an event: a registered user, a user of the identity provider who has not used
 * OpenTalk yet (unregistered), or a guest invited by email.
 */
export interface OpenTalkInvitee {
  profile: Partial<OpenTalkUserProfile> & {
    kind?: 'registered' | 'unregistered' | 'email'
    firstname?: string
    lastname?: string
  }
  status: string
}

export interface OpenTalkDateTime {
  datetime: string
  timezone: string
}

export interface OpenTalkEvent {
  id: string
  title: string
  description: string
  room: {
    id: string
    password?: string
    waiting_room: boolean
    e2e_encryption?: boolean
  }
  created_by: OpenTalkUserProfile
  created_at: string
  is_adhoc: boolean
  is_time_independent?: boolean
  starts_at?: OpenTalkDateTime
  ends_at?: OpenTalkDateTime
  invitees: OpenTalkInvitee[]
  invite_status: string
  can_edit: boolean
  shared_folder?: OpenTalkSharedFolder
}

/** A file a meeting produced: the PDF of its notes or whiteboard, a report, a recording. */
export interface OpenTalkAsset {
  id: string
  filename: string
  /** the module that made it, e.g. meeting_notes */
  namespace?: string
  kind?: string
  created_at: string
  size: number
}

export interface OpenTalkSharedFolderAccess {
  url: string
  password: string
}

export interface OpenTalkSharedFolder {
  read: OpenTalkSharedFolderAccess
  read_write?: OpenTalkSharedFolderAccess
}

export interface NewMeeting {
  title: string
  description?: string
  waitingRoom?: boolean
  sharedFolder?: boolean
}

/** A meeting that runs in the call window of OpenCloud Web. */
export interface ActiveCall {
  roomId: string
  eventId?: string
  title: string
}

export type OpenTalkUserSearchResult =
  | (OpenTalkUserProfile & { kind: 'registered' })
  | {
      kind: 'unregistered'
      email: string
      firstname: string
      lastname: string
      avatar_url?: string
    }
