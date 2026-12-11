
import { Outlet, useMatch } from 'react-router-dom'
import Sidebar from '../components/Sidebar'

function AppLayout() {
  // Detecta cuando el usuario está dentro de una sala.
  const isRoomPage = Boolean(useMatch('/room/:id'))

  return (
    <div
      className={
        isRoomPage
          ? 'flex h-[100dvh] w-full overflow-hidden bg-[#08282E]'
          : 'flex min-h-screen flex-col md:flex-row bg-[#F5F8F8]'
      }
    >
      {/* Enlace de accesibilidad */}
      <a
        href="#main-content"
        className="absolute left-4 top-4 z-50 -translate-y-20 rounded-lg bg-white px-4 py-3 font-semibold text-[#073B43] focus:translate-y-0 focus:outline focus:outline-2 focus:outline-[#18B6A4]"
      >
        Saltar al contenido principal
      </a>

      {/* El menú lateral no aparece dentro de una sala */}
      {!isRoomPage && <Sidebar />}

      {/* Contenido dinámico */}
      <main
        id="main-content"
        tabIndex={-1}
        className={
          isRoomPage
            ? 'flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-auto p-0'
            : 'min-w-0 flex-1 p-3 sm:p-6'
        }
      >
        <Outlet />
      </main>
    </div>
  )
}

export default AppLayout
