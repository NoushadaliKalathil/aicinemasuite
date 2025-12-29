import React, { useState, useEffect, useRef } from 'react';
import { ProjectInfo, Slide, ViewMode, ShowcaseScene, ProjectType, Character, Poster, ServiceType, StudioTab, AudioAsset, VideoAsset, UserProfile, ToastMessage, ToastType, LocalFileHandle } from './types';
import { generateSlideContent, generateVisualPrompt, generateSlideImage, generateNextShowcaseScene } from './services/geminiService';
import { ProjectIO } from './services/ProjectIO';
import { auth, db, subscribeToCredits } from './services/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

// Components
import { SetupView } from './components/SetupView';
import { StudioView } from './components/StudioView';
import { PresentationView } from './components/PresentationView';
import { StoryboardPresentation } from './components/StoryboardPresentation';
import { ProfileView } from './components/ProfileView';
import { AdminView } from './components/AdminView';
import { FAQOverlay } from './components/FAQOverlay';
import { AuthScreen } from './components/AuthScreen';
import { FeedbackModal } from './components/FeedbackModal'; 
import { AIChatBot } from './components/AIChatBot'; 
import { ToastContainer } from './components/ToastContainer';
import { ICONS, DICTIONARY, SLIDE_TEMPLATES_BY_TYPE } from './constants';
import { Button } from './components/Button';

const getInitialProjectState = (): ProjectInfo => ({
  title: "",
  genre: "",
  logline: "",
  director: "",
  language: 'en',
  fullScript: "",
  projectType: ProjectType.FEATURE_FILM,
  serviceType: ServiceType.PITCH_DECK,
  showcaseScenes: [],
  characters: [],
  posters: [],
  audioAssets: [],
  videos: [],
  castList: [],
  crewList: [
    { id: 'c1', role: 'Director', name: '' },
    { id: 'c2', role: 'Screenwriter', name: '' },
    { id: 'c3', role: 'Producer', name: '' },
    { id: 'c4', role: 'Cinematographer (DOP)', name: '' },
    { id: 'c5', role: 'Editor', name: '' }
  ],
  vaultItems: []
});

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.SETUP);
  const [presentationType, setPresentationType] = useState<'DECK' | 'STORYBOARD'>('DECK');
  const [setupStep, setSetupStep] = useState<'SERVICES' | 'CATEGORY' | 'DETAILS'>('SERVICES');
  const [project, setProject] = useState<ProjectInfo>(getInitialProjectState());
  const [slides, setSlides] = useState<Slide[]>([]);
  const [activeSlideId, setActiveSlideId] = useState<string | null>(null);
  const [initialStudioTab, setInitialStudioTab] = useState<StudioTab>('DECK');
  const [activeStudioTab, setActiveStudioTab] = useState<StudioTab>('DECK');
  const [hasSavedProject, setHasSavedProject] = useState(false);
  const [showFAQ, setShowFAQ] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false); 
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [fileHandle, setFileHandle] = useState<LocalFileHandle | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Firebase Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const userSnap = await getDoc(userRef);
        
        if (userSnap.exists()) {
          const userData = userSnap.data();
          setCurrentUser({
            name: userData.name,
            email: userData.email,
            role: userData.role,
            credits: userData.credits,
            uid: firebaseUser.uid
          } as any);
          setIsAuthenticated(true);
          
          subscribeToCredits(firebaseUser.uid, (newCredits) => {
            setCurrentUser(prev => prev ? { ...prev, credits: newCredits } : null);
          });
        }
      } else {
        setIsAuthenticated(false);
        setCurrentUser(null);
      }
      setAuthChecked(true);
    });
    return () => unsubscribe();
  }, []);

  const addToast = (title: string, type: ToastType = 'info', message?: string) => {
    const id = Date.now().toString();
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => setToasts((prev) => prev.filter(t => t.id !== id)), 4000);
  };

  const removeToast = (id: string) => setToasts((prev) => prev.filter(t => t.id !== id));

  const handleLogout = async () => {
    await signOut(auth);
    setProject(getInitialProjectState());
    setSlides([]);
    setViewMode(ViewMode.SETUP);
  };

  const handleUpdateUser = (updates: Partial<UserProfile>) => {
    if (!currentUser) return;
    setCurrentUser({ ...currentUser, ...updates });
    addToast("Profile updated", 'success');
  };

  if (!authChecked) return null;

  if (!isAuthenticated) {
     return (
       <>
         <AuthScreen onLogin={() => {}} />
         {showFAQ && <FAQOverlay onClose={() => setShowFAQ(false)} />}
       </>
     );
  }

  const handleCreateProject = (targetTab: StudioTab) => {
    if (!project.title) return;
    const templates = SLIDE_TEMPLATES_BY_TYPE[project.projectType] || SLIDE_TEMPLATES_BY_TYPE[ProjectType.FEATURE_FILM];
    if (slides.length === 0) {
        const initialSlides: Slide[] = templates.map((tpl, index) => ({
        id: `slide-${Date.now()}-${index}`,
        title: tpl.title,
        description: tpl.description,
        placeholder: tpl.placeholderText,
        content: "",
        imagePrompt: "",
        imageUrl: null
        }));
        setSlides(initialSlides);
        setActiveSlideId(initialSlides[0].id);
    }
    setInitialStudioTab(targetTab);
    setActiveStudioTab(targetTab);
    setViewMode(ViewMode.STUDIO);
  };

  return (
    <div className="relative font-sans text-zinc-200 selection:bg-amber-500/30">
      <ToastContainer toasts={toasts} removeToast={removeToast} />
      <AIChatBot />
      
      {viewMode === ViewMode.SETUP && (
        <SetupView 
          project={project} setProject={setProject} onStart={handleCreateProject} step={setupStep} setStep={setSetupStep}
        />
      )}

      {viewMode === ViewMode.STUDIO && (
        <StudioView 
          project={project} slides={slides} activeSlideId={activeSlideId} setActiveSlideId={setActiveSlideId}
          onUpdateSlide={(id, u) => setSlides(slides.map(s => s.id === id ? {...s, ...u} : s))}
          onAddSlide={() => {}} 
          onPresentationMode={(t) => { setPresentationType(t || 'DECK'); setViewMode(ViewMode.PRESENTATION); }}
          onStructureMode={() => setViewMode(ViewMode.SETUP)}
          onGoHome={() => setViewMode(ViewMode.SETUP)}
          onDragStart={() => {}} onDragOver={() => {}} onDrop={() => {}}
          onGenerateContent={() => {}} isGeneratingContent={false}
          onAutoPrompt={() => {}} isGeneratingPrompt={false}
          onGenerateImage={() => {}} isGeneratingImage={false}
          onFileUpload={() => {}}
          showcaseScenes={project.showcaseScenes || []}
          onGenerateNextScene={() => {}} isGeneratingScene={false}
          onUpdateScene={() => {}}
          onAddCharacter={(c) => setProject({...project, characters: [...(project.characters || []), c]})}
          onUpdateCharacter={() => {}}
          onAddPoster={(p) => setProject({...project, posters: [...(project.posters || []), p]})}
          onUpdatePoster={() => {}}
          onAddAudio={() => {}} onAddVideo={() => {}} onDeleteVideo={() => {}}
          initialTab={initialStudioTab} onTabChange={(t) => setActiveStudioTab(t)}
          onOpenProfile={() => setViewMode(ViewMode.PROFILE)}
          onOpenAdmin={() => setViewMode(ViewMode.ADMIN)}
          onLogout={handleLogout} onOpenFAQ={() => setShowFAQ(true)}
          currentUser={currentUser}
          onUpdateProject={(u) => setProject({...project, ...u})}
        />
      )}

      {viewMode === ViewMode.PROFILE && <ProfileView onBack={() => setViewMode(ViewMode.STUDIO)} user={currentUser} onUpdateUser={handleUpdateUser} />}
      {viewMode === ViewMode.ADMIN && <AdminView project={project} setProject={setProject} slides={slides} setSlides={setSlides} onBack={() => setViewMode(ViewMode.STUDIO)} user={currentUser} />}
    </div>
  );
};

export default App;
