import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Signup from './pages/Signup';
import Main from './pages/Main';
import Login from './pages/Login';
import Player from './pages/Player';
import Upload from './pages/Upload';
import Profile from './pages/Profile';
import Courses from './pages/Courses';
import Quiz from './pages/Quiz';
import Translation from './pages/Translation';
import Start from './pages/Start'
import UserMain from './pages/UserMain'
import Stats from './pages/Stats'
import TranslationLetters from './pages/TranslationLetters.jsx'
import AdminQuiz from './pages/AdminQuiz';
import AdminSettings from './pages/AdminSettings';
import Roadmap from './pages/Roadmap';
import AdminRoadmap from './pages/AdminRoadmap';
  

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
      <Route path="/" element={<Start />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/Courses" element={<Courses />} /> 
        <Route path="/upload" element={<Upload />} /> 
        <Route path="/profile" element={<Profile />} /> 
        <Route path="/Player" element={<Player />} /> 
        <Route path="/Translation" element={<Translation/>} /> 
        <Route path="/Quiz" element={<Quiz/>} /> 
        <Route path="/Main" element={<Main/>} />
        <Route path="/UserMain" element={<UserMain />} />
        <Route path="/Stats" element={<Stats />} />
        <Route path="/TranslationLetters" element={<TranslationLetters />} />
        <Route path="/AdminQuiz" element={<AdminQuiz />} />
        <Route path="/AdminSettings" element={<AdminSettings />} />
        <Route path="/Roadmap" element={<Roadmap />} />
        <Route path="/AdminRoadmap" element={<AdminRoadmap />} />
        
      </Routes>
    </BrowserRouter>
  );
}
