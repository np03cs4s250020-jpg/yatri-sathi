import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AuthProvider from '../auth/AuthProvider.jsx';
import MotionProvider from '../components/motion/MotionProvider.jsx';

/**
 * Renders `routes` (an array of { path, element }) inside the real AuthProvider and a MemoryRouter.
 * Mock ../lib/api.js in the test to control what the server returns.
 */
export function renderWithAuth(routes, { at = '/' } = {}) {
  return render(
    <MotionProvider>
      <MemoryRouter initialEntries={[at]}>
        <AuthProvider>
          <Routes>
            {routes.map(({ path, element }) => (
              <Route key={path} path={path} element={element} />
            ))}
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </MotionProvider>,
  );
}
