
import { useEffect, useRef } from 'react'
import {
  BookOpen,
  Lightbulb,
  Camera,
  CameraOff,
  Mic,
  MicOff,
  MonitorUp,
} from 'lucide-react'
import type { ParticipanteVideo } from '../types/media'

interface VideoTileProps {
  participante: ParticipanteVideo
  presentando?: boolean
  ocultarVideo?: boolean
}

export default function VideoTile({
  participante,
  presentando = false,
  ocultarVideo = false,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)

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
    !ocultarVideo &&
    (camara === 'activo' || presentando) &&
    Boolean(stream)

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

  useEffect(() => {
    const video = videoRef.current

    if (!video || !mostrarVideo || !stream) return

    video.srcObject = stream

    return () => {
      video.srcObject = null
    }
  }, [stream, mostrarVideo])

  // El audio remoto continúa aunque la cámara esté apagada.
  useEffect(() => {
    const audio = audioRef.current

    if (!audio || esPropio || !stream) return

    audio.srcObject = stream

    void audio.play().catch(() => {
      // El usuario podrá iniciar la reproducción manualmente.
    })

    return () => {
      audio.srcObject = null
    }
  }, [stream, esPropio])

  return (
    <article
      aria-label={`${nombreVisible}. ${
        esAnfitrion ? 'Anfitrión. ' : ''
      }${textoCamara}. ${textoMicrofono}.${
        presentando ? ' Está presentando.' : ''
      }`}
      className="flex h-full min-h-[120px] min-w-0 flex-col overflow-hidden rounded-xl border border-white/15 bg-[#05272C] text-white"
    >
      {!esPropio && (
        <audio
          ref={audioRef}
          autoPlay
          playsInline
          muted={microfono === 'apagado'}
        />
      )}

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#10383E]">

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
            <div className="grid size-14 place-items-center rounded-full bg-[#DDF7F2] text-xl font-bold text-[#073B43] sm:size-16">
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

            <span className="px-2 text-center text-xs text-[#BDE7E2]">
              {presentando
                ? 'Compartiendo pantalla'
                : textoCamara}
            </span>
          </div>
        )}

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

        {presentando && (
          <span className="absolute left-2 top-2 rounded-lg bg-[#047857] p-2 text-white">
            <MonitorUp size={16} aria-hidden="true" />
            <span className="sr-only">Presentando</span>
          </span>
        )}
      </div>

      <div className="shrink-0 space-y-0 p-2">
        <p className="wrap-anywhere text-sm font-semibold text-white">
          {nombreVisible}
        </p>

        <p className="text-xs text-[#BDE7E2]">
          {esAnfitrion ? 'Anfitrión' : 'Participante'}
        </p>

        <p className="text-xs text-[#BDE7E2]">
          {textoMicrofono}
        </p>
      </div>
    </article>
  )
}
