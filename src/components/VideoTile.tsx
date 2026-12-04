import { useEffect, useRef } from 'react'
import {
  BookOpen,
  Lightbulb,
  Camera,
  CameraOff,
  Mic,
  MicOff,
} from 'lucide-react'
import type { ParticipanteVideo } from '../types/media'

export default function VideoTile({
  participante,
}: {
  participante: ParticipanteVideo
}) {
  const videoRef = useRef<HTMLVideoElement>(null)

  const {
    nombre,
    avatarId,
    esPropio,
    esAnfitrion,
    camara,
    microfono,
    stream,
  } = participante

  const iniciales =
    nombre
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(palabra => Array.from(palabra)[0])
      .join('')
      .toUpperCase() || '?'

  const mostrarVideo =
    camara === 'activo' && Boolean(stream)

  const textoCamara =
    camara === 'activo'
      ? 'Cámara encendida'
      : camara === 'apagado'
        ? 'Cámara apagada'
        : 'Cámara no disponible'

  const textoMicrofono =
    microfono === 'activo'
      ? 'Micrófono encendido'
      : microfono === 'apagado'
        ? 'Micrófono apagado'
        : 'Micrófono no disponible'

  const nombreVisible =
    `${nombre}${esPropio ? ' (Tú)' : ''}`

  // Asociar el flujo multimedia al elemento de video.
  useEffect(() => {
    const video = videoRef.current

    if (!video || !mostrarVideo || !stream) return

    video.srcObject = stream

    return () => {
      video.srcObject = null
    }
  }, [stream, mostrarVideo])

  return (
    <article
      aria-label={`${nombreVisible}. ${
        esAnfitrion ? 'Anfitrión. ' : ''
      }${textoCamara}. ${textoMicrofono}.`}
      className="min-w-0 overflow-hidden rounded-xl border border-white/15 bg-[#05272C]"
    >
      <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-[#10383E]">

        {/* Video o avatar del participante */}
        {mostrarVideo ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            aria-label={`Video de ${nombreVisible}`}
            className="absolute inset-0 size-full object-contain"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex flex-col items-center gap-2"
          >
            <div className="grid size-14 place-items-center rounded-full bg-[#DDF7F2] text-xl font-bold text-[#073B43] sm:size-20 sm:text-2xl">
              {avatarId === 'avatar_book' ? (
                <BookOpen size={30} />
              ) : avatarId === 'avatar_lamp' ? (
                <Lightbulb size={30} />
              ) : avatarId === 'avatar_owl' ? (
                '🦉'
              ) : (
                iniciales
              )}
            </div>

            <span className="px-2 text-center text-xs text-teal-100">
              {textoCamara}
            </span>
          </div>
        )}

        {/* Indicadores de cámara y micrófono */}
        <div
          aria-hidden="true"
          className="absolute right-2 top-2 flex gap-2"
        >
          <span
            title={textoMicrofono}
            className={`rounded-full p-2 ${
              microfono === 'activo'
                ? 'bg-[#047857] text-white'
                : 'bg-[#05272C] text-white'
            }`}
          >
            {microfono === 'activo' ? (
              <Mic size={16} />
            ) : (
              <MicOff size={16} />
            )}
          </span>

          <span
            title={textoCamara}
            className={`rounded-full p-2 ${
              camara === 'activo'
                ? 'bg-[#047857] text-white'
                : 'bg-[#05272C] text-white'
            }`}
          >
            {camara === 'activo' ? (
              <Camera size={16} />
            ) : (
              <CameraOff size={16} />
            )}
          </span>
        </div>
      </div>

      {/* Información del participante */}
      <div className="space-y-1 p-3">
        <p className="wrap-anywhere text-sm font-semibold text-white">
          {nombreVisible}
        </p>

        <p className="text-xs text-teal-100">
          {esAnfitrion ? 'Anfitrión' : 'Participante'}
        </p>

        <p className="text-xs text-teal-100">
          {textoMicrofono}
        </p>
      </div>
    </article>
  )
}