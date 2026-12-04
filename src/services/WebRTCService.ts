const servidoresPredeterminados: RTCIceServer[] = [
  {
    urls: 'stun:stun.l.google.com:19302',
  },
]

export function crearConexionWebRTC(
  iceServers?: RTCIceServer[],
): RTCPeerConnection {
  const conexion = new RTCPeerConnection({
    iceServers: iceServers?.length
      ? iceServers
      : servidoresPredeterminados,
    iceTransportPolicy: 'all',
  })

  conexion.addTransceiver('audio', {
    direction: 'sendrecv',
  })

  conexion.addTransceiver('video', {
    direction: 'sendrecv',
  })

  return conexion
}

export async function actualizarPistasLocales(
  conexion: RTCPeerConnection,
  stream?: MediaStream,
): Promise<void> {
  if (conexion.signalingState === 'closed') return

  const audio =
    stream?.getAudioTracks().find(
      pista => pista.readyState === 'live',
    ) ?? null

  const video =
    stream?.getVideoTracks().find(
      pista => pista.readyState === 'live',
    ) ?? null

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

export function navegadorCompatibleWebRTC(): boolean {
  return typeof RTCPeerConnection !== 'undefined' &&
    typeof MediaStream !== 'undefined'
}