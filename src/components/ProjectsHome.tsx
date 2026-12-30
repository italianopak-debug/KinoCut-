import React, { useEffect, useState } from 'react';
import {
  Plus,
  MoreVertical,
  Film,
  Pencil,
  Copy,
  Trash2,
  FolderOpen,
  X,
  Search,
  Sparkles,
} from 'lucide-react';
import { getTotalDuration } from '../lib/renderer';
import { getProjectThumbnail } from '../lib/storage';
import { formatMMSS } from '../lib/time';
import { PWAInstallButton } from './PWAInstallButton';
import type { ProjectState } from '../types/editor';

interface ProjectsHomeProps {
  projects: ProjectState[];
  activeProjectId: string | null;
  onOpenProject: (project: ProjectState) => void;
  onCreateProject: () => void;
  onCreateDemoProject: () => void;
  onRenameProject: (projectId: string, newName: string) => void;
  onCopyProject: (project: ProjectState) => void;
  onDeleteProject: (projectId: string) => void;
}

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - (timestamp || Date.now())) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  return `${days}d ago`;
}

const ProjectThumb: React.FC<{ project: ProjectState }> = ({ project }) => {
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let createdBlobUrl: string | null = null;

    (async () => {
      const url = await getProjectThumbnail(project);
      if (!alive) {
        if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
        return;
      }
      if (url && url.startsWith('blob:')) createdBlobUrl = url;
      setThumbUrl(url);
    })();

    return () => {
      alive = false;
      if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
    };
  }, [project]);

  if (thumbUrl) {
    return (
      <img
        src={thumbUrl}
        alt={project.name}
        className="w-full h-full object-cover"
      />
    );
  }

  return (
    <div className="w-full h-full flex items-center justify-center bg-[#1A1E28] text-white/30">
      <Film className="w-6 h-6" />
    </div>
  );
};

export const ProjectsHome: React.FC<ProjectsHomeProps> = ({
  projects,
  activeProjectId,
  onOpenProject,
  onCreateProject,
  onCreateDemoProject,
  onRenameProject,
  onCopyProject,
  onDeleteProject,
}) => {
  const [query, setQuery] = useState('');
  const [menuProject, setMenuProject] = useState<ProjectState | null>(null);
  const [renameTarget, setRenameTarget] = useState<ProjectState | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ProjectState | null>(null);

  const filtered = query.trim()
    ? projects.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()))
    : projects;

  const openRename = (proj: ProjectState) => {
    setMenuProject(null);
    setRenameTarget(proj);
    setRenameValue(proj.name);
  };

  const commitRename = () => {
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (trimmed) {
      onRenameProject(renameTarget.id, trimmed);
    }
    setRenameTarget(null);
  };

  const openDelete = (proj: ProjectState) => {
    setMenuProject(null);
    setDeleteTarget(proj);
  };

  const commitDelete = () => {
    if (!deleteTarget) return;
    onDeleteProject(deleteTarget.id);
    setDeleteTarget(null);
  };

  return (
    <div className="h-dvh w-full flex flex-col bg-[#090A0D] text-[#F4F5F7] overflow-hidden">
      {/* Safe Top Bar */}
      <header className="shrink-0 header-safe pb-3 lg:h-14 lg:pb-0 border-b border-white/8 bg-[#0E1016] flex items-center justify-between gap-4">
        <div className="min-w-0 leading-tight">
          <span className="block text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap truncate">
            R.H.N Reels Pro 11
          </span>
          <span className="block text-[10px] sm:text-[11px] font-medium text-amber-400/90 truncate">
            by rohaanrhn@gmail.com
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
        </div>
      </header>

      {/* Scrollable Projects Workspace */}
      <main className="flex-1 min-h-0 overflow-y-auto studio-scroll">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 pb-20">
          {/* CapCut-style Primary New Project Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3">
            <button
              onClick={onCreateProject}
              className="min-h-[96px] sm:min-h-[112px] rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-[#090A0D] px-6 py-5 flex items-center justify-center gap-3 shadow-lg transition-all cursor-pointer"
            >
              <div className="w-11 h-11 rounded-xl bg-[#090A0D]/15 flex items-center justify-center shrink-0">
                <Plus className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div className="text-left">
                <div className="text-base sm:text-lg font-bold leading-tight">New Project</div>
                <div className="text-xs text-[#090A0D]/75 font-medium mt-0.5">
                  Auto-duration slideshow · Random Pan &amp; Zoom · 4K
                </div>
              </div>
            </button>

            <button
              onClick={onCreateDemoProject}
              className="min-h-[56px] sm:min-h-[112px] px-5 rounded-2xl bg-[#14171F] hover:bg-[#1B1F29] border border-white/10 text-white flex sm:flex-col items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-semibold">Demo Pack</span>
            </button>
          </div>

          {/* Projects Section Header + Optional Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-baseline gap-2">
              <h1 className="text-base font-semibold text-white">Projects</h1>
              <span className="text-xs font-mono-tabular text-white/45">
                {projects.length} {projects.length === 1 ? 'saved' : 'saved'}
              </span>
            </div>

            {projects.length > 2 && (
              <div className="relative w-full sm:w-60">
                <Search className="w-4 h-4 text-white/35 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search projects…"
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-lg bg-[#14171F] border border-white/10 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-amber-400"
                />
              </div>
            )}
          </div>

          {/* Projects List / Grid */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/12 bg-[#111319] px-6 py-12 text-center space-y-3">
              <FolderOpen className="w-8 h-8 text-white/25 mx-auto" />
              <p className="text-sm text-white/65">
                {query.trim() ? 'No matching projects found.' : 'No saved projects yet.'}
              </p>
              {!query.trim() && (
                <button
                  onClick={onCreateProject}
                  className="min-h-[44px] px-5 rounded-xl bg-white/10 hover:bg-white/16 text-xs font-semibold text-white"
                >
                  Create your first project
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtered.map((proj) => {
                const dur = getTotalDuration(proj.clips);
                const isCurrent = proj.id === activeProjectId;
                return (
                  <div
                    key={proj.id}
                    className={`group flex sm:flex-col rounded-xl bg-[#12141A] border overflow-hidden transition-colors ${
                      isCurrent
                        ? 'border-amber-500/50'
                        : 'border-white/8 hover:border-white/20'
                    }`}
                  >
                    {/* Thumbnail Area */}
                    <button
                      onClick={() => onOpenProject(proj)}
                      className="w-28 h-24 sm:w-full sm:h-40 shrink-0 relative overflow-hidden bg-black cursor-pointer text-left"
                    >
                      <ProjectThumb project={proj} />
                      <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/85 to-transparent pointer-events-none" />
                      <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-mono-tabular text-white/95 pointer-events-none">
                        <span>{formatMMSS(dur)}</span>
                        <span>{proj.aspectRatio}</span>
                      </div>
                    </button>

                    {/* Details + Menu Button */}
                    <div className="flex-1 min-w-0 p-3 flex items-center sm:items-start justify-between gap-2">
                      <button
                        onClick={() => onOpenProject(proj)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="text-sm font-semibold text-white truncate">
                          {proj.name || 'Untitled Project'}
                        </div>
                        <div className="text-[11px] text-white/45 font-mono-tabular mt-1 flex items-center gap-1.5 flex-wrap">
                          <span>{proj.clips.length} clips</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeTime(proj.updatedAt)}</span>
                        </div>
                      </button>

                      <button
                        onClick={() => setMenuProject(proj)}
                        aria-label={`Project options for ${proj.name}`}
                        className="min-w-[44px] min-h-[44px] -mr-2 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 active:bg-white/15 shrink-0 transition-colors"
                      >
                        <MoreVertical className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Action Sheet Menu (CapCut-style bottom sheet on mobile, centered modal on desktop) */}
      {menuProject && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-[2px]"
          onClick={() => setMenuProject(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#14171F] border-t sm:border border-white/12 shadow-2xl overflow-hidden animate-sheet-up pb-safe"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/8">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  {menuProject.name || 'Untitled Project'}
                </div>
                <div className="text-[11px] text-white/45 font-mono-tabular mt-0.5">
                  {formatMMSS(getTotalDuration(menuProject.clips))} · {menuProject.clips.length} clips · {menuProject.aspectRatio}
                </div>
              </div>
              <button
                onClick={() => setMenuProject(null)}
                aria-label="Close menu"
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-lg flex items-center justify-center text-white/60 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-2 space-y-0.5">
              <button
                onClick={() => {
                  const p = menuProject;
                  setMenuProject(null);
                  onOpenProject(p);
                }}
                className="w-full min-h-[50px] px-4 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white hover:bg-white/8 active:bg-white/12 transition-colors"
              >
                <Film className="w-4 h-4 text-amber-400" />
                <span>Edit Project</span>
              </button>

              <button
                onClick={() => openRename(menuProject)}
                className="w-full min-h-[50px] px-4 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white hover:bg-white/8 active:bg-white/12 transition-colors"
              >
                <Pencil className="w-4 h-4 text-white/70" />
                <span>Rename</span>
              </button>

              <button
                onClick={() => {
                  const p = menuProject;
                  setMenuProject(null);
                  onCopyProject(p);
                }}
                className="w-full min-h-[50px] px-4 rounded-xl flex items-center gap-3.5 text-sm font-medium text-white hover:bg-white/8 active:bg-white/12 transition-colors"
              >
                <Copy className="w-4 h-4 text-white/70" />
                <span>Copy / Duplicate</span>
              </button>

              <button
                onClick={() => openDelete(menuProject)}
                className="w-full min-h-[50px] px-4 rounded-xl flex items-center gap-3.5 text-sm font-medium text-red-400 hover:bg-red-500/10 active:bg-red-500/15 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setRenameTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#14171F] border border-white/12 p-5 shadow-2xl space-y-4"
          >
            <h2 className="text-base font-semibold text-white">Rename Project</h2>
            <input
              type="text"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename();
              }}
              placeholder="Enter project name"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D0F14] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setRenameTarget(null)}
                className="min-h-[44px] rounded-xl bg-white/8 hover:bg-white/14 text-sm font-medium text-white"
              >
                Cancel
              </button>
              <button
                onClick={commitRename}
                className="min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-sm font-semibold text-[#090A0D]"
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#14171F] border border-white/12 p-5 shadow-2xl space-y-4"
          >
            <h2 className="text-base font-semibold text-white">Delete Project?</h2>
            <p className="text-sm text-white/65 leading-relaxed">
              <strong className="text-white">{deleteTarget.name || 'Untitled Project'}</strong> will be permanently removed from this device.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] rounded-xl bg-white/8 hover:bg-white/14 text-sm font-medium text-white"
              >
                Cancel
              </button>
              <button
                onClick={commitDelete}
                className="min-h-[44px] rounded-xl bg-red-500 hover:bg-red-400 text-sm font-semibold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
