
import { useState } from 'react'
import {
  Search,
  ChevronDown,
  Headphones,
  HelpCircle,
  X,
} from 'lucide-react'

const preguntas = [
  {
    id: 1,
    pregunta: '¿Cómo creo una sala de estudio?',
    respuesta:
      'En el Panel principal, selecciona "Crear sala", añade un nombre, una descripción y configura las opciones de tu sala. AulaPro generará un código que podrás compartir con tus compañeros.',
  },
  {
    id: 2,
    pregunta: '¿Cómo ingreso mediante un código?',
    respuesta:
      'Dirígete al Panel principal y busca la sección "Únete a una sala". Ingresa el código de 20 letras o números que te compartió tu compañero y selecciona "Unirse a una sala".',
  },
  {
    id: 3,
    pregunta: '¿Cómo utilizo el chat?',
    respuesta:
      'Una vez dentro de una sala de estudio, abre la sección de chat. Escribe tu mensaje en el campo de texto y presiona el botón de enviar para comunicarte con los demás participantes.',
  },
  {
    id: 4,
    pregunta: '¿Cómo activo cámara y micrófono?',
    respuesta:
      'Dentro de la sala encontrarás los controles de cámara y micrófono. Selecciona el control correspondiente para activarlo o desactivarlo. Si el navegador solicita permisos, selecciona "Permitir".',
  },
  {
    id: 5,
    pregunta: '¿Cómo comparto mi pantalla?',
    respuesta:
      'Dentro de la sala, selecciona el botón de compartir pantalla. El navegador te permitirá elegir una pantalla, ventana o pestaña. Selecciona el contenido que deseas mostrar y confirma la acción. Para finalizar, utiliza el botón de detener presentación.',
  },
  {
    id: 6,
    pregunta: '¿Qué hago si mi cámara o micrófono no funcionan?',
    respuesta:
      'Verifica que tu navegador tenga permisos para acceder a la cámara y al micrófono. Comprueba que los dispositivos estén conectados correctamente y que otra aplicación no esté utilizando la cámara. Si el problema continúa, vuelve a ingresar a la sala.',
  },
  {
    id: 7,
    pregunta: '¿Cómo edito mi perfil?',
    respuesta:
      'Selecciona "Mi perfil" en el menú lateral. Allí podrás consultar y modificar la información disponible de tu cuenta. Guarda los cambios cuando termines.',
  },
  {
    id: 8,
    pregunta: '¿Cómo invito a mis compañeros?',
    respuesta:
      'Copia el código de identificación de tu sala de estudio y compártelo con tus compañeros. Ellos podrán ingresar desde el Panel principal utilizando ese código.',
  },
  {
    id: 9,
    pregunta: '¿Cómo salgo de una sala de estudio?',
    respuesta:
      'Selecciona el botón de salir de la sala que aparece en los controles de la reunión. Podrás regresar a tus espacios de estudio desde el menú principal.',
  },
  {
    id: 10,
    pregunta: '¿Cómo elimino una sala de estudio?',
    respuesta:
      'Ingresa a la sección "Mis salas", identifica la sala que deseas eliminar y selecciona la opción correspondiente. Solo podrás eliminar las salas para las que tengas los permisos necesarios.',
  },
  {
    id: 11,
    pregunta: '¿Cómo elimino mi cuenta?',
    respuesta:
      'Dirígete a "Mi perfil" y busca la opción de eliminar cuenta. Lee cuidadosamente las advertencias antes de confirmar, ya que esta acción puede ser irreversible.',
  },
  {
    id: 12,
    pregunta: '¿Puedo utilizar AulaPro desde mi celular?',
    respuesta:
      'Puedes acceder a AulaPro desde el navegador de tu celular. Algunas funciones, como compartir pantalla, dependen de la compatibilidad del navegador y del dispositivo.',
  },
]

function normalizarTexto(texto: string) {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function Help() {
  const [busqueda, setBusqueda] = useState('')
  const [preguntaAbierta, setPreguntaAbierta] =
    useState<number | null>(1)

  const termino = normalizarTexto(busqueda)

  const preguntasFiltradas = preguntas.filter(
    ({ pregunta, respuesta }) =>
      normalizarTexto(
        `${pregunta} ${respuesta}`
      ).includes(termino)
  )

  function alternarPregunta(id: number) {
    setPreguntaAbierta((actual) =>
      actual === id ? null : id
    )
  }

  return (
    <section
      aria-labelledby="titulo-ayuda"
      className="mx-auto w-full max-w-6xl space-y-7 pb-8"
    >
      {/* Encabezado del centro de ayuda */}

      <header className="rounded-3xl bg-[#0A3C3E] px-6 py-8 text-white sm:px-10 sm:py-10">

        <h1
          id="titulo-ayuda"
          className="text-2xl font-bold tracking-tight sm:text-4xl"
        >
          ¿Cómo podemos ayudarte?
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[#C4DEDA] sm:text-base">
          Respuestas rápidas para aprovechar tus
          salas de estudio.
        </p>

        {/* Buscador de preguntas */}

        <div
          role="search"
          aria-label="Buscar en el centro de ayuda"
          className="relative mt-7 w-full max-w-xl"
        >
          <label
            htmlFor="buscar-ayuda"
            className="sr-only"
          >
            Buscar una pregunta o respuesta
          </label>

          <Search
            size={20}
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#526D69]"
          />

          <input
            id="buscar-ayuda"
            type="text"
            value={busqueda}
            onChange={(event) =>
              setBusqueda(event.target.value)
            }
            placeholder="Buscar una respuesta..."
            autoComplete="off"
            className="min-h-12 w-full rounded-2xl border border-transparent bg-white py-3 pl-12 pr-12 text-sm text-[#073B43] placeholder:text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#70DCCB]"
          />

          {busqueda && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => {
                setBusqueda('')
                document
                  .getElementById('buscar-ayuda')
                  ?.focus()
              }}
              className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-gray-600 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-[#047857]"
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {/* Contenido principal */}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">

        {/* Preguntas frecuentes */}

        <section
          aria-labelledby="titulo-preguntas"
          className="min-w-0"
        >
          <h2
            id="titulo-preguntas"
            className="mb-4 text-xl font-bold text-[#073B43]"
          >
            Preguntas frecuentes
          </h2>

          <p
            role="status"
            aria-live="polite"
            className={
              busqueda
                ? 'mb-4 text-sm text-gray-600'
                : 'sr-only'
            }
          >
            {preguntasFiltradas.length === 1
              ? '1 pregunta encontrada'
              : `${preguntasFiltradas.length} preguntas encontradas`}
          </p>

          <div className="space-y-3">

            {preguntasFiltradas.map(
              ({ id, pregunta, respuesta }) => {
                const abierta =
                  preguntaAbierta === id

                return (
                  <article
                    key={id}
                    className="rounded-2xl border border-gray-200 bg-white shadow-sm"
                  >
                    <h3>
                      <button
                        id={`pregunta-${id}`}
                        type="button"
                        aria-expanded={abierta}
                        aria-controls={`respuesta-${id}`}
                        onClick={() =>
                          alternarPregunta(id)
                        }
                        className="flex min-h-16 w-full items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left text-sm font-semibold text-[#073B43] transition-colors hover:bg-[#F0F8F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857] sm:text-base"
                      >
                        <span>{pregunta}</span>

                        <ChevronDown
                          size={19}
                          aria-hidden="true"
                          className={`shrink-0 text-[#0A3C3E] transition-transform motion-reduce:transition-none ${
                            abierta
                              ? 'rotate-180'
                              : ''
                          }`}
                        />
                      </button>
                    </h3>

                    <div
                      id={`respuesta-${id}`}
                      aria-labelledby={`pregunta-${id}`}
                      hidden={!abierta}
                      className="px-5 pb-5"
                    >
                      <p className="text-sm leading-7 text-[#52635F]">
                        {respuesta}
                      </p>
                    </div>
                  </article>
                )
              }
            )}

            {/* Sin resultados */}

            {preguntasFiltradas.length === 0 && (
              <div className="rounded-2xl border border-gray-200 bg-white px-6 py-10 text-center">

                <HelpCircle
                  size={38}
                  aria-hidden="true"
                  className="mx-auto mb-4 text-[#047857]"
                />

                <h3 className="text-lg font-semibold text-[#073B43]">
                  No encontramos resultados
                </h3>

                <p className="mt-2 text-sm text-gray-600">
                  Intenta buscar con otras palabras,
                  como cámara, sala, chat o perfil.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setBusqueda('')
                    document
                      .getElementById('buscar-ayuda')
                      ?.focus()
                  }}
                  className="mt-5 rounded-xl bg-[#047857] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#065F46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#047857]"
                >
                  Ver todas las preguntas
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Tarjeta lateral de soporte */}

        <aside
          aria-labelledby="titulo-soporte"
          className="rounded-2xl bg-[#DDF3EE] p-6 xl:mt-11"
        >
          <Headphones
            size={26}
            aria-hidden="true"
            className="mb-5 text-[#087D69]"
          />

          <h2
            id="titulo-soporte"
            className="text-xl font-bold text-[#073B43]"
          >
            ¿Necesitas más ayuda?
          </h2>

          <p className="mt-3 text-sm leading-6 text-[#405E58]">
            Si tienes dificultades utilizando AulaPro,
            comunícate con el equipo responsable del
            proyecto académico.
          </p>

          <div className="mt-5 border-t border-[#B5DCD2] pt-4">
            <p className="text-sm font-semibold text-[#073B43]">
              Soporte académico
            </p>

            <p className="mt-2 text-sm leading-6 text-[#405E58]">
              Reporta el problema indicando qué
              estabas haciendo y qué error encontraste.
            </p>
          </div>
        </aside>
      </div>

      {/* Pie del centro de ayuda */}

      <footer className="border-t border-gray-200 pt-5 text-center">
        <p className="text-xs text-gray-600">
          AulaPro · Plataforma de estudio colaborativo
        </p>
        <p className="mt-1 text-xs text-gray-600">
          Proyecto académico – Universidad del Valle
        </p>
      </footer>
    </section>
  )
}

export default Help
