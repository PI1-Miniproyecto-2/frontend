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