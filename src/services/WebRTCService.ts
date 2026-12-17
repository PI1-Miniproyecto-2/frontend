
export function crearConexionWebRTC(
  iceServers: RTCIceServer[] = [],
): RTCPeerConnection {
  const conexion = new RTCPeerConnection({
    iceServers,
    iceTransportPolicy: 'all',
  })

  return conexion
}

// Solo el lado que crea la oferta reserva las secciones multimedia.
// El receptor utiliza los transceptores creados por setRemoteDescription.
export function prepararTransceptoresOferta(conexion: RTCPeerConnection): void {
  for (const tipo of ['audio', 'video'] as const) {
    if (!conexion.getTransceivers().some(t => t.receiver.track.kind === tipo)) {
      conexion.addTransceiver(tipo, { direction: 'sendrecv' })
    }
  }
}

export async function actualizarPistasLocales(
  conexion: RTCPeerConnection,
  stream?: MediaStream,
  pantalla?: MediaStreamTrack | null,
): Promise<void> {
  if (conexion.signalingState === 'closed') return

  const audio =
    stream?.getAudioTracks().find(
      pista => pista.readyState === 'live' && pista.enabled,
    ) ?? null

  const camara =
    stream?.getVideoTracks().find(
      pista => pista.readyState === 'live' && pista.enabled,
    ) ?? null

  const video =
    pantalla?.readyState === 'live'
      ? pantalla
      : camara

  const operaciones: Promise<void>[] = []

  for (const transceptor of conexion.getTransceivers()) {
    const tipo = transceptor.receiver.track.kind

    if (tipo === 'audio') {
      operaciones.push(
        transceptor.sender.replaceTrack(audio),
      )
    }

    if (tipo === 'video') {
      operaciones.push(
        transceptor.sender.replaceTrack(video),
      )
    }
  }

  await Promise.all(operaciones)
}

export function cerrarConexionWebRTC(
  conexion: RTCPeerConnection,
): void {
  conexion.onicecandidate = null
  conexion.ontrack = null
  conexion.onconnectionstatechange = null
  conexion.onnegotiationneeded = null
  conexion.oniceconnectionstatechange = null

  conexion.close()
}

export function incorporarPistaRemota(
  stream: MediaStream,
  pista: MediaStreamTrack,
): void {
  const existente = stream.getTracks().some(
    actual => actual.id === pista.id,
  )

  if (!existente) {
    stream.addTrack(pista)
  }
}

interface SesionRemota {
  uid: string
  cameraEnabled: boolean
  micEnabled: boolean
  conectado?: boolean
}

// Una cuenta puede tener varias sesiones en la sala (otra pestaña, otro
// dispositivo o una conexión caída que el servidor aún no retira), pero la
// interfaz muestra un recuadro por usuario. Se elige la sesión conectada que
// transmite y, en caso de empate, la más reciente.
export function elegirSesionPorUsuario<T extends SesionRemota>(
  sesiones: readonly T[],
): Map<string, T> {
  const puntaje = (sesion: T) =>
    (sesion.conectado ? 4 : 0) +
    (sesion.cameraEnabled ? 2 : 0) +
    (sesion.micEnabled ? 1 : 0)

  const elegidas = new Map<string, T>()

  for (const sesion of sesiones) {
    const actual = elegidas.get(sesion.uid)

    if (!actual || puntaje(sesion) >= puntaje(actual)) {
      elegidas.set(sesion.uid, sesion)
    }
  }

  return elegidas
}

export function navegadorCompatibleWebRTC(): boolean {
  return typeof RTCPeerConnection !== 'undefined' &&
    typeof MediaStream !== 'undefined'
}

export function navegadorCompatiblePantalla(): boolean {
  return typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getDisplayMedia === 'function'
}

export async function capturarPantalla(): Promise<MediaStream> {
  if (!navegadorCompatiblePantalla()) {
    throw new Error(
      'Tu navegador no permite compartir pantalla.',
    )
  }

  return navigator.mediaDevices.getDisplayMedia({
    video: { width: { ideal: 1280, max: 1280 }, height: { ideal: 720, max: 720 }, frameRate: { ideal: 15, max: 15 } },
    audio: false,
  })
}
