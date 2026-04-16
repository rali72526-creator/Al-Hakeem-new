/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Leaf, Stethoscope, Search, Loader2, AlertCircle, LogOut, Shield, UserPlus, Trash2, RefreshCw } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { getTreatment, analyzeRemedy } from './services/gemini';

// --- Types ---
type User = { username: string; role: string; password?: string };

// --- Main App Component ---
export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [deviceId, setDeviceId] = useState<string>('');
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    // Initialize Device ID
    let storedDeviceId = localStorage.getItem('tibb_device_id');
    if (!storedDeviceId) {
      storedDeviceId = crypto.randomUUID();
      localStorage.setItem('tibb_device_id', storedDeviceId);
    }
    setDeviceId(storedDeviceId);

    // Check stored user
    const storedUser = localStorage.getItem('tibb_user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    setIsCheckingAuth(false);
  }, []);

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('tibb_user');
  };

  if (isCheckingAuth) {
    return <div className="min-h-screen flex items-center justify-center bg-[#f8f5f0]"><Loader2 className="w-8 h-8 animate-spin text-[#2d4a22]" /></div>;
  }

  if (!user) {
    return <LoginScreen onLogin={(u) => { setUser(u); localStorage.setItem('tibb_user', JSON.stringify(u)); }} deviceId={deviceId} />;
  }

  return (
    <div className="min-h-screen bg-[#f8f5f0] text-slate-800 font-sans selection:bg-[#2d4a22] selection:text-white pb-12">
      {/* Header */}
      <header className="bg-[#2d4a22] text-[#f8f5f0] py-6 px-4 shadow-lg border-b-4 border-[#d4af37]">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="bg-[#d4af37] p-2 rounded-full shadow-md">
              <Leaf className="w-6 h-6 text-[#2d4a22]" />
            </div>
            <div>
              <h1 className="text-2xl font-bold font-serif tracking-wide">Tibb-e-Luqman AI</h1>
              <p className="text-[#d4af37] text-sm opacity-90">Expert Herbal Treatments</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-sm bg-black/20 px-3 py-1.5 rounded-lg flex items-center gap-2">
              <span className="opacity-80">Logged in as:</span>
              <strong className="text-[#d4af37]">{user.username}</strong>
              {user.role === 'admin' && <Shield className="w-4 h-4 text-[#d4af37]" />}
            </div>
            <button onClick={handleLogout} className="flex items-center gap-2 hover:bg-black/20 px-3 py-1.5 rounded-lg transition-colors text-sm">
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 mt-8">
        {user.role === 'admin' ? (
          <AdminPanel adminUser={user} />
        ) : (
          <TibbApplication />
        )}
      </main>
    </div>
  );
}

// --- Login Screen ---
function LoginScreen({ onLogin, deviceId }: { onLogin: (user: User) => void, deviceId: string }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, clientDeviceId: deviceId })
      });
      const data = await res.json();

      if (data.success) {
        onLogin(data.user);
      } else {
        setError(data.error || 'Login failed');
      }
    } catch (err: any) {
      setError('Network error. Ensure server is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f5f0] flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-200 w-full max-w-md">
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="bg-[#d4af37] p-4 rounded-full mb-4 shadow-md">
            <Leaf className="w-10 h-10 text-[#2d4a22]" />
          </div>
          <h1 className="text-3xl font-bold font-serif text-[#2d4a22]">Tibb-e-Luqman</h1>
          <p className="text-slate-500 mt-2">Sign in to access the expert system</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-700 p-3 rounded-xl flex items-center gap-2 mb-6 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Username</label>
            <input
              type="text" required value={username} onChange={e => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#2d4a22] outline-none bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password" required value={password} onChange={e => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#2d4a22] outline-none bg-slate-50"
            />
          </div>
          <button
            type="submit" disabled={loading}
            className="w-full bg-[#2d4a22] hover:bg-[#1f3317] text-white font-bold py-3.5 rounded-xl transition-colors shadow-md flex justify-center items-center gap-2"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Sign In'}
          </button>
        </form>
        
        <p className="text-xs text-center text-slate-400 mt-6">
          This account will be bound to this specific device upon first login.
        </p>
      </div>
    </div>
  );
}

// --- Admin Panel ---
function AdminPanel({ adminUser }: { adminUser: User }) {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchUsers = async () => {
    try {
      const res = await fetch(`/api/admin/users`, {
        headers: {
          'x-admin-username': adminUser.username,
          'x-admin-password': adminUser.password || ''
        }
      });
      const data = await res.json();
      if (data.success) setUsers(data.users);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    setError(''); setSuccess('');

    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-admin-username': adminUser.username,
          'x-admin-password': adminUser.password || ''
        },
        body: JSON.stringify({
          newUsername,
          newPassword,
          role: 'user'
        })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(`User ${newUsername} created successfully.`);
        setNewUsername(''); setNewPassword('');
        fetchUsers();
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError('Failed to create user.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleResetDevice = async (username: string) => {
    if (!confirm(`Reset device binding for ${username}?`)) return;
    try {
      await fetch(`/api/admin/users/${username}/reset`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-admin-username': adminUser.username,
          'x-admin-password': adminUser.password || ''
        }
      });
      fetchUsers();
    } catch (err) {
      alert('Failed to reset device');
    }
  };

  const handleDeleteUser = async (username: string) => {
    if (!confirm(`Delete user ${username}?`)) return;
    try {
      await fetch(`/api/admin/users/${username}`, {
        method: 'DELETE',
        headers: { 
          'Content-Type': 'application/json',
          'x-admin-username': adminUser.username,
          'x-admin-password': adminUser.password || ''
        }
      });
      fetchUsers();
    } catch (err) {
      alert('Failed to delete user');
    }
  };

  return (
    <div className="grid md:grid-cols-3 gap-8">
      <div className="md:col-span-1 space-y-6">
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
          <h2 className="text-xl font-semibold text-[#2d4a22] mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
            <UserPlus className="w-5 h-5" /> Create New User
          </h2>
          
          {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
          {success && <p className="text-green-600 text-sm mb-3">{success}</p>}

          <form onSubmit={handleCreateUser} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Username</label>
              <input type="text" required value={newUsername} onChange={e => setNewUsername(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <input type="text" required value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50" />
            </div>
            <button type="submit" disabled={isCreating} className="w-full bg-[#d4af37] text-[#2d4a22] font-bold py-2.5 rounded-lg">
              {isCreating ? 'Creating...' : 'Create User'}
            </button>
          </form>
        </div>
      </div>

      <div className="md:col-span-2">
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
          <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-3">
            <h2 className="text-xl font-semibold text-[#2d4a22]">Manage Users</h2>
            <button onClick={fetchUsers} className="text-slate-500 hover:text-[#2d4a22]"><RefreshCw className="w-5 h-5" /></button>
          </div>
          
          {loading ? <p>Loading users...</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 rounded-tl-lg">Username</th>
                    <th className="px-4 py-3">Password</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Device Bound</th>
                    <th className="px-4 py-3 rounded-tr-lg text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map(u => (
                    <tr key={u.username} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium">{u.username}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{u.password}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 rounded-full text-xs ${u.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {u.isBound ? <span className="text-green-600 font-medium">Yes</span> : <span className="text-slate-400">No</span>}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {u.isBound && (
                          <button onClick={() => handleResetDevice(u.username)} className="text-orange-500 hover:text-orange-700 text-xs underline">
                            Unbind Device
                          </button>
                        )}
                        {u.username !== 'admin' && (
                          <button onClick={() => handleDeleteUser(u.username)} className="text-red-500 hover:text-red-700 p-1">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// --- Tibb Application (Original App Content) ---
function TibbApplication() {
  const [activeTab, setActiveTab] = useState<'treatment' | 'remedy'>('treatment');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [age, setAge] = useState('');
  const [city, setCity] = useState('');
  const [condition, setCondition] = useState('');
  const [remedyInput, setRemedyInput] = useState('');

  const handleTreatmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!age || !city || !condition) return;
    setLoading(true); setError(null); setResult(null);
    try {
      const response = await getTreatment(age, city, condition);
      setResult(response || "No response received.");
    } catch (err) {
      setError("An error occurred while fetching the treatment. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleRemedySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remedyInput) return;
    setLoading(true); setError(null); setResult(null);
    try {
      const response = await analyzeRemedy(remedyInput);
      setResult(response || "No response received.");
    } catch (err) {
      setError("An error occurred while analyzing the remedy. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row gap-2 mb-8 bg-white p-2 rounded-2xl shadow-sm border border-slate-200">
        <button
          onClick={() => { setActiveTab('treatment'); setResult(null); setError(null); }}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-medium transition-all duration-200 ${
            activeTab === 'treatment' ? 'bg-[#2d4a22] text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Stethoscope className="w-5 h-5" /> Get Treatment (علاج)
        </button>
        <button
          onClick={() => { setActiveTab('remedy'); setResult(null); setError(null); }}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-medium transition-all duration-200 ${
            activeTab === 'remedy' ? 'bg-[#2d4a22] text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Search className="w-5 h-5" /> Analyze Remedy (نسخہ کی پہچان)
        </button>
      </div>

      <div className="grid md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-6">
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
            {activeTab === 'treatment' ? (
              <form onSubmit={handleTreatmentSubmit} className="space-y-5">
                <h2 className="text-xl font-semibold text-[#2d4a22] mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">Patient Details</h2>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Patient Age (عمر)</label>
                  <input type="text" required value={age} onChange={(e) => setAge(e.target.value)} placeholder="e.g., 45 years" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#2d4a22] outline-none bg-slate-50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">City (شہر)</label>
                  <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g., Lahore" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#2d4a22] outline-none bg-slate-50" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Condition/Symptoms (بیماری کی نوعیت)</label>
                  <textarea required value={condition} onChange={(e) => setCondition(e.target.value)} placeholder="Describe the disease..." rows={4} className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#2d4a22] outline-none bg-slate-50 resize-none" />
                </div>
                <button type="submit" disabled={loading} className="w-full bg-[#d4af37] hover:bg-[#c5a028] text-[#2d4a22] font-bold py-3.5 px-6 rounded-xl transition-colors shadow-sm disabled:opacity-70 flex justify-center items-center gap-2">
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Get Prescription'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRemedySubmit} className="space-y-5">
                <h2 className="text-xl font-semibold text-[#2d4a22] mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">Remedy Details</h2>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Enter Remedy/Nuskha (نسخہ درج کریں)</label>
                  <textarea required value={remedyInput} onChange={(e) => setRemedyInput(e.target.value)} placeholder="e.g., Honey with black seed oil..." rows={6} className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#2d4a22] outline-none bg-slate-50 resize-none" />
                </div>
                <button type="submit" disabled={loading} className="w-full bg-[#d4af37] hover:bg-[#c5a028] text-[#2d4a22] font-bold py-3.5 px-6 rounded-xl transition-colors shadow-sm disabled:opacity-70 flex justify-center items-center gap-2">
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Analyze Remedy'}
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="md:col-span-7">
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 min-h-[400px] flex flex-col">
            <h2 className="text-xl font-semibold text-[#2d4a22] mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">Expert Recommendation (تجویز)</h2>
            <div className="flex-1">
              {loading ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4 py-12">
                  <Loader2 className="w-10 h-10 animate-spin text-[#d4af37]" />
                  <p className="animate-pulse">Consulting the wisdom of Tibb-e-Luqman...</p>
                </div>
              ) : error ? (
                <div className="bg-red-50 text-red-700 p-4 rounded-xl flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                  <p>{error}</p>
                </div>
              ) : result ? (
                <div className="prose prose-slate max-w-none prose-headings:text-[#2d4a22] prose-a:text-[#d4af37] prose-strong:text-[#2d4a22] prose-ul:list-disc prose-ol:list-decimal text-right" dir="rtl">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{result}</ReactMarkdown>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4 py-12 text-center">
                  <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-2">
                    <Leaf className="w-10 h-10 text-slate-300" />
                  </div>
                  <p>Fill out the form and submit to receive an expert recommendation based on Tibb-e-Luqman.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

