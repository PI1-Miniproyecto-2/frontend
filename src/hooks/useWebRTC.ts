import { useCallback, useEffect, useRef, useState } from 'react'
import type { Socket } from 'socket.io-client'

import type {
  EventosCliente,
  EventosServidor,
} from '../types/realtime'

import type {
  WebRTCParticipant,
  WebRTCStatus,
} from '../types/webrtc'

import type { EstadoMedia } from '../types/media'

import {
  esObjeto,
  esDeSala,
} from '../types/realtime'

import {
  crearConexionWebRTC,
  actualizarPistasLocales,
  cerrarConexionWebRTC,
  incorporarPistaRemota,
  navegadorCompatibleWebRTC,
} from '../services/WebRTCService'

type SocketSala = Socket<EventosServidor, EventosCliente>

export interface ParticipanteRemoto extends WebRTCParticipant {
  stream?: MediaStream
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
    let iceServers: RTCIceServer[] | undefined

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

        await actualizarPistasLocales(
          conexion,
          mediaRef.current.stream,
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
        lista.forEach(registrarParticipante)
      })
    }

    function recibirIngreso(payload: unknown) {
      if (
        !esDeSala(payload, roomId) ||
        !esParticipante(payload.participant)
      ) return

      const participante = payload.participant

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
            await actualizarPistasLocales(
              conexion,
              mediaRef.current.stream,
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

    function sincronizarMedia() {
      if (!vigente() || !unido) return

      const actual = mediaRef.current

      peers.forEach(peer => {
        ejecutar(peer, () =>
          actualizarPistasLocales(
            peer.conexion,
            mediaRef.current.stream,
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

        if (Array.isArray(respuesta.data.iceServers)) {
          iceServers =
            respuesta.data.iceServers as RTCIceServer[]
        }

        unido = true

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
  }
}