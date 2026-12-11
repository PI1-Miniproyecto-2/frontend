export interface WebRTCParticipant {
  peerId: string
  uid: string
  cameraEnabled: boolean
  micEnabled: boolean
}

export interface WebRTCRoomPayload {
  roomId: string
}

export interface WebRTCDescriptionPayload
  extends WebRTCRoomPayload {
  targetPeerId: string
  description: RTCSessionDescriptionInit
}

export interface WebRTCCandidatePayload
  extends WebRTCRoomPayload {
  targetPeerId: string
  candidate: RTCIceCandidateInit
}

export interface WebRTCMediaStatePayload
  extends WebRTCRoomPayload {
  cameraEnabled: boolean
  micEnabled: boolean
}

export interface WebRTCParticipantsPayload
  extends WebRTCRoomPayload {
  participants: WebRTCParticipant[]
}

export interface WebRTCParticipantJoinedPayload
  extends WebRTCRoomPayload {
  participant: WebRTCParticipant
}

export interface WebRTCParticipantLeftPayload
  extends WebRTCRoomPayload {
  peerId: string
}

export interface WebRTCIncomingDescription
  extends WebRTCRoomPayload {
  fromPeerId: string
  fromUid: string
  description: RTCSessionDescriptionInit
}

export interface WebRTCIncomingCandidate
  extends WebRTCRoomPayload {
  fromPeerId: string
  fromUid: string
  candidate: RTCIceCandidateInit
}

export interface WebRTCIncomingMediaState
  extends WebRTCMediaStatePayload {
  peerId: string
  uid: string
}

export interface WebRTCError {
  roomId?: string
  code: string
  message: string
}

export interface WebRTCJoinData {
  roomId: string
  iceServers?: RTCIceServer[]
}

export type WebRTCAck =
  | {
      ok: true
      data: WebRTCJoinData
    }
  | {
      ok: false
      error: WebRTCError
    }

export type WebRTCStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'error'
  | 'disconnected'

export interface WebRTCPresentation {
  shareId: string
  peerId: string
  uid: string
}

export interface WebRTCScreenShareStartPayload {
  roomId: string
}

export interface WebRTCScreenShareStopPayload {
  roomId: string
  shareId: string
}

export interface WebRTCScreenShareStatePayload {
  roomId: string
  presentation: WebRTCPresentation | null
}

export interface WebRTCIceConfigData {
  roomId: string
  iceServers: RTCIceServer[]
  expiresAt: number | null
}

export type WebRTCScreenShareAck =
  | {
      ok: true
      data: WebRTCScreenShareStatePayload
    }
  | {
      ok: false
      error: WebRTCError
    }

export type WebRTCIceConfigAck =
  | {
      ok: true
      data: WebRTCIceConfigData
    }
  | {
      ok: false
      error: WebRTCError
    }

export type EstadoPresentacion =
  | 'inactiva'
  | 'solicitando'
  | 'presentando'
  | 'deteniendo'
  | 'error'
