import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import '@fontsource-variable/inter/opsz.css'
import { App } from './App'
import { AuthProvider } from './context/AuthContext'
import './styles/main.css'

// Der Data-Router ist für useBlocker nötig (Rückfrage bei ungespeicherten Änderungen).
const router = createBrowserRouter([{ path: '*', element: <App /> }])

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </React.StrictMode>,
)

