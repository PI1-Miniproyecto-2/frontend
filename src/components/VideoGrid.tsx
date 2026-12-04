import { useEffect, useRef } from 'react'
import { Users } from 'lucide-react'
import type { SesionSala } from '../hooks/useRoomSocket'
import { nombreMiembro } from '../services/RoomDirectory'
import type {
  EstadoMedia,
  ParticipanteVideo,
} from '../types/media'
import VideoTile from './VideoTile'
import type { ParticipanteRemoto } from '../hooks/useWebRTC'

interface VideoGridProps {
  sesion: SesionSala
  ownerUid: string
  uid: string
  estadosMedia?: ReadonlyMap<string, EstadoMedia>
  participantesRemotos?: ParticipanteRemoto[]
}

export default function VideoGrid({
  sesion,
  ownerUid,
  uid,
  estadosMedia,
  participantesRemotos = [],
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

    if (mensajes.length > 0 && anuncioRef.current) {
      anuncioRef.current.textContent = mensajes.join(' ')
    }
  }, [participantes, directorio])

  const lista: ParticipanteVideo[] =
    (participantes ?? []).flatMap(
      (persona): ParticipanteVideo[] => {
        const media = estadosMedia?.get(persona)

        const datos = {
          uid: persona,
          nombre: nombreMiembro(directorio, persona),
          avatarId:
            directorio.miembros.get(persona)?.avatarId ?? '',
          esAnfitrion: persona === ownerUid,
        }

        const remotos = participantesRemotos.filter(
          remoto => remoto.uid === persona,
        )

        const tarjetas: ParticipanteVideo[] =
          remotos.map(remoto => ({
            ...datos,
            peerId: remoto.peerId,
            esPropio: false,
            camara: remoto.cameraEnabled
              ? 'activo'
              : 'apagado',
            microfono: remoto.micEnabled
              ? 'activo'
              : 'apagado',
            stream: remoto.stream,
          }))

        if (persona === uid || tarjetas.length === 0) {
          tarjetas.unshift({
            ...datos,
            esPropio: persona === uid,
            camara: media?.camara ?? 'desconocido',
            microfono: media?.microfono ?? 'desconocido',
            stream: media?.stream,
          })
        }

        return tarjetas
      },
    )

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

  return (
    <section
      aria-labelledby="video-grid-titulo"
      className="min-w-0 rounded-xl bg-[#10383E] p-3 sm:p-4"
    >
      <header className="mb-4">
        <h2
          id="video-grid-titulo"
          className="flex items-center gap-2 text-lg font-bold"
        >
          <Users
            size={20}
            className="text-[#70DCCB]"
            aria-hidden="true"
          />

          Sala de video
        </h2>

        <p
          role="status"
          className="mt-1 text-sm text-teal-100"
        >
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
        <div className="rounded-lg bg-[#05272C] p-6 text-center text-sm text-teal-100">
          Estamos preparando la sala. Espera un momento.
        </div>
      )}

      {!cargando && participantes === null && (
        <div className="space-y-3 rounded-lg bg-[#05272C] p-4">
          <p
            role="alert"
            className="text-sm text-amber-200"
          >
            {conexion.texto}
          </p>

          {sesion.puedeReintentar && (
            <button
              type="button"
              onClick={() =>
                sesion.acciones.current?.reintentar()
              }
              className="min-h-11 rounded-lg bg-[#70DCCB] px-4 py-2 font-semibold text-[#073B43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70DCCB]"
            >
              Reconectar
            </button>
          )}
        </div>
      )}

      {participantes !== null && total === 0 && (
        <div className="rounded-lg bg-[#05272C] p-6 text-center text-sm text-teal-100">
          No hay participantes conectados.
        </div>
      )}

      {total === 1 && lista[0]?.esPropio && (
        <p className="mb-3 text-sm text-teal-100">
          Solo tú estás en la sala. Comparte el código
          para invitar a tus compañeros.
        </p>
      )}

      {directorio.error && (
        <div className="mb-3 text-sm text-amber-200">
          <p role="status">
            No pudimos consultar algunos perfiles.
          </p>

          {directorio.puedeReintentar && (
            <button
              type="button"
              onClick={() =>
                sesion.acciones.current?.reintentarPerfiles()
              }
              className="min-h-11 rounded px-2 font-semibold underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70DCCB]"
            >
              Reintentar perfiles
            </button>
          )}
        </div>
      )}

      {total > 0 && (
        <ul
          aria-label="Participantes de la sala de video"
          className={`grid gap-3 ${columnas}`}
        >
          {lista.map(participante => (
            <li
              key={participante.peerId
                ? `peer:${participante.peerId}`
                : `uid:${participante.uid}`}
              className="min-w-0"
            >
              <VideoTile participante={participante} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}