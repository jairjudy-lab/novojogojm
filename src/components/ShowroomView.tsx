import React from 'react';
import {Clock, Compass, ExternalLink, Instagram, MapPin, MessageCircle, Store, Wrench} from 'lucide-react';
import {useApp} from '../context/AppContext';

const DIFFERENTIATORS = [
  {
    title: 'Especialização em Baterias',
    desc: 'Atendimento técnico dedicado exclusivamente ao universo da bateria acústica e eletrônica.',
  },
  {
    title: 'Instrumentos Vintage e Seminovos',
    desc: 'Curadoria criteriosa de peças históricas, séries clássicas e raridades de colecionador.',
  },
  {
    title: 'Variedade de Instrumentos',
    desc: 'Kits completos, caixas, pratos, ferragens, peles e acessórios selecionados.',
  },
  {
    title: 'Atendimento Pessoal e Negociação Direta',
    desc: 'Consultoria direta para encontrar o instrumento ideal para o seu estilo e orçamento.',
  },
  {
    title: 'Luthieria e Restauração',
    desc: 'Serviços especializados de restauração estrutural, bordas, ferragens e conservação vintage.',
  },
];

export const ShowroomView: React.FC = () => {
  const {settings, setActiveSection} = useApp();

  const whatsappUrl = settings.whatsapp
    ? `https://wa.me/${settings.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
        'Olá JM DRUMS ABC! Gostaria de agendar uma visita ou saber mais sobre o showroom.',
      )}`
    : null;

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
      {/* Institutional Hero */}
      <section className="grid gap-8 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
        <div className="space-y-4 lg:col-span-7">
          <div className="text-xs font-semibold tracking-wider text-amber-400 uppercase">Showroom Oficial</div>
          <h1 className="font-display text-4xl font-bold text-white uppercase sm:text-5xl">
            {settings.companyName}
          </h1>
          <p className="text-sm leading-relaxed text-zinc-300 sm:text-base">{settings.showroomIntro}</p>

          <div className="flex flex-wrap gap-3 pt-2">
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <MessageCircle className="h-4 w-4" />
                Falar no WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={() => setActiveSection('catalog')}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
            >
              <Store className="h-4 w-4" />
              Explorar Catálogo
            </button>
            {settings.virtualTour360Url && (
              <a
                href={settings.virtualTour360Url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-xs font-medium text-zinc-200 hover:border-amber-500"
              >
                <Compass className="h-4 w-4 text-amber-400" />
                Visita Virtual 360°
              </a>
            )}
          </div>
        </div>

        {/* Contact & Location Box (Strictly Admin-Configured) */}
        <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-5 text-xs lg:col-span-5">
          <h2 className="text-sm font-semibold text-white">Informações do Showroom</h2>

          <div className="flex items-start gap-2.5 text-zinc-300">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>{settings.address || 'Endereço a ser configurado pelo administrador.'}</span>
          </div>
          <div className="flex items-start gap-2.5 text-zinc-300">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>{settings.hours || 'Horários de atendimento a serem configurados pelo administrador.'}</span>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {settings.googleMapsUrl && (
              <a
                href={settings.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-200 hover:border-amber-500"
              >
                <MapPin className="h-3.5 w-3.5 text-amber-400" />
                Abrir no Google Maps
              </a>
            )}
            {settings.instagram && (
              <a
                href={settings.instagram.startsWith('http') ? settings.instagram : `https://instagram.com/${settings.instagram.replace('@', '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-200 hover:border-amber-500"
              >
                <Instagram className="h-3.5 w-3.5 text-amber-400" />
                Instagram
              </a>
            )}
            {settings.externalCatalogUrl && (
              <a
                href={settings.externalCatalogUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-200 hover:border-amber-500"
              >
                <ExternalLink className="h-3.5 w-3.5 text-amber-400" />
                Catálogo Externo
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Differentiators */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-white uppercase">Diferenciais JM DRUMS ABC</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DIFFERENTIATORS.map((d) => (
            <div key={d.title} className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
              <Wrench className="h-5 w-5 text-amber-400" />
              <h3 className="mt-3 text-sm font-semibold text-white">{d.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">{d.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Admin-Registered Showroom Photos & Videos */}
      {(settings.showroomPhotos.length > 0 || settings.showroomVideos.length > 0) && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-white uppercase">Galeria do Showroom</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {settings.showroomPhotos.map((photoUrl, idx) => (
              <div key={`${photoUrl}-${idx}`} className="aspect-[4/3] overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                <img
                  src={photoUrl}
                  alt={`Showroom ${settings.companyName} ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            ))}
          </div>
          {settings.showroomVideos.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              {settings.showroomVideos.map((videoUrl, idx) => (
                <div key={`${videoUrl}-${idx}`} className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                  <a
                    href={videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-amber-400 hover:underline"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Assistir vídeo oficial do showroom #{idx + 1}
                  </a>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
