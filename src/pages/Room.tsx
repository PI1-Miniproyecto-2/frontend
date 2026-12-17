import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom'
import { ArrowLeft, Copy, MessageCircle, Users } from 'lucide-react'
import type { User } from 'firebase/auth'
import DeleteRoomModal from '../components/DeleteRoomModal'
import EditRoomModal from '../components/EditRoomModal'
import ParticipantsList from '../components/ParticipantsList'
import VideoGrid from '../components/VideoGrid'
import MediaControls from '../components/MediaControls'
import { useLocalMedia } from '../hooks/useLocalMedia'
import { useWebRTC } from '../hooks/useWebRTC'
import type { EstadoMedia } from '../types/media'
import RoomChat from '../components/RoomChat'
import { useRoomSocket } from '../hooks/useRoomSocket'
import { useAuth } from '../context/AuthContext'
import { auth } from '../services/Firebase'
import { elegirSesionPorUsuario } from '../services/WebRTCService'
import {
  ErrorSala,
  guardarNombreSala,
  mensajeErrorSala,
  mensajesEliminacion,
  obtenerSala,
  PATRON_CODIGO_SALA,
  type Sala,
} from '../services/RoomsService'

type EstadoSala =
  | { tipo: 'cargando' }
  | { tipo: 'error'; mensaje: string; reintentar: boolean }
  | { tipo: 'lista'; sala: Sala; user: User }

const focoClaro = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857]'
const volver = 'inline-flex min-h-11 items-center rounded-lg bg-[#047857] px-4 py-2 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857]'

function Room() {
  const codigo = useParams().id?.trim() ?? ''
  const { user } = useAuth()
  const location = useLocation()
  const tipoNavegacion = useNavigationType()

  if (!PATRON_CODIGO_SALA.test(codigo)) {
    return (
      <section className="rounded-xl bg-white p-5">
        <h1 className="text-xl font-bold">Código de sala inválido</h1>
        <p className="my-3">El código debe contener 20 letras o números.</p>
        <Link to="/dashboard" className={volver}>Volver al panel principal</Link>
      </section>
    )
  }

  if (!user) return null

  return (
    <SalaAutorizada
      key={JSON.stringify([user.uid, codigo, location.key])}
      codigo={codigo}
      user={user}
      confirmarIngreso={tipoNavegacion === 'PUSH' && location.state?.salaUnida === codigo}
    />
  )
}

function SalaAutorizada({ codigo, user, confirmarIngreso }: {
  codigo: string
  user: User
  confirmarIngreso: boolean
}) {
  const [estado, setEstado] = useState<EstadoSala>({ tipo: 'cargando' })
  const [intento, setIntento] = useState(0)
  const encabezado = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const solicitud = new AbortController()

    async function cargarSala() {
      try {
        if (auth.currentUser !== user) return
        const sala = await obtenerSala(codigo, solicitud.signal)
        if (solicitud.signal.aborted || auth.currentUser !== user) return

        if (sala.ownerUid !== user.uid && !sala.participantUids.includes(user.uid)) {
          throw new ErrorSala('http', 404)
        }
        setEstado({ tipo: 'lista', sala, user })
      } catch (error) {
        if (solicitud.signal.aborted || auth.currentUser !== user) return

        setEstado({
          tipo: 'error',
          mensaje: mensajeErrorSala(error, 'abrir'),
          reintentar: !(error instanceof ErrorSala) ||
            error.tipo === 'conexion' || error.tipo === 'respuesta' ||
            (error.status !== undefined && error.status >= 500),
        })
      }
    }

    void cargarSala()
    return () => solicitud.abort()
  }, [codigo, intento, user])

  useEffect(() => {
    encabezado.current?.focus()
  }, [estado.tipo])

  if (estado.tipo === 'cargando' || (estado.tipo === 'lista' && estado.user !== user)) {
    return (
      <section className="rounded-xl bg-white p-5">
        <h1 tabIndex={-1} ref={encabezado} className="text-xl font-bold">Abriendo sala</h1>
        <p role="status" className="my-3">Verificando tu acceso a la sala...</p>
        <Link to="/rooms" className={volver}>Volver a Mis salas</Link>
      </section>
    )
  }

  if (estado.tipo === 'error') {
    return (
      <section className="rounded-xl bg-white p-5">
        <h1 tabIndex={-1} ref={encabezado} className="text-xl font-bold">Sala no disponible</h1>
        <p role="alert" className="my-3 text-red-800">{estado.mensaje}</p>
        <div className="flex flex-wrap gap-3">
          <Link to="/dashboard" className={volver}>Volver al panel principal</Link>
          {estado.reintentar && (
            <button
              type="button"
              className={volver}
              onClick={() => {
                setEstado({ tipo: 'cargando' })
                setIntento(intento + 1)
              }}
            >
              Reintentar
            </button>
          )}
        </div>
      </section>
    )
  }

  return <InteriorSala sala={estado.sala} user={user} confirmarIngreso={confirmarIngreso} />
}

function InteriorSala({ sala, user, confirmarIngreso }: {
  sala: Sala
  user: User
  confirmarIngreso: boolean
}) {
  const sesion = useRoomSocket(sala.roomId, user)
  const navegar = useNavigate()
  const [chatAbierto, setChatAbierto] = useState(true)
  const [participantesAbiertos, setParticipantesAbiertos] = useState(false)
  const [mensajeCopia, setMensajeCopia] = useState('')
  const [confirmacionEdicion, setConfirmacionEdicion] = useState('')
  const [nombreRest, setNombreRest] = useState<string>()
  const nombre = sesion.nombre ?? nombreRest ?? sala.name
  const encabezado = useRef<HTMLHeadingElement>(null)
  const salidaEnCurso = useRef(false)
  const montado = useRef(false)
  const solicitudSala = useRef<AbortController | null>(null)
  const [errorAccesoRest, setErrorAccesoRest] = useState('')
  const denegado = sesion.conexion.estado === 'denied' || Boolean(errorAccesoRest)
  const media = useLocalMedia(!denegado && sesion.conexion.estado === 'connected')
  const webrtc = useWebRTC({
    socket: sesion.socket,
    roomId: sala.roomId,
    habilitado: !denegado && sesion.conexion.estado === 'connected',
    media: media.estado,
  })
  const estadosMedia = new Map<string, EstadoMedia>([[user.uid, media.estado]])
  for (const remoto of elegirSesionPorUsuario(webrtc.participantes).values()) {
    if (remoto.uid === user.uid) continue
    estadosMedia.set(remoto.uid, {
      camara: remoto.cameraEnabled ? 'activo' : 'apagado',
      microfono: remoto.micEnabled ? 'activo' : 'apagado',
      stream: remoto.stream,
    })
  }
  const presentando = Boolean(webrtc.presentation &&
    webrtc.presentation.peerId === sesion.socket?.id)
  const rol = sala.ownerUid === user.uid ? 'Anfitrión' : 'Participante'

  useEffect(() => {
    const solicitud = new AbortController()
    solicitudSala.current = solicitud
    montado.current = true
    return () => {
      solicitud.abort()
      montado.current = false
    }
  }, [])

  useEffect(() => {
    encabezado.current?.focus()
  }, [denegado])

  async function salir() {
    if (salidaEnCurso.current) return
    salidaEnCurso.current = true
    webrtc.detener()
    media.detenerTodo()
    await sesion.acciones.current?.salir()
    if (montado.current) navegar('/rooms')
  }

  async function copiarCodigo(roomId: string) {
    try {
      await navigator.clipboard.writeText(roomId)
      setMensajeCopia('Código copiado.')
    } catch {
      setMensajeCopia('No se pudo copiar el código. Puedes seleccionarlo y copiarlo manualmente.')
    }
  }

  if (denegado) {
    return (
      <section className="rounded-xl bg-white p-5">
        <h1 tabIndex={-1} ref={encabezado} className="text-xl font-bold">Sala no disponible</h1>
        <p role="alert" className="my-3 text-red-800">{errorAccesoRest || sesion.conexion.texto}</p>
        <Link to="/rooms" className={volver}>Volver a Mis salas</Link>
      </section>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white text-[#073B43]">
     <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-white px-4 py-3">
        <div className="min-w-0">
          <h1 tabIndex={-1} ref={encabezado} aria-describedby={confirmarIngreso ? 'confirmacion-ingreso' : undefined} className="text-xl font-bold wrap-anywhere">{nombre}</h1>
          <p className="text-sm text-[#39766F] wrap-anywhere">Código: {sala.roomId}</p>
          <p className="text-sm text-[#39766F]">{rol}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {sala.ownerUid === user.uid && sesion.conexion.estado !== 'leaving' && (
            <EditRoomModal sala={{ ...sala, name: nombre }} user={user}
               className={`inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#39766F] bg-white px-3 py-2 font-medium text-[#073B43] hover:bg-[#DDF7F2] ${focoClaro}`}
              onGuardar={async (nuevo, signal) => {
                setConfirmacionEdicion('')
                if (sesion.acciones.current) return sesion.acciones.current.editarNombre(nuevo, signal)
                try {
                  const resultado = await guardarNombreSala(sala.roomId, nuevo, signal)
                  if (!signal.aborted && auth.currentUser === user) setNombreRest(resultado.sala.name)
                  return resultado.confirmado
                } catch (error) {
                  if (!signal.aborted && auth.currentUser === user && error instanceof ErrorSala && error.status === 404) {
                    setErrorAccesoRest('La sala ya no está disponible.')
                  }
                  throw error
                }
              }}
              onGuardado={() => setConfirmacionEdicion('El nombre de la sala se actualizó correctamente.')} />
          )}
          {sala.ownerUid === user.uid && sesion.conexion.estado !== 'leaving' && (
            <DeleteRoomModal sala={{ ...sala, name: nombre }} user={user}
              className={`inline-flex min-h-11 items-center gap-2 rounded-lg border border-red-700 bg-red-50 px-3 py-2 font-semibold text-red-700 hover:bg-red-100 ${focoClaro}`}
              signalSala={() => solicitudSala.current?.signal}
              onResultado={resultado => {
                if (!montado.current || auth.currentUser !== user) return
                const mensaje = mensajesEliminacion[resultado]
                webrtc.detener()
                media.detenerTodo()
                sesion.acciones.current?.invalidarSala(mensaje)
                setErrorAccesoRest(mensaje)
                navegar('/rooms', { replace: true, state: { eliminacion: resultado } })
              }} />
          )}
          <button
            type="button"
            onClick={() => void copiarCodigo(sala.roomId)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#39766F] bg-white px-3 py-2 font-medium text-[#073B43] hover:bg-[#DDF7F2] ${focoClaro}`}
          >
            <Copy size={15} aria-hidden="true" />
            Copiar código
          </button>
        </div>
      </header>

      {!chatAbierto && <p role="status" className="px-4 pt-3 text-sm text-[#39766F]">{sesion.conexion.texto}</p>}
      <div className="px-4 text-sm text-[#39766F]">
        {confirmarIngreso && <p id="confirmacion-ingreso" className="pt-3">Ingresaste a la sala.</p>}
        <p role="status" className="sr-only">
          {sala.ownerUid !== user.uid && sesion.nombre !== undefined ? `Nombre de la sala: ${nombre}.` : ''}
        </p>
        <p role="status" className="pt-3 font-semibold empty:sr-only">{confirmacionEdicion}</p>
        <p role="status" className={mensajeCopia ? 'pt-3' : undefined}>{mensajeCopia}</p>
      </div>

      <div className={`grid min-h-0 flex-1 gap-2 overflow-hidden p-2 ${chatAbierto ? 'grid-rows-[minmax(0,1fr)_minmax(0,1fr)] md:grid-rows-1 md:grid-cols-[minmax(0,1fr)_clamp(280px,28vw,350px)]' : 'grid-cols-1 grid-rows-1'}`}>
        <div className="flex min-h-0 min-w-0 flex-col gap-2 overflow-hidden">
          <VideoGrid sesion={sesion} ownerUid={sala.ownerUid} uid={user.uid} estadosMedia={estadosMedia} presentation={webrtc.presentation} pantalla={webrtc.pantalla} presentacionPropia={presentando} streamPresentador={webrtc.participantes.find(p => p.peerId === webrtc.presentation?.peerId)?.stream} />
          <div id="participantes-sala" hidden={!participantesAbiertos} className="max-h-[35%] shrink-0 overflow-y-auto">
            <ParticipantsList sesion={sesion} ownerUid={sala.ownerUid} uid={user.uid} />
          </div>
        </div>
        <RoomChat sesion={sesion} uid={user.uid} visible={chatAbierto} />
      </div>

      <footer className="shrink-0 border-t border-gray-200 bg-white px-2 py-2 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <MediaControls
            media={media}
            habilitado={webrtc.estado === 'connected'}
            compartiendo={presentando}
            pantallaCompatible={webrtc.pantallaCompatible}
            pantallaOcupada={webrtc.pantallaOcupada}
            pantallaDisponible={webrtc.pantallaDisponible}
            otroPresentando={Boolean(webrtc.presentation && webrtc.presentation.peerId !== sesion.socket?.id)}
            onCompartirPantalla={() => void webrtc.compartirPantalla()}
            onDetenerPantalla={() => void webrtc.detenerPantalla()}
          />
          <button type="button" onClick={() => setChatAbierto(actual => !actual)}
            aria-label="Chat" aria-expanded={chatAbierto} aria-controls="chat-sala"
            title={chatAbierto ? 'Ocultar chat' : 'Mostrar chat'}
            className={`min-h-11 min-w-11 rounded-full p-3 ${chatAbierto ? 'bg-[#70DCCB] text-[#073B43]' : 'bg-[#10383E] text-white hover:bg-[#19515A]'} ${focoClaro}`}>
            <MessageCircle size={20} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => setParticipantesAbiertos(actual => !actual)}
            aria-label="Participantes" aria-expanded={participantesAbiertos} aria-controls="participantes-sala"
            title={participantesAbiertos ? 'Ocultar participantes' : 'Mostrar participantes'}
            className={`min-h-11 min-w-11 rounded-full p-3 ${participantesAbiertos ? 'bg-[#70DCCB] text-[#073B43]' : 'bg-[#10383E] text-white hover:bg-[#19515A]'} ${focoClaro}`}>
            <Users size={20} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => void salir()} disabled={sesion.conexion.estado === 'leaving'}
            title="Salir de la sala" className={`ml-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-red-800 px-5 py-2 font-semibold text-white hover:bg-red-900 ${focoClaro}`}>
            <ArrowLeft size={18} aria-hidden="true" />
            {sesion.conexion.estado === 'leaving' ? 'Saliendo…' : 'Salir'}
          </button>
        </div>
        {media.error && <p role="alert" className="mt-1 max-h-12 overflow-y-auto text-sm text-amber-800">{media.error}</p>}
        <p role="status" className="text-xs text-[#39766F] empty:sr-only">{media.cargando ? 'Solicitando permiso para el dispositivo…' : ''}</p>
        {!webrtc.pantallaCompatible && <p className="mt-1 text-xs text-[#39766F]">Tu navegador no permite compartir pantalla.</p>}
        {webrtc.pantallaCompatible && webrtc.estado === 'connected' && !webrtc.pantallaDisponible && <p role="status" className="mt-1 text-xs text-amber-800">El servidor no ha confirmado la disponibilidad de compartir pantalla.</p>}
        {webrtc.error && <p role="alert" className="mt-1 text-sm text-red-800">{webrtc.error}</p>}
        <p role="status" className="mt-1 text-xs text-[#39766F]">
          {webrtc.pantallaOcupada ? 'Procesando presentación…' :
            webrtc.estado === 'connecting' ? 'Conectando audio y video…' :
            webrtc.estado === 'connected' ? 'Audio y video conectados.' :
            'Comunicación multimedia no disponible. Puedes usar el chat.'}
        </p>
      </footer>
    </div>
  )
}

export default Room
