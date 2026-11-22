import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  User,
  Mail,
  Camera,
  Lock,
  Save,
  CheckCircle2,
  AlertCircle,
  Shield,
  GraduationCap,
  BookOpen,
} from 'lucide-react';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [formData, setFormData] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    bio: user?.bio || '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSuccessMsg('');
    setErrorMsg('');
    setLoading(true);

    try {
      const payload = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        bio: formData.bio,
      };
      if (formData.password.trim()) {
        payload.password = formData.password.trim();
      }
      const updated = await api.updateProfile(payload);
      updateUser(updated);
      setSuccessMsg('Profil mis à jour avec succès.');
      setFormData({ ...formData, password: '' });
    } catch (err) {
      setErrorMsg(err.message || 'Erreur lors de la mise à jour.');
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    setErrorMsg('');
    try {
      const updated = await api.uploadAvatar(file);
      updateUser(updated);
      setSuccessMsg('Photo de profil mise à jour !');
    } catch (err) {
      setErrorMsg(err.message || 'Erreur lors du téléchargement de l\'avatar.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          Mon Profil & Paramètres
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Gérez vos informations personnelles, votre photo et vos préférences de sécurité.
        </p>
      </div>

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-sm flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Left: Avatar & Role Summary Card */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-center flex flex-col items-center">
          <div className="relative group">
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt="Avatar"
                className="w-28 h-28 rounded-full object-cover ring-4 ring-teal-500/30 shadow-md"
              />
            ) : (
              <div className="w-28 h-28 rounded-full bg-gradient-to-tr from-teal-500 to-indigo-600 flex items-center justify-center text-white text-3xl font-bold shadow-md">
                {user?.first_name?.[0]?.toUpperCase() || 'U'}
              </div>
            )}

            <label className="absolute bottom-0 right-0 p-2 rounded-full bg-teal-600 text-white shadow-lg cursor-pointer hover:bg-teal-500 transition-colors">
              <Camera className="w-4 h-4" />
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                disabled={uploadingAvatar}
                className="hidden"
              />
            </label>
          </div>

          <h3 className="mt-4 font-bold text-lg text-slate-900 dark:text-white">
            {user?.first_name} {user?.last_name}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>

          <div className="mt-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
              {user?.role === 'admin' ? (
                <Shield className="w-3.5 h-3.5 text-rose-500" />
              ) : user?.role === 'enseignant' ? (
                <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />
              ) : (
                <BookOpen className="w-3.5 h-3.5 text-teal-500" />
              )}
              <span className="capitalize">{user?.role}</span>
            </span>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 w-full text-left">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Bio personnelle
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 italic leading-relaxed">
              "{user?.bio || 'Aucune description personnelle renseignée.'}"
            </p>
          </div>
        </div>

        {/* Right: Profile Edit Form */}
        <div className="md:col-span-2 p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-6">
            Modifier mes informations
          </h3>

          <form onSubmit={handleUpdate} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Prénom
                </label>
                <input
                  type="text"
                  required
                  value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nom
                </label>
                <input
                  type="text"
                  required
                  value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Description personnelle (Bio)
              </label>
              <textarea
                rows={3}
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                placeholder="Parlez de vos centres d'intérêt, compétences et objectifs..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nouveau mot de passe (laisser vide pour ne pas modifier)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="Min. 8 car. (1 minuscule, 1 majuscule, 1 chiffre, 1 spécial)"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-500 hover:to-indigo-500 text-white font-semibold shadow-md shadow-teal-500/20 disabled:opacity-50 flex items-center gap-2 transition-all"
              >
                <Save className="w-4 h-4" />
                <span>{loading ? 'Enregistrement...' : 'Sauvegarder les modifications'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
