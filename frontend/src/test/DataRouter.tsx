import { useState, type ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

// Ersatz für MemoryRouter bei Seiten mit useBlocker, das einen Data-Router braucht.
export function DataRouter({ children, initialPath = '/' }: { children?: ReactNode; initialPath?: string }) {
  const [router] = useState(() => createMemoryRouter(
    [{ path: '*', element: children }],
    { initialEntries: [initialPath] }
  ));
  return <RouterProvider router={router} />;
}
