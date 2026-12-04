import { useCallback, useEffect, useRef, useState } from 'react'
import type { EstadoMedia } from '../types/media'

type Dispositivo = 'camara' | 'microfono'

function mensajeError(error: unknown, dispositivo: Dispositivo) {
  const nombre = dispositivo === 'camara'
    ? 'la cámara'
    : 'el micrófono'

  if (error instanceof DOMException) {
    switch (error.name) {
      case 'NotAllowedError':
        return `Permiso denegado para usar ${nombre}. Revisa los permisos del navegador.`

      case 'NotFoundError':
        return `No encontramos ${nombre}. Comprueba que esté conectado.`

      case 'NotReadableError':
        return `No pudimos acceder a ${nombre}. Puede estar siendo utilizado por otra aplicación.`

      case 'OverconstrainedError':
        return `El dispositivo no admite la configuración solicitada.`

      case 'SecurityError':
        return `El navegador bloqueó el acceso a ${nombre}.`
    }
  }

  return `No pudimos activar ${nombre}. Inténtalo nuevamente.`
}

export function useLocalMedia(habilitado = true) {
  const streamRef = useRef<MediaStream | null>(null)
  const activoRef = useRef(false)
  const ocupadoRef = useRef(false)
  const generacionRef = useRef(0)

  const [estado, setEstado] = useState<EstadoMedia>({
    camara: 'apagado',
    microfono: 'apagado',
  })

  const [cargando, setCargando] =
    useState<Dispositivo | null>(null)

  const [error, setError] = useState('')

  const publicarEstado = useCallback(() => {
    const pistas = streamRef.current?.getTracks() ?? []

    const video = pistas.some(
      pista =>
        pista.kind === 'video' &&
        pista.readyState === 'live' &&
        pista.enabled,
    )

    const audio = pistas.some(
      pista =>
        pista.kind === 'audio' &&
        pista.readyState === 'live' &&
        pista.enabled,
    )

    setEstado({
      camara: video ? 'activo' : 'apagado',
      microfono: audio ? 'activo' : 'apagado',
      stream: pistas.length
        ? new MediaStream(pistas)
        : undefined,
    })
  }, [])

  const detenerTodo = useCallback(() => {
    generacionRef.current += 1
    ocupadoRef.current = false

    streamRef.current?.getTracks().forEach(pista => {
      pista.stop()
    })

    streamRef.current = null

    if (activoRef.current) {
      setEstado({
        camara: 'apagado',
        microfono: 'apagado',
      })

      setCargando(null)
      setError('')
    }
  }, [])

useEffect(() => {
  activoRef.current = true

  if (!habilitado) {
    detenerTodo()
    activoRef.current = false
  }

  return () => {
    activoRef.current = false
    detenerTodo()
  }
}, [habilitado, detenerTodo])

  const alternarDispositivo = useCallback(
    async (dispositivo: Dispositivo) => {
      if (
        !activoRef.current ||
        ocupadoRef.current
      ) return

      setError('')

      const tipo =
        dispositivo === 'camara' ? 'video' : 'audio'

      const existentes =
        streamRef.current?.getTracks().filter(
          pista => pista.kind === tipo,
        ) ?? []

      const encendido = existentes.some(
        pista =>
          pista.readyState === 'live' &&
          pista.enabled,
      )

      // Apagar y liberar el dispositivo.
      if (encendido) {
        existentes.forEach(pista => {
          pista.stop()
          streamRef.current?.removeTrack(pista)
        })

        publicarEstado()
        return
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          'Tu navegador no permite acceder a la cámara o al micrófono. Usa HTTPS o localhost.',
        )
        return
      }

      ocupadoRef.current = true
      setCargando(dispositivo)

      const generacion = generacionRef.current

      try {
        const nuevoStream =
          await navigator.mediaDevices.getUserMedia({
            video: dispositivo === 'camara',
            audio: dispositivo === 'microfono',
          })

        // Evitar dejar dispositivos activos si el usuario
        // salió mientras se solicitaban los permisos.
        if (
          !activoRef.current ||
          generacion !== generacionRef.current
        ) {
          nuevoStream.getTracks().forEach(pista => {
            pista.stop()
          })
          return
        }

        if (!streamRef.current) {
          streamRef.current = new MediaStream()
        }

        existentes.forEach(pista => {
          pista.stop()
          streamRef.current?.removeTrack(pista)
        })

        nuevoStream.getTracks().forEach(pista => {
          streamRef.current?.addTrack(pista)

          pista.addEventListener('ended', () => {
            streamRef.current?.removeTrack(pista)

            if (activoRef.current) {
              publicarEstado()
            }
          }, { once: true })
        })

        publicarEstado()
      } catch (error) {
        if (
          activoRef.current &&
          generacion === generacionRef.current
        ) {
          setError(mensajeError(error, dispositivo))
        }
      } finally {
        if (generacion === generacionRef.current) {
          ocupadoRef.current = false

          if (activoRef.current) {
            setCargando(null)
          }
        }
      }
    },
    [publicarEstado],
  )

  return {
    estado,
    cargando,
    error,
    alternarCamara: () =>
      alternarDispositivo('camara'),
    alternarMicrofono: () =>
      alternarDispositivo('microfono'),
    detenerTodo,
  }
}