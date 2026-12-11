import { AuthProvider } from '@auth/AuthProvider';
import { ToastProvider } from '@context/ToastContext';
import AppRouter from '@router/AppRouter';

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppRouter />
      </ToastProvider>
    </AuthProvider>
  );
}
