import React from 'react';
import { X } from 'lucide-react';
import { useAuth } from './AuthContext';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onExploreDemo: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  onSuccess,
  onExploreDemo,
}) => {
  const { signInWithGoogle, authError } = useAuth();
  if (!open) return null;

  const handleGoogle = async () => {
    const profile = await signInWithGoogle();
    if (profile) {
      onSuccess();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-7 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-zinc-900">
              Welcome to MENUVERSE
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Sign in with Google to launch and manage your isolated restaurant workspace.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <button
          onClick={handleGoogle}
          className="mt-6 w-full rounded-lg bg-teal-700 px-4 py-3 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
        >
          Continue with Google
        </button>

        {authError && <p className="mt-3 text-xs text-red-600">{authError}</p>}

        <div className="mt-6 border-t border-zinc-200 pt-5 text-center">
          <p className="text-xs text-zinc-500">Just exploring?</p>
          <button
            onClick={() => {
              onClose();
              onExploreDemo();
            }}
            className="mt-1.5 text-sm font-medium text-zinc-800 underline underline-offset-4 hover:text-zinc-950 cursor-pointer"
          >
            Open Cafe Bliss Demo Workspace
          </button>
        </div>
      </div>
    </div>
  );
};
