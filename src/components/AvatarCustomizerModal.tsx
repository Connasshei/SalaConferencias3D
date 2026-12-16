import { useState } from 'react';
import { X } from 'lucide-react';
import type { AvatarConfig, PlayerProfile } from '../shared/types';

interface AvatarCustomizerModalProps {
  player: PlayerProfile;
  onClose: () => void;
  onSave: (avatar: AvatarConfig) => Promise<void>;
}

const SHIRT_COLORS = ['#2563eb', '#0f766e', '#b45309', '#4338ca', '#dc2626', '#0f172a'];
const SKIN_COLORS = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
const HAIR_COLORS = ['#1c1917', '#451a03', '#7c2d12', '#d97706', '#64748b'];

export function AvatarCustomizerModal({ player, onClose, onSave }: AvatarCustomizerModalProps) {
  const [avatar, setAvatar] = useState<AvatarConfig>({ ...player.avatar });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(avatar);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="avatar-modal-title"
        className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h2 id="avatar-modal-title" className="text-base font-semibold text-slate-900">
              Personalizar avatar 3D
            </h2>
            <p className="text-xs text-slate-500">Rol asignado: {player.teamRole}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor de avatar"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3.5">
          <div>
            <span className="block text-xs font-medium text-slate-700">Color de camisa</span>
            <div className="mt-1.5 flex gap-2">
              {SHIRT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Camisa ${hex}`}
                  onClick={() => setAvatar((a) => ({ ...a, shirtColor: hex }))}
                  className={`h-7 w-7 rounded-md border-2 ${
                    avatar.shirtColor === hex ? 'border-slate-900 scale-105' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700">Tono de piel</span>
            <div className="mt-1.5 flex gap-2">
              {SKIN_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Piel ${hex}`}
                  onClick={() => setAvatar((a) => ({ ...a, skinColor: hex }))}
                  className={`h-7 w-7 rounded-md border-2 ${
                    avatar.skinColor === hex ? 'border-slate-900 scale-105' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700">Color de cabello</span>
            <div className="mt-1.5 flex gap-2">
              {HAIR_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Cabello ${hex}`}
                  onClick={() => setAvatar((a) => ({ ...a, hairColor: hex }))}
                  className={`h-7 w-7 rounded-md border-2 ${
                    avatar.hairColor === hex ? 'border-slate-900 scale-105' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="avatar-accessory-select" className="block text-xs font-medium text-slate-700">
              Accesorio
            </label>
            <select
              id="avatar-accessory-select"
              value={avatar.accessory}
              onChange={(e) =>
                setAvatar((a) => ({ ...a, accessory: e.target.value as AvatarConfig['accessory'] }))
              }
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900"
            >
              <option value="none">Sin accesorio</option>
              <option value="glasses">Lentes ejecutivos</option>
              <option value="headphones">Audífonos de sala</option>
              <option value="cap">Gorra de equipo</option>
              <option value="visor">Visor táctico</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Aplicar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
