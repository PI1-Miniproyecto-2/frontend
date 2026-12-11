import { useEffect, useRef } from 'react'
import { Users } from 'lucide-react'
import type { SesionSala } from '../hooks/useRoomSocket'
import { nombreMiembro } from '../services/RoomDirectory'
import type {
  EstadoMedia,
  ParticipanteVideo,
} from '../types/media'
import VideoTile from './VideoTile'

interface VideoGridProps {
  sesion: SesionSala
  ownerUid: string
  uid: string
  estadosMedia?: ReadonlyMap<string, EstadoMedia>
}

export default function VideoGrid({
  sesion,
  ownerUid,
  uid,
  estadosMedia,
}: VideoGridProps) {
  const { conexion, presencia, directorio } = sesion

  const participantes =
    conexion.estado === 'connected'
      ? presencia
      : null

  const anteriores = useRef<string[] | null>(null)
  const anuncioRef = useRef<HTMLDivElement>(null)

  // Anunciar ingresos y salidas de participantes.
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

  // Construir la lista utilizando los participantes reales.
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

  // Distribución adaptable según la cantidad de participantes.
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
className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto rounded-xl bg-white text-[#073B43] p-2"    >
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

        <p
          role="status"
          className="mt-1 text-sm text-[#39766F]"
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

      {/* Anuncios accesibles para lectores de pantalla */}
      <div
        ref={anuncioRef}
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
      />

      {/* Estado de carga */}
      {cargando && (
        <div className="rounded-lg bg-[#05272C] p-6 text-center text-sm text-[#39766F]">
          Estamos preparando la sala. Espera un momento.
        </div>
      )}

      {/* Estado de error y reconexión */}
      {!cargando && participantes === null && (
        <div className="space-y-3 rounded-lg bg-[#05272C] p-4">
          <p
            role="alert"
            className="text-sm text-amber-800"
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

      {/* Estado vacío */}
      {participantes !== null && total === 0 && (
        <div className="rounded-lg bg-[#05272C] p-6 text-center text-sm text-[#39766F]">
          No hay participantes conectados.
        </div>
      )}

      {/* Usuario solo en la sala */}
      {total === 1 && lista[0]?.esPropio && (
        <p className="mb-3 text-sm text-[#39766F]">
          Solo tú estás en la sala. Comparte el código
          para invitar a tus compañeros.
        </p>
      )}

      {/* Error al consultar los perfiles */}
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
              className="min-h-11 rounded px-2 font-semibold underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70DCCB]"
            >
              Reintentar perfiles
            </button>
          )}
        </div>
      )}

      {/* Cuadrícula de participantes */}
      {total > 0 && (
        <ul
          aria-label="Participantes de la sala de video"
          className={`grid min-h-0 flex-1 gap-2 ${columnas} ${total <= 4 ? "auto-rows-fr" : "auto-rows-[minmax(150px,1fr)]"}`}
        >
          {lista.map(participante => (
            <li
              key={participante.uid}
              className="min-h-0 min-w-0"
            >
              <VideoTile participante={participante} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}