import { useCallback, useEffect, useRef, useState } from 'react'
import type { Socket } from 'socket.io-client'

import type {
  EventosCliente,
  EventosServidor,
} from '../types/realtime'

import type {
  WebRTCParticipant,
  WebRTCStatus,
  WebRTCPresentation,
} from '../types/webrtc'

import type { EstadoMedia } from '../types/media'

import {
  esObjeto,
  esDeSala,
} from '../types/realtime'

import {
  crearConexionWebRTC,
  actualizarPistasLocales,
  prepararTransceptoresOferta,
  cerrarConexionWebRTC,
  incorporarPistaRemota,
  navegadorCompatibleWebRTC,
  navegadorCompatiblePantalla,
  capturarPantalla,
} from '../services/WebRTCService'

type SocketSala = Socket<EventosServidor, EventosCliente>

export interface ParticipanteRemoto extends WebRTCParticipant {
  stream?: MediaStream
  conectado?: boolean
}

interface ConexionPeer {
  conexion: RTCPeerConnection
  stream: MediaStream
  candidatos: RTCIceCandidateInit[]
  cola: Promise<void>
}

interface WebRTCOptions {
  socket: SocketSala | null
  roomId: string
  habilitado: boolean
  media: EstadoMedia
}

function esParticipante(
  valor: unknown,
): valor is WebRTCParticipant {
  return (
    esObjeto(valor) &&
    typeof valor.peerId === 'string' &&
    Boolean(valor.peerId) &&
    typeof valor.uid === 'string' &&
    Boolean(valor.uid) &&
    typeof valor.cameraEnabled === 'boolean' &&
    typeof valor.micEnabled === 'boolean'
  )
}

export function useWebRTC({
  socket,
  roomId,
  habilitado,
  media,
}: WebRTCOptions) {
  const [estado, setEstado] =
    useState<WebRTCStatus>('idle')

  const [error, setError] = useState('')

  const [participantes, setParticipantes] =
    useState<ParticipanteRemoto[]>([])

  const [presentation, setPresentation] = useState<WebRTCPresentation | null>(null)
  const [pantalla, setPantalla] = useState<MediaStream | null>(null)
  const [pantallaOcupada, setPantallaOcupada] = useState(false)
  const [pantallaDisponible, setPantallaDisponible] = useState(false)
  const iniciarPantallaRef = useRef<(() => Promise<void>) | null>(null)
  const detenerPantallaRef = useRef<(() => Promise<void>) | null>(null)
  const compartirPantalla = useCallback(() => iniciarPantallaRef.current?.(), [])
  const detenerPantalla = useCallback(() => detenerPantallaRef.current?.(), [])
  const mediaRef = useRef(media)

  const sincronizarRef =
    useRef<(() => void) | null>(null)

  const cerrarRef =
    useRef<(() => void) | null>(null)

  useEffect(() => {
    mediaRef.current = media
    sincronizarRef.current?.()
  }, [media])

  const detener = useCallback(() => {
    cerrarRef.current?.()
  }, [])

  useEffect(() => {
    if (!socket || !habilitado || !socket.connected) {
      return
    }

    if (!navegadorCompatibleWebRTC()) {
      setEstado('error')
      setError('Tu navegador no es compatible con WebRTC.')
      return
    }

    const peerIdPropio = socket.id

    if (!peerIdPropio) return

    let activo = true
    let unido = false
    let iceServers: RTCIceServer[] = []
    let renovacionICE: ReturnType<typeof setTimeout> | undefined
    let presentacionActual: WebRTCPresentation | null = null
    let captura: MediaStream | null = null
    let pistaPantalla: MediaStreamTrack | null = null
    let ocupado = false
    let intentoPantalla = 0
    let disponible = false

    const peers = new Map<string, ConexionPeer>()

    const remotos =
      new Map<string, ParticipanteRemoto>()

    const pendientes: Array<() => void> = []

    function vigente() {
      return activo &&
        socket!.connected &&
        socket!.id === peerIdPropio
    }

    function publicar() {
      if (activo) {
        setParticipantes([...remotos.values()])
      }
    }

    function informarError() {
      if (vigente()) {
        setError(
          'No pudimos establecer una conexión multimedia. El chat sigue disponible.',
        )
      }
    }

    function ejecutar(
      peer: ConexionPeer,
      operacion: () => Promise<void>,
    ) {
      peer.cola = peer.cola
        .then(async () => {
          if (
            vigente() &&
            peer.conexion.signalingState !== 'closed'
          ) {
            await operacion()
          }
        })
        .catch(informarError)
    }

    function retirarPeer(peerId: string) {
      const peer = peers.get(peerId)

      if (peer) {
        cerrarConexionWebRTC(peer.conexion)

        peer.stream.getTracks().forEach(pista => {
          pista.stop()
        })

        peers.delete(peerId)
      }

      remotos.delete(peerId)
      publicar()
    }

    function obtenerPeer(
      peerId: string,
      uid: string,
    ): ConexionPeer {
      const existente = peers.get(peerId)

      if (existente) return existente

      const conexion = crearConexionWebRTC(iceServers)
      const stream = new MediaStream()

      const peer: ConexionPeer = {
        conexion,
        stream,
        candidatos: [],
        cola: Promise.resolve(),
      }

      peers.set(peerId, peer)

      if (!remotos.has(peerId)) {
        remotos.set(peerId, {
          peerId,
          uid,
          cameraEnabled: false,
          micEnabled: false,
        })
      }

      conexion.onicecandidate = evento => {
        if (!vigente() || !evento.candidate) return

        socket!.emit('webrtc:ice-candidate', {
          roomId,
          targetPeerId: peerId,
          candidate: evento.candidate.toJSON(),
        })
      }

      conexion.ontrack = evento => {
        if (!vigente()) return

        incorporarPistaRemota(stream, evento.track)

        const remoto = remotos.get(peerId)

        if (remoto) {
          remotos.set(peerId, {
            ...remoto,
            stream: new MediaStream(stream.getTracks()),
          })

          publicar()
        }
      }

      conexion.onconnectionstatechange = () => {
        if (!vigente()) return

        const remoto = remotos.get(peerId)

        if (remoto) {
          remotos.set(peerId, {
            ...remoto,
            conectado: conexion.connectionState === 'connected',
          })

          publicar()
        }

        if (conexion.connectionState === 'failed') {
          informarError()
        }
      }

      publicar()

      return peer
    }

    async function incorporarCandidatos(
      peer: ConexionPeer,
    ) {
      if (!peer.conexion.remoteDescription) return

      const candidatos = peer.candidatos.splice(0)

      for (const candidato of candidatos) {
        if (!vigente()) return

        await peer.conexion.addIceCandidate(candidato)
      }
    }

    function enviarOferta(
      peerId: string,
      uid: string,
    ) {
      const peer = obtenerPeer(peerId, uid)

      ejecutar(peer, async () => {
        const conexion = peer.conexion

        if (
          conexion.signalingState !== 'stable' ||
          conexion.localDescription
        ) return

        prepararTransceptoresOferta(conexion)

        await actualizarPistasLocales(
          conexion,
          mediaRef.current.stream,
          pistaPantalla,
        )

        const oferta = await conexion.createOffer()

        if (!vigente()) return

        await conexion.setLocalDescription(oferta)

        if (!vigente() || !conexion.localDescription) {
          return
        }

        socket!.emit('webrtc:offer', {
          roomId,
          targetPeerId: peerId,
          description: oferta,
        })
      })
    }

    function registrarParticipante(
      participante: WebRTCParticipant,
    ) {
      if (participante.peerId === peerIdPropio) return

      const anterior = remotos.get(participante.peerId)

      remotos.set(participante.peerId, {
        ...anterior,
        ...participante,
      })

      publicar()

      // Solo uno de los dos participantes inicia
      // la negociación para evitar ofertas simultáneas.
      if (peerIdPropio! < participante.peerId) {
        enviarOferta(
          participante.peerId,
          participante.uid,
        )
      }
    }

    function procesar(operacion: () => void) {
      if (!vigente()) return

      if (unido) {
        operacion()
      } else {
        pendientes.push(operacion)
      }
    }

    function recibirParticipantes(payload: unknown) {
      if (
        !esDeSala(payload, roomId) ||
        !Array.isArray(payload.participants)
      ) return

      const lista = payload.participants.filter(
        esParticipante,
      )

      procesar(() => {
        const ids = new Set(lista.map(p => p.peerId))
        for (const id of remotos.keys()) {
          if (!ids.has(id)) retirarPeer(id)
        }
        lista.forEach(registrarParticipante)
        recibirPresentacion(payload)
      })
    }

    function recibirIngreso(payload: unknown) {
      if (
        !esDeSala(payload, roomId) ||
        !esParticipante(payload)
      ) return

      const participante = payload

      procesar(() => {
        registrarParticipante(participante)
      })
    }

    function recibirSalida(payload: unknown) {
      if (
        !esDeSala(payload, roomId) ||
        typeof payload.peerId !== 'string'
      ) return

      const peerId = payload.peerId

      if (peerId === peerIdPropio) {
        desconectar()
        return
      }
      procesar(() => retirarPeer(peerId))
    }

    function recibirDescripcion(
      payload: unknown,
      tipo: 'offer' | 'answer',
    ) {
      if (
        !esDeSala(payload, roomId) ||
        typeof payload.fromPeerId !== 'string' ||
        typeof payload.fromUid !== 'string' ||
        !esObjeto(payload.description) ||
        payload.description.type !== tipo ||
        typeof payload.description.sdp !== 'string'
      ) return

      const peerId = payload.fromPeerId
      const uid = payload.fromUid

      if (peerId === peerIdPropio) return

      const description: RTCSessionDescriptionInit = {
        type: tipo,
        sdp: payload.description.sdp,
      }

      procesar(() => {
        const peer = obtenerPeer(peerId, uid)

        ejecutar(peer, async () => {
          const conexion = peer.conexion

          if (
            tipo === 'answer' &&
            conexion.signalingState !== 'have-local-offer'
          ) return

          if (
            tipo === 'offer' &&
            conexion.signalingState !== 'stable'
          ) return

          await conexion.setRemoteDescription(description)

          if (!vigente()) return

          await incorporarCandidatos(peer)

          if (tipo === 'offer') {
            // Imprescindible: los transceptores creados por la oferta nacen en
            // 'recvonly'. Sin este cambio, quien responde recibe audio y video,
            // pero los suyos nunca llegan al otro participante.
            for (const transceptor of conexion.getTransceivers()) {
              if (transceptor.mid !== null && transceptor.direction !== 'stopped') {
                transceptor.direction = 'sendrecv'
              }
            }

            await actualizarPistasLocales(
              conexion,
              mediaRef.current.stream,
          pistaPantalla,
            )

            const respuesta =
              await conexion.createAnswer()

            if (!vigente()) return

            await conexion.setLocalDescription(respuesta)

            if (
              !vigente() ||
              !conexion.localDescription
            ) return

            socket!.emit('webrtc:answer', {
              roomId,
              targetPeerId: peerId,
              description:
                conexion.localDescription.toJSON(),
            })
          }
        })
      })
    }

    function recibirOferta(payload: unknown) {
      recibirDescripcion(payload, 'offer')
    }

    function recibirRespuesta(payload: unknown) {
      recibirDescripcion(payload, 'answer')
    }

    function recibirCandidato(payload: unknown) {
      if (
        !esDeSala(payload, roomId) ||
        typeof payload.fromPeerId !== 'string' ||
        typeof payload.fromUid !== 'string' ||
        !esObjeto(payload.candidate) ||
        typeof payload.candidate.candidate !== 'string'
      ) return

      const peerId = payload.fromPeerId
      const uid = payload.fromUid

      if (peerId === peerIdPropio) return

      const candidato =
        payload.candidate as RTCIceCandidateInit

      procesar(() => {
        const peer = obtenerPeer(peerId, uid)

        ejecutar(peer, async () => {
          if (peer.conexion.remoteDescription) {
            await peer.conexion.addIceCandidate(candidato)
          } else {
            peer.candidatos.push(candidato)
          }
        })
      })
    }

    function recibirEstadoMedia(payload: unknown) {
      if (
        !esDeSala(payload, roomId) ||
        !esParticipante(payload)
      ) return

      const participante = payload

      if (participante.peerId === peerIdPropio) return

      procesar(() => {
        const anterior =
          remotos.get(participante.peerId)

        remotos.set(participante.peerId, {
          ...anterior,
          ...participante,
        })

        publicar()
      })
    }

    function recibirError(payload: unknown) {
      if (!vigente() || !esObjeto(payload)) return

      if (
        typeof payload.roomId === 'string' &&
        payload.roomId !== roomId
      ) return

      setError(
        typeof payload.message === 'string'
          ? payload.message
          : 'Ocurrió un error en la comunicación multimedia.',
      )
    }

    function leerPresentacion(valor: unknown): WebRTCPresentation | null | undefined {
      if (valor === null) return null
      if (!esObjeto(valor) || typeof valor.shareId !== 'string' ||
          typeof valor.peerId !== 'string' || typeof valor.uid !== 'string') return undefined
      return { shareId: valor.shareId, peerId: valor.peerId, uid: valor.uid }
    }

    function recibirPresentacion(payload: unknown) {
      if (!vigente() || !esDeSala(payload, roomId)) return
      const nueva = leerPresentacion(payload.presentation)
      if (nueva === undefined) return
      disponible = true
      setPantallaDisponible(true)
      presentacionActual = nueva
      setPresentation(nueva)
      if (pistaPantalla && nueva?.peerId !== peerIdPropio) {
        void limpiarPantalla()
      }
    }

    async function reemplazarVideo() {
      // Serializar con las operaciones SDP que ya estén pendientes.
      await Promise.all([...peers.values()].map(peer => {
        const tarea = peer.cola.then(async () => {
          if (vigente() && peer.conexion.signalingState !== 'closed') {
            await actualizarPistasLocales(peer.conexion, mediaRef.current.stream, pistaPantalla)
          }
        })
        peer.cola = tarea.catch(informarError)
        return tarea
      }))
    }

    async function reconciliarPresentacion() {
      const r = await socket!.timeout(10000).emitWithAck('webrtc:join', { roomId })
      if (!vigente() || !esObjeto(r) || r.ok !== true || !esDeSala(r.data, roomId)) {
        throw new Error('No pudimos consultar la presentación.')
      }
      recibirParticipantes(r.data)
      return presentacionActual
    }

    async function liberarPresentacion(shareId: string) {
      if (!vigente() || !unido) return
      try {
        const r = await socket!.timeout(10000).emitWithAck('webrtc:screen-share:stop', { roomId, shareId })
        if (!esObjeto(r) || r.ok !== true || !esDeSala(r.data, roomId)) throw new Error('Fin no confirmado')
        recibirPresentacion(r.data)
      } catch {
        try {
          const actual = await reconciliarPresentacion()
         if (actual && actual.peerId === peerIdPropio && actual.shareId === shareId) {
            const r = await socket!.timeout(10000).emitWithAck('webrtc:screen-share:stop', { roomId, shareId })
            if (!esObjeto(r) || r.ok !== true || !esDeSala(r.data, roomId)) throw new Error('Fin no confirmado')
            recibirPresentacion(r.data)
          }
        } catch {
          if (vigente()) setError('No pudimos confirmar el fin de la presentación. Reconecta si continúa activa.')
        }
      }
    }

    async function limpiarPantalla() {
      intentoPantalla++
      pistaPantalla = null
      captura?.getTracks().forEach(p => p.stop())
      captura = null
      if (activo) setPantalla(null)
      try {
        await reemplazarVideo()
      } catch {
        informarError()
      }
    }

    async function pararPantalla() {
      if (!vigente() || ocupado) return
      ocupado = true
      setPantallaOcupada(true)
      const id = presentacionActual && presentacionActual.peerId === peerIdPropio
  ? presentacionActual.shareId
  : undefined
      try {
        await limpiarPantalla()
        if (id) await liberarPresentacion(id)
      } finally {
        ocupado = false
        if (vigente()) setPantallaOcupada(false)
      }
    }

    async function iniciarPantalla() {
      if (!vigente() || ocupado) return
      if (!navegadorCompatiblePantalla()) {
        setError('Tu navegador no permite compartir pantalla.')
        return
      }
      if (!unido || !disponible) {
        setError('El servidor aún no ha confirmado el estado de presentación. Reconecta a la sala.')
        return
      }
      if (presentacionActual) {
        setError('Ya existe una presentación activa.')
        return
      }
      ocupado = true
      setPantallaOcupada(true)
      setError('')
      const intento = ++intentoPantalla
      let autorizada: WebRTCPresentation | null = null
      try {
        const stream = await capturarPantalla()
        if (!vigente() || intento !== intentoPantalla) {
          stream.getTracks().forEach(p => p.stop())
          return
        }
        captura = stream
        const pista = stream.getVideoTracks()[0]
        if (!pista) throw new Error('No se obtuvo una pista de pantalla.')
        pista.addEventListener('ended', () => {
          if (ocupado) {
            intentoPantalla++
          } else {
            void pararPantalla()
          }
        }, { once: true })
        try {
          const r = await socket!.timeout(10000).emitWithAck('webrtc:screen-share:start', { roomId })
          if (!esObjeto(r) || r.ok !== true || !esDeSala(r.data, roomId)) {
            const detalle = esObjeto(r) && esObjeto(r.error) ? r.error.message : undefined
            throw new Error(typeof detalle === 'string' ? detalle : 'No se autorizó la presentación.')
          }
          recibirPresentacion(r.data)
          autorizada = leerPresentacion(r.data.presentation) ?? null
        } catch (e) {
          const actual = await reconciliarPresentacion().catch(() => null)
          if (actual?.peerId !== peerIdPropio) throw e
          autorizada = actual
        }
        if (!vigente() || autorizada?.peerId !== peerIdPropio ||
           (presentacionActual as WebRTCPresentation | null)?.shareId !== autorizada?.shareId || 
            intento !== intentoPantalla || pista.readyState !== 'live') {
          throw new Error('La presentación se canceló o dejó de estar disponible.')
        }
        pistaPantalla = pista
        await reemplazarVideo()
        if (
  !vigente() ||
  (presentacionActual as WebRTCPresentation | null)?.shareId !== autorizada?.shareId ||
  intento !== intentoPantalla ||
  pista.readyState !== 'live'
) {
          throw new Error('La presentación finalizó.')
        }
        setPantalla(stream)
      } catch (e) {
        await limpiarPantalla()
        const actual = autorizada ?? presentacionActual
        if (actual && actual.peerId === peerIdPropio) {
  await liberarPresentacion(actual.shareId)
}
        if (vigente()) setError(e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'No se compartió la pantalla: permiso denegado o selección cancelada.'
          : e instanceof Error ? e.message : 'No pudimos compartir pantalla.')
      } finally {
        ocupado = false
        if (vigente()) {
          setPantallaOcupada(false)
          if (pistaPantalla?.readyState === 'ended') void pararPantalla()
        }
      }
    }

    async function obtenerICE() {
      const r = await socket!.timeout(15000).emitWithAck('webrtc:ice-config', { roomId })
      if (!vigente() || !esObjeto(r) || r.ok !== true || !esDeSala(r.data, roomId) ||
          !Array.isArray(r.data.iceServers) || !r.data.iceServers.length) {
        throw new Error('No se obtuvo la configuración ICE.')
      }
      iceServers = r.data.iceServers as RTCIceServer[]
      peers.forEach(peer => {
        if (peer.conexion.signalingState !== 'closed') {
          peer.conexion.setConfiguration({ iceServers, iceTransportPolicy: 'all' })
        }
      })
      clearTimeout(renovacionICE)
      if (typeof r.data.expiresAt === 'number') {
        renovacionICE = setTimeout(() => {
          if (vigente()) void obtenerICE().catch(informarError)
        }, Math.max(1000, r.data.expiresAt * 1000 - Date.now() - 60000))
      }
    }

    function sincronizarMedia() {
      if (!vigente() || !unido) return

      const actual = mediaRef.current

      peers.forEach(peer => {
        ejecutar(peer, () =>
          actualizarPistasLocales(
            peer.conexion,
            mediaRef.current.stream,
          pistaPantalla,
          ),
        )
      })

      socket!.emit('webrtc:media-state', {
        roomId,
        cameraEnabled: actual.camara === 'activo',
        micEnabled: actual.microfono === 'activo',
      })
    }

    function cerrar(notificar = true) {
      if (!activo) return

      if (notificar && socket!.connected) {
        socket!.emit('webrtc:leave', { roomId })
      }

      activo = false
      unido = false
      intentoPantalla++
      clearTimeout(renovacionICE)
      captura?.getTracks().forEach(p => p.stop())
      captura = null
      pistaPantalla = null
      iniciarPantallaRef.current = null
      detenerPantallaRef.current = null
      setPantalla(null)
      setPresentation(null)
      setPantallaDisponible(false)
      setPantallaOcupada(false)

      pendientes.length = 0

      peers.forEach(peer => {
        cerrarConexionWebRTC(peer.conexion)

        peer.stream.getTracks().forEach(pista => {
          pista.stop()
        })
      })

      peers.clear()
      remotos.clear()

      socket!.off('webrtc:participants', recibirParticipantes)
      socket!.off('webrtc:participant-joined', recibirIngreso)
      socket!.off('webrtc:participant-left', recibirSalida)
      socket!.off('webrtc:offer', recibirOferta)
      socket!.off('webrtc:answer', recibirRespuesta)
      socket!.off('webrtc:ice-candidate', recibirCandidato)
      socket!.off('webrtc:media-state', recibirEstadoMedia)
      socket!.off('webrtc:error', recibirError)
      socket!.off('webrtc:screen-share:state', recibirPresentacion)
      socket!.off('disconnect', desconectar)

      sincronizarRef.current = null
      cerrarRef.current = null
    }

    function desconectar() {
      cerrar(false)
      setParticipantes([])
      setEstado('disconnected')
    }

    socket.on('webrtc:participants', recibirParticipantes)
    socket.on('webrtc:participant-joined', recibirIngreso)
    socket.on('webrtc:participant-left', recibirSalida)
    socket.on('webrtc:offer', recibirOferta)
    socket.on('webrtc:answer', recibirRespuesta)
    socket.on('webrtc:ice-candidate', recibirCandidato)
    socket.on('webrtc:media-state', recibirEstadoMedia)
    socket.on('webrtc:error', recibirError)
    socket.on('webrtc:screen-share:state', recibirPresentacion)
    iniciarPantallaRef.current = iniciarPantalla
    detenerPantallaRef.current = pararPantalla
    socket.on('disconnect', desconectar)

    sincronizarRef.current = sincronizarMedia

    cerrarRef.current = () => {
      cerrar()
      setParticipantes([])
      setEstado('idle')
    }

    async function ingresar() {
      setEstado('connecting')
      setError('')
      setParticipantes([])

      try {
        await obtenerICE()
        if (!vigente()) return
        const respuesta = await socket!
          .timeout(10000)
          .emitWithAck('webrtc:join', { roomId })

        if (!vigente()) return

        if (
          !esObjeto(respuesta) ||
          respuesta.ok !== true ||
          !esDeSala(respuesta.data, roomId)
        ) {
          throw new Error('Ingreso multimedia rechazado')
        }

        unido = true
        recibirParticipantes(respuesta.data)

        setEstado('connected')

        pendientes.splice(0).forEach(
          operacion => operacion(),
        )

        sincronizarMedia()
      } catch {
        if (!vigente()) return

        cerrar()

        setEstado('error')
        setParticipantes([])

        setError(
          'El servicio de audio y video no está disponible. Puedes continuar utilizando el chat.',
        )
      }
    }

    void ingresar()

    return () => cerrar()
  }, [socket, roomId, habilitado])

  return {
    estado: habilitado ? estado : 'idle',
    error: habilitado ? error : '',
    participantes: habilitado ? participantes : [],
    detener,
    presentation: habilitado ? presentation : null,
    pantalla: habilitado ? pantalla : null,
    pantallaOcupada,
    pantallaDisponible: habilitado && pantallaDisponible,
    pantallaCompatible: navegadorCompatiblePantalla(),
    compartirPantalla,
    detenerPantalla,
  }
}
