import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import clsx from 'clsx';
import {
  ArrowUp,
  CheckSquare,
  Eye,
  EyeOff,
  File as FileIcon,
  FilePlus2,
  Folder,
  FolderOpen,
  ListFilter,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../store';
import type { BrowseEntry } from '../types';
import { Empty, Spinner } from './ui';
import { formatBytes, formatTime } from '../lib/format';

export function FileBrowser() {
  const browse = useStore((s) => s.browse);
  const browsing = useStore((s) => s.browsing);
  const navigate = useStore((s) => s.navigate);
  const addEntries = useStore((s) => s.addEntries);
  const queue = useStore((s) => s.queue);
  const removeFromQueue = useStore((s) => s.removeFromQueue);
  const removeEntries = useStore((s) => s.removeEntries);
  const clearQueue = useStore((s) => s.clearQueue);
  const [showHidden, setShowHidden] = useState(false);
  const [tab, setTab] = useState<'browse' | 'queue'>('browse');

  // Shift 连选的锚点：记录上一次点过的行在「当前可见列表」里的下标
  const anchorRef = useRef<number | null>(null);

  const queued = useMemo(() => new Set(queue.map((q) => q.path)), [queue]);
  const entries = (browse?.entries ?? []).filter((e) => showHidden || !e.hidden);
  const filesInDir = entries.filter((e) => !e.dir);
  const allQueued = filesInDir.length > 0 && filesInDir.every((e) => queued.has(e.path));

  // 换目录或切换「显示隐藏文件」后，列表下标失效，锚点要清掉
  useEffect(() => {
    anchorRef.current = null;
  }, [browse?.path, showHidden]);

  const toggleOne = (path: string) => {
    if (queued.has(path)) removeFromQueue(path);
    else {
      const target = entries.find((e) => e.path === path);
      if (target) addEntries([target]);
    }
  };

  const handleFileClick = (entry: BrowseEntry, index: number, ev: MouseEvent) => {
    // Shift：把锚点到当前行之间（含两端）的文件整段勾上/取消
    if (ev.shiftKey && anchorRef.current !== null && anchorRef.current !== index) {
      ev.preventDefault();
      const anchor = anchorRef.current;
      const [from, to] = anchor < index ? [anchor, index] : [index, anchor];
      const range = entries
        .slice(from, to + 1)
        .filter((x) => !x.dir)
        .map((x) => x.path);
      if (range.length > 0) {
        if (queued.has(entry.path)) removeEntries(range);
        else addEntries(entries.slice(from, to + 1).filter((x) => !x.dir));
      }
      return;
    }
    // 普通点击 / Ctrl(⌘) 点击：单个切换
    toggleOne(entry.path);
    anchorRef.current = index;
  };

  const currentPathInQueue = browse
    ? queue.filter((q) => q.path.toLowerCase().startsWith((browse.path + '/').toLowerCase()))
    : [];

  return (
    <section className="panel flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* tabs */}
      <div className="flex flex-none items-center gap-1 border-b px-2 pt-2" style={{ borderColor: 'var(--border)' }}>
        <button
          className={clsx('btn btn-ghost btn-sm', tab === 'browse' && '!bg-[var(--panel-2)] !text-[var(--text)]')}
          onClick={() => setTab('browse')}
        >
          <FolderOpen size={14} /> 浏览
        </button>
        <button
          className={clsx('btn btn-ghost btn-sm', tab === 'queue' && '!bg-[var(--panel-2)] !text-[var(--text)]')}
          onClick={() => setTab('queue')}
        >
          <ListFilter size={14} /> 待处理
          {queue.length > 0 && (
            <span className="chip chip-accent !px-1.5 !py-0 !text-[10px]">{queue.length}</span>
          )}
        </button>
        <div className="flex-1" />
        {tab === 'browse' && (
          <button
            className="icon-btn"
            title={showHidden ? '隐藏隐藏文件' : '显示隐藏文件'}
            onClick={() => setShowHidden((v) => !v)}
          >
            {showHidden ? <Eye size={14} /> : <EyeOff size={14} />}
          </button>
        )}
      </div>

      {tab === 'browse' ? (
        <>
          <div className="flex flex-none items-center gap-1.5 border-b px-2.5 py-2" style={{ borderColor: 'var(--border)' }}>
            <button
              className="icon-btn"
              disabled={!browse?.parent}
              title="上一级"
              onClick={() => browse?.parent && navigate(browse.parent)}
            >
              <ArrowUp size={15} />
            </button>
            <div className="mono min-w-0 flex-1 truncate" title={browse?.path}>
              {browse?.display ?? '—'}
            </div>
            <button
              className="btn btn-sm"
              disabled={filesInDir.length === 0}
              title={allQueued ? '把当前目录下的所有文件移出列表' : '把当前目录下的所有文件加入列表'}
              onClick={() => {
                if (allQueued) removeEntries(filesInDir.map((f) => f.path));
                else addEntries(filesInDir);
                anchorRef.current = null;
              }}
            >
              {allQueued ? <X size={13} /> : <FilePlus2 size={13} />} {allQueued ? '全部移除' : '全部添加'}
            </button>
          </div>

          <div className="scroll-area min-h-0 flex-1">
            {browsing && !browse ? (
              <div className="flex h-full items-center justify-center">
                <Spinner size={18} />
              </div>
            ) : entries.length === 0 ? (
              <Empty icon={<Folder size={26} />} title="这个目录是空的" hint="上传或放入文件后再回来看看。" />
            ) : (
              <ul className="p-1.5">
                {entries.map((e, i) => {
                  const inQueue = queued.has(e.path);
                  return (
                    <li key={e.path}>
                      <div
                        className={clsx(
                          'row-hover group flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 py-1.5',
                          inQueue && 'bg-[var(--accent-soft)]',
                        )}
                        title={
                          e.dir
                            ? e.name
                            : `${e.name}\n点击：加入 / 移出列表\nShift+点击：从上次点击的位置整段勾选或取消`
                        }
                        onMouseDown={(ev) => {
                          if (ev.shiftKey) ev.preventDefault();
                        }}
                        onClick={(ev) => (e.dir ? navigate(e.path) : handleFileClick(e, i, ev))}
                      >
                        <span className="flex-none" style={{ color: e.dir ? 'var(--accent)' : 'var(--muted)' }}>
                          {e.dir ? <Folder size={16} /> : <FileIcon size={15} />}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13px]">{e.name}</span>
                        {!e.dir && (
                          <span className="muted mono flex-none text-[11px]">{formatBytes(e.size)}</span>
                        )}
                        {!e.dir &&
                          (inQueue ? (
                            <CheckSquare size={14} style={{ color: 'var(--accent)' }} className="flex-none" />
                          ) : (
                            <Square
                              size={14}
                              className="flex-none opacity-0 transition-opacity group-hover:opacity-40"
                            />
                          ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-none items-center justify-between border-b px-2.5 py-2" style={{ borderColor: 'var(--border)' }}>
            <span className="muted text-xs">
              共 {queue.length} 个文件
              {currentPathInQueue.length > 0 && ` · 当前目录 ${currentPathInQueue.length} 个`}
            </span>
            <button className="btn btn-sm btn-danger" disabled={queue.length === 0} onClick={clearQueue}>
              <Trash2 size={13} /> 清空
            </button>
          </div>
          <div className="scroll-area min-h-0 flex-1">
            {queue.length === 0 ? (
              <Empty
                icon={<FilePlus2 size={26} />}
                title="还没有待处理的文件"
                hint="在「浏览」里点击文件或目录里的「全部添加」把它们加进来。"
              />
            ) : (
              <ul className="p-1.5">
                {queue.map((q) => (
                  <li key={q.path}>
                    <div className="row-hover group flex items-center gap-2 rounded-lg px-2.5 py-1.5">
                      <FileIcon size={15} className="muted flex-none" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px]" title={q.path}>
                          {q.name}
                        </div>
                        <div className="muted truncate text-[11px]">
                          {formatBytes(q.size)} · {formatTime(Date.now())}
                        </div>
                      </div>
                      <button className="icon-btn h-6 w-6 opacity-0 group-hover:opacity-100" onClick={() => removeFromQueue(q.path)}>
                        <X size={13} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
