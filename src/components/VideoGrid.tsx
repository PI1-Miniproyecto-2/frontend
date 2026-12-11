
import { useEffect, useRef } from 'react'
import { Users, MonitorUp } from 'lucide-react'
import type { SesionSala } from '../hooks/useRoomSocket'
import { nombreMiembro } from '../services/RoomDirectory'
import type {
  EstadoMedia,
  ParticipanteVideo,
} from '../types/media'
import type { WebRTCPresentation } from '../types/webrtc'
import VideoTile from './VideoTile'

interface VideoGridProps {
  sesion: SesionSala
  ownerUid: string
  uid: string
  estadosMedia?: ReadonlyMap<string, EstadoMedia>
  presentation?: WebRTCPresentation | null
  pantalla?: MediaStream | null
}

function PantallaCompartida({
  stream,
  nombre,
}: {
  stream?: MediaStream | null
  nombre: string
}) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current

    if (!video || !stream) return

    video.srcObject = stream

    return () => {
      video.srcObject = null
    }
  }, [stream])

  return (
    <div className="relative flex min-h-[180px] flex-1 items-center justify-center overflow-hidden rounded-xl bg-[#05272C] text-white">
      {stream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label={`Pantalla compartida de ${nombre}`}
          className="absolute inset-0 size-full object-contain"
        />
      ) : (
        <p role="status" className="p-4 text-center">
          Recibiendo pantalla compartida…
        </p>
      )}
    </div>
  )
}

export default function VideoGrid({
  sesion,
  ownerUid,
  uid,
  estadosMedia,
  presentation,
  pantalla,
}: VideoGridProps) {
  const { conexion, presencia, directorio } = sesion

  const participantes =
    conexion.estado === 'connected'
      ? presencia
      : null

  const anteriores = useRef<string[] | null>(null)
  const anuncioRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (participantes === null) {
      anteriores.current = null
      if (anuncioRef.current) {
        anuncioRef.current.textContent = ''
      }
      return
    }

    const previos = anteriores.current
    anteriores.current = [...participantes]

    if (previos === null) return

    const ingresaron = participantes.filter(
      persona => !previos.includes(persona),
    )

    const salieron = previos.filter(
      persona => !participantes.includes(persona),
    )

    const mensajes = [
      ...ingresaron.map(
        persona =>
          `${nombreMiembro(directorio, persona)} ingresó a la sala.`,
      ),
      ...salieron.map(
        persona =>
          `${nombreMiembro(directorio, persona)} salió de la sala.`,
      ),
    ]

    if (mensajes.length && anuncioRef.current) {
      anuncioRef.current.textContent = mensajes.join(' ')
    }
  }, [participantes, directorio])

  const lista: ParticipanteVideo[] =
    (participantes ?? []).map(persona => {
      const media = estadosMedia?.get(persona)

      return {
        uid: persona,
        nombre: nombreMiembro(directorio, persona),
        avatarId:
          directorio.miembros.get(persona)?.avatarId ?? '',
        esPropio: persona === uid,
        esAnfitrion: persona === ownerUid,
        camara: media?.camara ?? 'desconocido',
        microfono: media?.microfono ?? 'desconocido',
        stream: media?.stream,
      }
    })

  const total = lista.length

  const columnas =
    total <= 1
      ? 'grid-cols-1'
      : total <= 4
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'

  const cargando =
    conexion.estado === 'connecting' ||
    conexion.estado === 'reconnecting' ||
    (
      conexion.estado === 'connected' &&
      presencia === null
    )

  const nombrePresentador = presentation
    ? nombreMiembro(directorio, presentation.uid)
    : ''

  const presentacionPropia =
    Boolean(presentation && pantalla)

  const streamPresentacion = presentacionPropia
    ? pantalla
    : presentation
      ? estadosMedia?.get(presentation.uid)?.stream
      : undefined

  return (
    <section
      aria-labelledby="video-grid-titulo"
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto rounded-xl bg-white p-2 text-[#073B43]"
    >
      <header className="mb-2 shrink-0">
        <h2
          id="video-grid-titulo"
          className="flex items-center gap-2 text-lg font-bold"
        >
          <Users
            size={20}
            className="text-[#047857]"
            aria-hidden="true"
          />
          Sala de video
        </h2>

        <p role="status" className="mt-1 text-sm text-[#39766F]">
          {cargando
            ? 'Cargando participantes…'
            : participantes === null
              ? 'Presencia no disponible.'
              : total === 1
                ? '1 participante conectado'
                : `${total} participantes conectados`}
        </p>
      </header>

      <div
        ref={anuncioRef}
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
      />

      {cargando && (
        <div role="status" className="rounded-lg bg-[#DDF7F2] p-6 text-center text-sm text-[#073B43]">
          Estamos preparando la sala. Espera un momento.
        </div>
      )}

      {!cargando && participantes === null && (
        <div className="space-y-3 rounded-lg bg-amber-50 p-4">
          <p role="alert" className="text-sm text-amber-900">
            {conexion.texto}
          </p>

          {sesion.puedeReintentar && (
            <button
              type="button"
              onClick={() =>
                sesion.acciones.current?.reintentar()
              }
              className="min-h-11 rounded-lg bg-[#047857] px-4 py-2 font-semibold text-white"
            >
              Reconectar
            </button>
          )}
        </div>
      )}

      {participantes !== null && total === 0 && (
        <div className="rounded-lg bg-[#DDF7F2] p-6 text-center text-sm text-[#073B43]">
          No hay participantes conectados.
        </div>
      )}

      {!presentation && total === 1 && lista[0]?.esPropio && (
        <p className="mb-3 text-sm text-[#39766F]">
          Solo tú estás en la sala. Comparte el código
          para invitar a tus compañeros.
        </p>
      )}

      {directorio.error && (
        <div className="mb-3 text-sm text-amber-800">
          <p role="status">
            No pudimos consultar algunos perfiles.
          </p>

          {directorio.puedeReintentar && (
            <button
              type="button"
              onClick={() =>
                sesion.acciones.current?.reintentarPerfiles()
              }
              className="min-h-11 rounded px-2 font-semibold underline"
            >
              Reintentar perfiles
            </button>
          )}
        </div>
      )}

      {presentation && (
        <div className="mb-2 flex min-h-[220px] flex-[3] flex-col gap-2">
          <div
            role="status"
            className="flex shrink-0 items-center gap-2 rounded-lg bg-[#DDF7F2] p-3 font-semibold text-[#073B43]"
          >
            <MonitorUp
              size={20}
              className="text-[#047857]"
              aria-hidden="true"
            />
            {presentacionPropia
              ? 'Estás presentando'
              : `${nombrePresentador} está presentando`}
          </div>

          <PantallaCompartida
            stream={streamPresentacion}
            nombre={nombrePresentador}
          />
        </div>
      )}

      {total > 0 && (
        <ul
          aria-label="Participantes de la sala de video"
          className={
            presentation
              ? 'grid shrink-0 auto-cols-[140px] grid-flow-col gap-2 overflow-x-auto sm:auto-cols-[180px]'
              : `grid min-h-0 flex-1 gap-2 ${columnas} ${
                  total <= 4
                    ? 'auto-rows-fr'
                    : 'auto-rows-[minmax(150px,1fr)]'
                }`
          }
        >
          {lista.map(participante => (
            <li
              key={participante.uid}
              className={
                presentation
                  ? 'h-[135px] min-w-0'
                  : 'min-h-0 min-w-0'
              }
            >
              <VideoTile
                participante={participante}
                ocultarVideo={
                  presentation?.uid === participante.uid &&
                  !participante.esPropio
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
