import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute.jsx';
import LoginPage from './pages/LoginPage.jsx';
import BooksPage from './pages/BooksPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/books" element={<BooksPage />} />
      </Route>

      <Route
        path="/"
        element={<Navigate to="/books" replace />}
      />

      <Route
        path="*"
        element={
          <main className="app-shell">
            <h1>Page not found</h1>
            <a href="/books">Back to books</a>
          </main>
        }
      />
    </Routes>
  );
}