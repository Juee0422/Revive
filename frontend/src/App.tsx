import React from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { CustomCursor } from './components/Decorations/CustomCursor';
import { Footer } from './components/Footer/Footer';
import { Navbar } from './components/Navbar/Navbar';
import { StudioProvider } from './context/StudioContext';
import { About } from './pages/About';
import { Digitize } from './pages/Digitize';
import { Editor } from './pages/Editor';
import { ExportPage } from './pages/Export';
import { Home } from './pages/Home';
import { HowItWorks } from './pages/HowItWorks';
import { Memories } from './pages/Memories';
import { Scanner } from './pages/Scanner';

const AppShell: React.FC = () => {
  const location = useLocation();
  const isEditor = location.pathname.startsWith('/editor');

  return (
    <div className="paper-grain relative flex min-h-screen flex-col">
      <CustomCursor />
      <Navbar />
      {isEditor ? (
        <Routes>
          <Route path="/editor" element={<Editor />} />
        </Routes>
      ) : (
        <main id="main-content" className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/digitize" element={<Digitize />} />
            <Route path="/scanner" element={<Scanner />} />
            <Route path="/export" element={<ExportPage />} />
            <Route path="/memories" element={<Memories />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/about" element={<About />} />
          </Routes>
        </main>
      )}
      {!isEditor && <Footer />}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <StudioProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </StudioProvider>
    </MotionConfig>
  );
};

export default App;
