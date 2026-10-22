import { AuthProvider } from '@auth/AuthProvider';
import { ThemeProvider } from '@context/ThemeContext';
import { NotificationProvider } from '@context/NotificationContext';
import { AttendanceSystemProvider } from '@context/AttendanceSystemContext';
import ToastContainer from '@components/feedback/Toast';
import AppRouter from '@router/AppRouter';

/**
 * Root Application Component
 * Composes global providers for theme, notifications, authentication, factory attendance, and routing.
 */
export default function App() {
  return (
    <ThemeProvider>
      <NotificationProvider>
        <AuthProvider>
          <AttendanceSystemProvider>
            <AppRouter />
            <ToastContainer />
          </AttendanceSystemProvider>
        </AuthProvider>
      </NotificationProvider>
    </ThemeProvider>
  );
}
