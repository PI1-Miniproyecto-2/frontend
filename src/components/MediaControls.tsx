
import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
  MonitorUp,
  MonitorStop,
} from 'lucide-react'
import type { useLocalMedia } from '../hooks/useLocalMedia'

interface MediaControlsProps {
  media: ReturnType<typeof useLocalMedia>
  habilitado: boolean
  compartiendo?: boolean
  pantallaCompatible?: boolean
  pantallaOcupada?: boolean
  pantallaDisponible?: boolean
  otroPresentando?: boolean
  onCompartirPantalla?: () => void
  onDetenerPantalla?: () => void
}

interface BotonControlProps {
  etiqueta: string
  descripcion: string
  activo: boolean
  disabled?: boolean
  onClick?: () => void
  children: React.ReactNode
  colorApagado?: string
}

function BotonControl({
  etiqueta,
  descripcion,
  activo,
  disabled,
  onClick,
  children,
  colorApagado = 'bg-red-800 text-white hover:bg-red-900',
}: BotonControlProps) {
  return (
    <span
      className="group relative inline-flex"
      tabIndex={disabled ? 0 : undefined}
      aria-label={disabled ? descripcion : undefined}
    >
      <button
        type="button"
        disabled={disabled}
        aria-label={etiqueta}
        aria-pressed={activo}
        title={descripcion}
        onClick={onClick}
        className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857] disabled:cursor-not-allowed disabled:opacity-50 ${
          activo
            ? 'bg-[#70DCCB] text-[#073B43]'
            : colorApagado
        }`}
      >
        {children}
      </button>

      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 hidden w-max max-w-[180px] -translate-x-1/2 rounded-lg bg-[#073B43] px-3 py-2 text-center text-xs text-white shadow-lg group-hover:block group-focus-within:block"
      >
        {descripcion}
      </span>
    </span>
  )
}

export default function MediaControls({
  media,
  habilitado,
  compartiendo = false,
  pantallaCompatible = false,
  pantallaOcupada = false,
  pantallaDisponible = false,
  otroPresentando = false,
  onCompartirPantalla,
  onDetenerPantalla,
}: MediaControlsProps) {
  const camaraActiva =
    media.estado.camara === 'activo'

  const microfonoActivo =
    media.estado.microfono === 'activo'

  const bloqueado =
    !habilitado || media.cargando !== null

  const pantallaBloqueada =
    !habilitado ||
    pantallaOcupada ||
    (!compartiendo &&
      (!pantallaCompatible ||
        !pantallaDisponible ||
        otroPresentando ||
        !onCompartirPantalla))

  const descripcionPantalla =
    compartiendo
      ? 'Detener presentación'
      : !pantallaCompatible
        ? 'Tu navegador no permite compartir pantalla'
        : otroPresentando
          ? 'Otro participante está presentando'
          : pantallaOcupada
            ? 'Procesando presentación…'
            : !pantallaDisponible
              ? 'Esperando confirmación de presentación del servidor'
              : !habilitado || !onCompartirPantalla
              ? 'Compartir pantalla no disponible'
              : 'Compartir pantalla'

  return (
    <>
      <BotonControl
        etiqueta="Micrófono"
        descripcion={
          microfonoActivo
            ? 'Apagar micrófono'
            : 'Encender micrófono'
        }
        activo={microfonoActivo}
        disabled={bloqueado}
        onClick={() => void media.alternarMicrofono()}
      >
        {microfonoActivo ? (
          <Mic size={20} aria-hidden="true" />
        ) : (
          <MicOff size={20} aria-hidden="true" />
        )}
      </BotonControl>

      <BotonControl
        etiqueta="Cámara"
        descripcion={
          camaraActiva
            ? 'Apagar cámara'
            : 'Encender cámara'
        }
        activo={camaraActiva}
        disabled={bloqueado}
        onClick={() => void media.alternarCamara()}
      >
        {camaraActiva ? (
          <Camera size={20} aria-hidden="true" />
        ) : (
          <CameraOff size={20} aria-hidden="true" />
        )}
      </BotonControl>

      <BotonControl
        etiqueta="Compartir pantalla"
        descripcion={descripcionPantalla}
        activo={compartiendo}
        disabled={pantallaBloqueada}
        colorApagado="bg-[#10383E] text-white hover:bg-[#19515A]"
        onClick={
          compartiendo
            ? onDetenerPantalla
            : onCompartirPantalla
        }
      >
        {compartiendo ? (
          <MonitorStop size={20} aria-hidden="true" />
        ) : (
          <MonitorUp size={20} aria-hidden="true" />
        )}
      </BotonControl>
    </>
  )
}
