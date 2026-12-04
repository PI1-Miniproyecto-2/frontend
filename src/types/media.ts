export type EstadoDispositivo =
  | 'activo'
  | 'apagado'
  | 'desconocido'

export interface EstadoMedia {
  camara: EstadoDispositivo
  microfono: EstadoDispositivo
  stream?: MediaStream
}

export interface ParticipanteVideo extends EstadoMedia {
  uid: string
  peerId?: string
  nombre: string
  avatarId: string
  esPropio: boolean
  esAnfitrion: boolean
}