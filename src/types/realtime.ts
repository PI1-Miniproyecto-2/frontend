
export interface Message {
  id: string
  roomId: string
  authorUid: string
  content: string
  createdAt: string
}

export interface ChatHistoryRequest {
  roomId: string
  limit?: number
  before?: string
}

export interface ChatHistoryPage {
  roomId: string
  messages: Message[]
  hasMore: boolean
  nextCursor: string | null
}

export function compararMensajes(a: Message, b: Message) {
  return Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
    (a.id < b.id ? -1 : Number(a.id > b.id))
}

export const LIMITE_MENSAJE = 2000

export const erroresRealtime = {
  INVALID_ROOM: 'La sala ya no está disponible.',
  FORBIDDEN: 'Ya no tienes acceso a esta sala.',
  NOT_JOINED: 'Se interrumpió tu ingreso a la sala.',
  INVALID_HISTORY_LIMIT: 'No pudimos consultar esta página del historial.',
  INVALID_HISTORY_CURSOR: 'No pudimos continuar desde esta página del historial.',
  HISTORY_ERROR: 'No pudimos consultar el historial.',
  INVALID_MESSAGE: 'Escribe un mensaje de 1 a 2000 unidades de texto.',
  INTERNAL_ERROR: 'No pudimos completar la operación en la sala.',
  PERSISTENCE_ERROR: 'No pudimos guardar tu mensaje. Inténtalo nuevamente.',
  UNAUTHENTICATED: 'No pudimos verificar tu sesión. Vuelve a iniciar sesión.',
}

export type CodigoRealtime = keyof typeof erroresRealtime

type SalaPayload = {
  roomId: string
}

type Respuesta = (resultado: unknown) => void

export interface EventosCliente {
  'room:join': (
    payload: SalaPayload,
    ack: Respuesta
  ) => void

  'room:leave': (
    payload: SalaPayload,
    ack: Respuesta
  ) => void

  'chat:history': (
    payload: ChatHistoryRequest,
    ack: Respuesta
  ) => void

  'chat:send': (
    payload: SalaPayload & { content: string },
    ack: Respuesta
  ) => void

  // Configuración ICE y TURN
  'webrtc:ice-config': (
    payload: SalaPayload,
    ack: Respuesta
  ) => void

  // Ingreso multimedia
  'webrtc:join': (
    payload: SalaPayload,
    ack: Respuesta
  ) => void

  // Salida multimedia
  'webrtc:leave': (
    payload: SalaPayload,
    ack?: Respuesta
  ) => void

  // Negociación WebRTC
  'webrtc:offer': (
    payload: SalaPayload & {
      targetPeerId: string
      description: RTCSessionDescriptionInit
    },
    ack?: Respuesta
  ) => void

  'webrtc:answer': (
    payload: SalaPayload & {
      targetPeerId: string
      description: RTCSessionDescriptionInit
    },
    ack?: Respuesta
  ) => void

  'webrtc:ice-candidate': (
    payload: SalaPayload & {
      targetPeerId: string
      candidate: RTCIceCandidateInit
    },
    ack?: Respuesta
  ) => void

  // US-13: Controles de cámara y micrófono
  'webrtc:media-state': (
    payload: SalaPayload & {
      cameraEnabled: boolean
      micEnabled: boolean
    },
    ack?: Respuesta
  ) => void

  // US-14: Iniciar pantalla compartida
  'webrtc:screen-share:start': (
    payload: SalaPayload,
    ack: Respuesta
  ) => void

  // US-14: Detener pantalla compartida
  'webrtc:screen-share:stop': (
    payload: SalaPayload & {
      shareId: string
    },
    ack: Respuesta
  ) => void
}

export interface EventosServidor {
  'room:users': (payload: unknown) => void
  'chat:message': (payload: unknown) => void
  'room:error': (payload: unknown) => void
  'room:updated': (payload: unknown) => void
  'room:deleted': (payload: unknown) => void

  // Participantes multimedia
  'webrtc:participants': (payload: unknown) => void
  'webrtc:participant-joined': (payload: unknown) => void
  'webrtc:participant-left': (payload: unknown) => void

  // Negociación WebRTC
  'webrtc:offer': (payload: unknown) => void
  'webrtc:answer': (payload: unknown) => void
  'webrtc:ice-candidate': (payload: unknown) => void

  // US-13: Estados de audio y cámara
  'webrtc:media-state': (payload: unknown) => void

  // Errores multimedia
  'webrtc:error': (payload: unknown) => void

  // US-14: Estado de pantalla compartida
  'webrtc:screen-share:state': (payload: unknown) => void
}

export function esObjeto(
  valor: unknown
): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null
}

export function esDeSala(
  valor: unknown,
  roomId: string
): valor is Record<string, unknown> {
  return esObjeto(valor) && valor.roomId === roomId
}

export function esMensaje(
  valor: unknown,
  roomId: string
): valor is Message {
  return esDeSala(valor, roomId) &&
    typeof valor.id === 'string' &&
    Boolean(valor.id.trim()) &&
    typeof valor.authorUid === 'string' &&
    Boolean(valor.authorUid.trim()) &&
    typeof valor.content === 'string' &&
    Boolean(valor.content.trim()) &&
    valor.content.length <= LIMITE_MENSAJE &&
    typeof valor.createdAt === 'string' &&
    Number.isFinite(Date.parse(valor.createdAt))
}

export function codigoRealtime(
  valor: unknown
): CodigoRealtime {
  if (
    esObjeto(valor) &&
    typeof valor.code === 'string' &&
    Object.hasOwn(erroresRealtime, valor.code)
  ) {
    return valor.code as CodigoRealtime
  }

  return 'INTERNAL_ERROR'
}
