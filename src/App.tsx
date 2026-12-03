import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/hooks/useAuth';
import Landing from '@/pages/Landing';
import Dashboard from '@/pages/Dashboard';
import ClassPortal from '@/pages/student/ClassPortal';
import StudentReport from '@/pages/student/StudentReport';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/guru" element={<Dashboard />} />
          <Route path="/kelas/:classCode" element={<ClassPortal />} />
          <Route path="/lapor/:studentId" element={<StudentReport />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
