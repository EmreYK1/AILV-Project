import { useState, type ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

// Ersatz für MemoryRouter bei Seiten mit useBlocker, das einen Data-Router braucht.
export function DataRouter({ children }: { children?: ReactNode }) {
  const [router] = useState(() => createMemoryRouter([{ path: '*', element: children }]));
  return <RouterProvider router={router} />;
}
