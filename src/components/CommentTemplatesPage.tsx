import { useState } from 'react';
import { MessageSquare, Plus, Trash2, Copy } from 'lucide-react';
import type { CommentTemplate } from '../types';

function generateId() {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
}

const STORAGE_KEY = 'mmb-sites-comments';

function loadTemplates(): CommentTemplate[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return [];
}

function saveTemplates(data: CommentTemplate[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

const CATEGORIES = ['General', 'Appreciation', 'Question', 'Feedback', 'Technical', 'Casual'];

export default function CommentTemplatesPage() {
  const [templates, setTemplates] = useState<CommentTemplate[]>(loadTemplates());
  const [showAdd, setShowAdd] = useState(false);
  const [filterCategory, setFilterCategory] = useState('all');

  const addTemplate = (text: string, category: string) => {
    const entry: CommentTemplate = { id: generateId(), text, category, usedCount: 0 };
    const next = [...templates, entry];
    setTemplates(next);
    saveTemplates(next);
  };

  const deleteTemplate = (id: string) => {
    const next = templates.filter(t => t.id !== id);
    setTemplates(next);
    saveTemplates(next);
  };

  const filtered = filterCategory === 'all' ? templates : templates.filter(t => t.category === filterCategory);

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <MessageSquare size={20} className="text-yellow-400" />
          <span className="text-white font-medium">Comment Templates ({templates.length})</span>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-3 py-2 bg-yellow-600 rounded-lg text-white text-xs hover:bg-yellow-500">
          <Plus size={12} /> Add Template
        </button>
      </div>

      <p className="text-gray-500 text-xs">
        Pre-saved comments for blog posts. These will be randomly picked when commenting is enabled for a profile.
      </p>

      {/* Filter */}
      <div className="flex items-center gap-2">
        <button onClick={() => setFilterCategory('all')}
          className={`px-2.5 py-1 rounded-lg text-xs border ${filterCategory === 'all' ? 'bg-yellow-600/20 border-yellow-600/40 text-yellow-400' : 'bg-gray-800 border-gray-700 text-gray-400'}`}>
          All
        </button>
        {CATEGORIES.map(cat => (
          <button key={cat} onClick={() => setFilterCategory(cat)}
            className={`px-2.5 py-1 rounded-lg text-xs border ${filterCategory === cat ? 'bg-yellow-600/20 border-yellow-600/40 text-yellow-400' : 'bg-gray-800 border-gray-700 text-gray-400'}`}>
            {cat}
          </button>
        ))}
      </div>

      {/* Templates */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-gray-500">
          <MessageSquare size={48} className="mb-4 opacity-30" />
          <p className="text-sm">No templates yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map(t => (
            <div key={t.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-gray-300 text-sm flex-1">{t.text}</p>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => navigator.clipboard.writeText(t.text)} className="p-1 hover:bg-gray-800 rounded text-gray-500 hover:text-gray-300">
                    <Copy size={12} />
                  </button>
                  <button onClick={() => deleteTemplate(t.id)} className="p-1 hover:bg-red-900/30 rounded text-red-400">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-xs px-1.5 py-0.5 bg-gray-800 border border-gray-700 rounded text-gray-400">{t.category}</span>
                <span className="text-xs text-gray-600">Used: {t.usedCount}x</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => setShowAdd(false)}>
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h2 className="text-white font-semibold mb-4">Add Comment Template</h2>
            <AddTemplateForm onAdd={addTemplate} onClose={() => setShowAdd(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

function AddTemplateForm({ onAdd, onClose }: { onAdd: (text: string, category: string) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const [category, setCategory] = useState('General');

  return (
    <div className="space-y-4">
      <div>
        <label className="text-gray-400 text-xs mb-1 block">Comment Text</label>
        <textarea value={text} onChange={e => setText(e.target.value)} rows={3}
          placeholder="Great article! Really helpful information..."
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none resize-none focus:border-yellow-500" />
      </div>
      <div>
        <label className="text-gray-400 text-xs mb-1 block">Category</label>
        <select value={category} onChange={e => setCategory(e.target.value)}
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none">
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div className="flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2 text-gray-400 text-sm hover:text-white">Cancel</button>
        <button onClick={() => { if (text.trim()) { onAdd(text.trim(), category); onClose(); } }}
          disabled={!text.trim()}
          className="px-4 py-2 bg-yellow-600 text-white text-sm rounded-lg hover:bg-yellow-500 disabled:opacity-50">
          Add
        </button>
      </div>
    </div>
  );
}
