import { useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  Lightbulb,
  Camera,
  CameraOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
} from 'lucide-react'

import type { ParticipanteVideo } from '../types/media'

interface VideoTileProps {
  participante: ParticipanteVideo
}

export default function VideoTile({
  participante,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)

  const [silenciado, setSilenciado] = useState(false)
  const [volumen, setVolumen] = useState(100)
  const [audioBloqueado, setAudioBloqueado] = useState(false)

  const {
    nombre,
    avatarId,
    camara,
    microfono,
    stream,
    esPropio,
    esAnfitrion,
  } = participante

  const mostrarVideo =
    camara === 'activo' && Boolean(stream)

  const iniciales = nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(palabra => palabra[0]?.toUpperCase())
    .join('') || '?'

  const textoCamara =
    camara === 'activo'
      ? 'Cámara encendida'
      : camara === 'apagado'
        ? 'Cámara apagada'
        : 'Estado de cámara desconocido'

  const textoMicrofono =
    microfono === 'activo'
      ? 'Micrófono encendido'
      : microfono === 'apagado'
        ? 'Micrófono apagado'
        : 'Estado de micrófono desconocido'

  useEffect(() => {
    const video = videoRef.current

    if (!video) return

    video.srcObject = stream ?? null

    return () => {
      video.srcObject = null
    }
  }, [stream, mostrarVideo])

  useEffect(() => {
    const audio = audioRef.current

    if (!audio || esPropio) return

    audio.srcObject = stream ?? null

    let vigente = true

    if (stream) {
      void audio.play().then(() => {
        if (vigente) setAudioBloqueado(false)
      }).catch(() => {
        if (vigente) setAudioBloqueado(true)
      })
    }

    return () => {
      vigente = false
      audio.srcObject = null
    }
  }, [stream, esPropio])

  useEffect(() => {
    const audio = audioRef.current

    if (!audio) return

    audio.volume = volumen / 100
    audio.muted = silenciado
  }, [volumen, silenciado])

  async function activarAudio() {
    try {
      await audioRef.current?.play()
      setAudioBloqueado(false)
    } catch {
      setAudioBloqueado(true)
    }
  }

  return (
    <article
      aria-label={`${nombre}, ${esAnfitrion ? 'Anfitrión' : 'Participante'}, ${textoCamara}, ${textoMicrofono}`}
      className="overflow-hidden rounded-xl border border-white/10 bg-[#05272C]"
    >
      <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-[#082F35]">

        {mostrarVideo ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            aria-label={`Video de ${nombre}`}
            className="h-full w-full object-contain"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-20 w-20 items-center justify-center rounded-full bg-[#70DCCB] text-2xl font-bold text-[#073B43]"
          >
            {avatarId === 'avatar_book' ? (
              <BookOpen size={36} />
            ) : avatarId === 'avatar_lamp' ? (
              <Lightbulb size={36} />
            ) : avatarId === 'avatar_owl' ? (
              <span>🦉</span>
            ) : (
              iniciales
            )}
          </div>
        )}

        {!esPropio && (
          <audio ref={audioRef} autoPlay />
        )}

        <div className="absolute right-2 top-2 flex gap-2">

          <span
            title={textoCamara}
            className="rounded-full bg-black/60 p-2"
          >
            {camara === 'activo' ? (
              <Camera size={17} aria-hidden="true" />
            ) : (
              <CameraOff size={17} aria-hidden="true" />
            )}
          </span>

          <span
            title={textoMicrofono}
            className="rounded-full bg-black/60 p-2"
          >
            {microfono === 'activo' ? (
              <Mic size={17} aria-hidden="true" />
            ) : (
              <MicOff size={17} aria-hidden="true" />
            )}
          </span>

        </div>
      </div>

      <div className="space-y-2 p-3">
        <p className="break-words font-semibold">
          {nombre} {esPropio ? '(Tú)' : ''}
        </p>

        <p className="text-xs text-teal-100">
          {esAnfitrion ? 'Anfitrión' : 'Participante'}
        </p>

        <p className="text-xs text-teal-100">
          {textoMicrofono}
        </p>

        {!esPropio && (
          <div className="space-y-2 border-t border-white/10 pt-2">

            <button
              type="button"
              aria-label={`Silenciar audio de ${nombre}`}
              aria-pressed={silenciado}
              onClick={() => setSilenciado(actual => !actual)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70DCCB]"
            >
              {silenciado ? (
                <VolumeX size={18} aria-hidden="true" />
              ) : (
                <Volume2 size={18} aria-hidden="true" />
              )}

              {silenciado ? 'Activar sonido' : 'Silenciar'}
            </button>

            <label className="block text-xs text-teal-100">
              Volumen de {nombre}: {volumen}%

              <input
                type="range"
                min={0}
                max={100}
                value={volumen}
                aria-label={`Volumen de ${nombre}`}
                onChange={evento =>
                  setVolumen(Number(evento.target.value))
                }
                className="block min-h-11 w-full accent-[#70DCCB] focus-visible:outline-2 focus-visible:outline-[#70DCCB]"
              />
            </label>

            {audioBloqueado && stream && (
              <button
                type="button"
                onClick={() => void activarAudio()}
                className="min-h-11 rounded-lg bg-[#70DCCB] px-3 py-2 text-sm font-semibold text-[#073B43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70DCCB]"
              >
                Permitir reproducción de audio
              </button>
            )}

          </div>
        )}
      </div>
    </article>
  )
}