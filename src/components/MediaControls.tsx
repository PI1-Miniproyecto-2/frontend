import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
} from 'lucide-react'
import type { useLocalMedia } from '../hooks/useLocalMedia'

interface MediaControlsProps {
  media: ReturnType<typeof useLocalMedia>
  habilitado: boolean
}

export default function MediaControls({
  media,
  habilitado,
}: MediaControlsProps) {
  const camaraActiva =
    media.estado.camara === 'activo'

  const microfonoActivo =
    media.estado.microfono === 'activo'

  const bloqueado =
    !habilitado || media.cargando !== null

  const estiloBase =
    'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70DCCB] disabled:cursor-not-allowed disabled:opacity-50'

  return (
    <>
      <button
        type="button"
        disabled={bloqueado}
        aria-label="Micrófono"
        aria-pressed={microfonoActivo}
        title={
          microfonoActivo
            ? 'Apagar micrófono'
            : 'Encender micrófono'
        }
        onClick={() => void media.alternarMicrofono()}
        className={`${estiloBase} ${
          microfonoActivo
            ? 'bg-[#70DCCB] text-[#073B43]'
            : 'bg-red-800 text-white hover:bg-red-900'
        }`}
      >
        {microfonoActivo ? (
          <Mic size={20} aria-hidden="true" />
        ) : (
          <MicOff size={20} aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        disabled={bloqueado}
        aria-label="Cámara"
        aria-pressed={camaraActiva}
        title={
          camaraActiva
            ? 'Apagar cámara'
            : 'Encender cámara'
        }
        onClick={() => void media.alternarCamara()}
        className={`${estiloBase} ${
          camaraActiva
            ? 'bg-[#70DCCB] text-[#073B43]'
            : 'bg-red-800 text-white hover:bg-red-900'
        }`}
      >
        {camaraActiva ? (
          <Camera size={20} aria-hidden="true" />
        ) : (
          <CameraOff size={20} aria-hidden="true" />
        )}
      </button>
    </>
  )
}