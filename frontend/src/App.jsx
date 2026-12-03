import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import CommandCenter from './pages/CommandCenter';
import VolunteerMobile from './pages/VolunteerMobile';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CommandCenter />} />
        <Route path="/volunteer/:zoneId" element={<VolunteerMobile />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
