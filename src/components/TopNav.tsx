import React, {useState} from 'react';
import {Download, Menu, X} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {usePWAInstall} from '../hooks/usePWAInstall';
import type {AppSectionId} from '../types/domain';

const NAV_LINKS: Array<{id: AppSectionId; label: string}> = [
  {id: 'hub', label: 'Início'},
  {id: 'free-drum', label: 'Bateria Livre'},
  {id: 'rhythm', label: 'Desafio Rítmico'},
  {id: 'catalog', label: 'Catálogo'},
  {id: 'showroom', label: 'Showroom'},
];

export const TopNav: React.FC = () => {
  const {activeSection, setActiveSection, settings} = useApp();
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const navigate = (id: AppSectionId) => {
    setActiveSection(id);
    setMobileOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#09090b]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
          {/* Zone 1: Brand Title / Official Logo */}
          <button
            type="button"
            onClick={() => navigate('hub')}
            className="flex shrink-0 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={settings.companyName}
                referrerPolicy="no-referrer"
                className="h-8 w-auto max-w-[140px] object-contain"
              />
            ) : (
              <span className="font-display text-xl font-bold tracking-wide whitespace-nowrap text-white">
                {settings.companyName}
              </span>
            )}
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden items-center gap-6 md:flex" aria-label="Navegação principal">
            {NAV_LINKS.map((link) => {
              const active = activeSection === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => navigate(link.id)}
                  className={`shrink-0 border-b-2 py-1 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    active
                      ? 'border-amber-400 text-white'
                      : 'border-transparent text-zinc-400 hover:border-zinc-600 hover:text-zinc-100'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action (+ PWA install if available) */}
          <div className="flex shrink-0 items-center gap-3">
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={() => void install()}
                className="hidden items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-zinc-200 transition hover:border-amber-500/50 hover:text-white sm:inline-flex"
              >
                <Download className="h-3.5 w-3.5 text-amber-400" />
                Instalar App
              </button>
            )}
            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="hidden items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-zinc-200 transition hover:border-amber-500/50 sm:inline-flex"
              >
                <Download className="h-3.5 w-3.5 text-amber-400" />
                Instalar no iOS
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate(activeSection === 'free-drum' ? 'hub' : 'free-drum')}
              className="hidden rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold whitespace-nowrap text-zinc-950 transition hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-white sm:inline-flex"
            >
              {activeSection === 'free-drum' ? 'Menu Principal' : 'Tocar Agora'}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200 md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown menu */}
        {mobileOpen && (
          <div className="border-t border-zinc-800 bg-zinc-950 px-4 py-3 md:hidden">
            <div className="grid grid-cols-2 gap-2">
              {NAV_LINKS.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => navigate(link.id)}
                  className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                    activeSection === link.id
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                  }`}
                >
                  {link.label}
                </button>
              ))}
              {!isInstalled && isInstallable && (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="col-span-2 flex items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-sm font-medium text-amber-300"
                >
                  <Download className="h-4 w-4" />
                  Instalar aplicativo
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-zinc-100">
            <h3 className="text-base font-semibold text-white">Instalar no iPhone / iPad</h3>
            <p className="mt-2 text-sm text-zinc-300">
              1. Toque no ícone de <strong>Compartilhar</strong> na barra do Safari.
              <br />
              2. Role para baixo e selecione <strong>Adicionar à Tela de Início</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full rounded-lg bg-amber-500 py-2 text-xs font-semibold text-zinc-950"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};
