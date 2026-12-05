import React from 'react';
import {WifiOff} from 'lucide-react';
import {useApp} from '../context/AppContext';

export const OfflineIndicator: React.FC = () => {
  const {isOnline, storageNotice, dismissStorageNotice} = useApp();

  return (
    <>
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-zinc-950/95 px-3.5 py-2 text-xs font-medium text-amber-300 shadow-lg"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Modo offline ativo — recursos locais disponíveis (recordes salvos apenas localmente).</span>
        </div>
      )}

      {storageNotice && (
        <div className="fixed right-4 bottom-4 z-40 flex max-w-sm items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-zinc-900 px-3.5 py-2.5 text-xs text-amber-200 shadow-lg">
          <span>{storageNotice}</span>
          <button type="button" onClick={dismissStorageNotice} className="shrink-0 font-semibold text-white">
            OK
          </button>
        </div>
      )}
    </>
  );
};
