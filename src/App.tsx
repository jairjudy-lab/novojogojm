import React from 'react';
import {AdminPanel} from './components/AdminPanel';
import {CatalogView} from './components/CatalogView';
import {ChampionshipsView} from './components/ChampionshipsView';
import {CinematicIntro} from './components/CinematicIntro';
import {DrummerQuiz} from './components/DrummerQuiz';
import {ErrorBoundary} from './components/ErrorBoundary';
import {FreeDrumSimulator} from './components/FreeDrumSimulator';
import {GuessTheDrum} from './components/GuessTheDrum';
import {LegendMode} from './components/LegendMode';
import {MainHub} from './components/MainHub';
import {MyCollection} from './components/MyCollection';
import {OfflineIndicator} from './components/OfflineIndicator';
import {RhythmChallenge} from './components/RhythmChallenge';
import {SettingsView} from './components/SettingsView';
import {ShowroomView} from './components/ShowroomView';
import {TopNav} from './components/TopNav';
import {WorldRankings} from './components/WorldRankings';
import {AppProvider, useApp} from './context/AppContext';

const ActiveModule: React.FC = () => {
  const {activeSection, setActiveSection} = useApp();

  const renderSection = () => {
    switch (activeSection) {
      case 'hub':
        return <MainHub />;
      case 'free-drum':
        return <FreeDrumSimulator />;
      case 'rhythm':
        return <RhythmChallenge />;
      case 'guess-drum':
        return <GuessTheDrum />;
      case 'quiz':
        return <DrummerQuiz />;
      case 'collection':
        return <MyCollection />;
      case 'legend':
        return <LegendMode />;
      case 'championships':
        return <ChampionshipsView />;
      case 'rankings':
        return <WorldRankings />;
      case 'catalog':
        return <CatalogView />;
      case 'showroom':
        return <ShowroomView />;
      case 'settings':
        return <SettingsView />;
      case 'admin':
        return <AdminPanel />;
      default:
        return <MainHub />;
    }
  };

  return (
    <ErrorBoundary moduleName={activeSection} onReset={() => setActiveSection('hub')}>
      {renderSection()}
    </ErrorBoundary>
  );
};

const AppShell: React.FC = () => {
  const {profile, settings, setActiveSection} = useApp();

  return (
    <div className={`flex min-h-screen flex-col bg-[#09090b] text-zinc-100 ${profile.reducedMotion ? 'reduced-motion' : ''}`}>
      <CinematicIntro />
      <TopNav />
      <main className="flex-1">
        <ActiveModule />
      </main>
      <footer className="border-t border-zinc-800/80 bg-[#09090b] px-4 py-6 text-xs text-zinc-500 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div>
            <strong className="text-zinc-300">{settings.companyName}</strong> · {settings.slogan}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => setActiveSection('showroom')} className="hover:text-zinc-200">
              Showroom
            </button>
            <button type="button" onClick={() => setActiveSection('catalog')} className="hover:text-zinc-200">
              Catálogo
            </button>
            <button type="button" onClick={() => setActiveSection('settings')} className="hover:text-zinc-200">
              Configurações
            </button>
            <button type="button" onClick={() => setActiveSection('admin')} className="hover:text-zinc-200">
              Administração
            </button>
          </div>
        </div>
      </footer>
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary moduleName="JM DRUMS CHALLENGE">
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
