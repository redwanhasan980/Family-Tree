'use client';

import { ChartColumnIcon, DownloadIcon, Settings2Icon, TriangleAlertIcon } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { Skeleton } from '@/components/ui/skeleton';
import { useSession } from '@/features/auth/SessionProvider';
import { GuestUpgradePrompt } from '@/features/auth/UpgradePrompt';
import { useTreeGrowth } from '@/features/milestones/useTreeGrowth';
import { isWelcome, welcomeDone } from '@/features/onboarding/progress';
import { ViewTips } from '@/features/onboarding/ViewTips';
import { AddRelativeFlows } from '@/features/person/AddRelativeFlows';
import { DeletePersonFlow } from '@/features/person/DeletePersonDialog';
import { Link } from '@/i18n/navigation';
import { APP_NAME } from '@/lib/brand';
import { hasUser } from '@/lib/domain/auth/session';
import type { ID, ViewKind } from '@/lib/domain/types';
import { enabledViews } from '@/lib/features';
import { whenIdle } from '@/lib/idle';
import { useTree } from '@/stores/treeStore';
import { uiStore, useUi } from '@/stores/uiStore';

import { EditorProvider } from '../EditorProvider';
import { useEditorShortcuts } from '../useEditorShortcuts';
import { useLeaveWarning, useTreeSession } from '../useTreeSession';
import { DetailsContainer } from './DetailsContainer';
import { EditorHeader } from './EditorHeader';
import { EmptyTree } from './EmptyTree';
import { SearchDialog } from './SearchDialog';
import { SelectionBar } from './SelectionBar';
import { StatisticsList } from './Statistics';
import { TreeSettingsDialog } from './TreeSettingsDialog';
import { editorSearch, readEditorParams } from './urlState';
import { BottomNav } from './ViewNav';
import { ViewPlaceholder } from './ViewPlaceholder';
import { PRIMARY_VIEWS, VIEW_ICONS } from './views';

/**
 * Arriving from the first-run wizard (ONB-02): once the tree's first person is here, open
 * "Add children" for them, then the tips. Returns whether this is that visit.
 */
function useWelcome(treeId: ID): boolean {
  const [welcome] = useState(() => isWelcome(treeId));
  const rootId = useTree((s) => s.tree?.rootPersonId ?? null);
  const hasRoot = useTree((s) => (rootId ? s.persons.has(rootId) : false));

  useEffect(() => {
    if (!welcome || !rootId || !hasRoot || !isWelcome(treeId)) return;
    welcomeDone();
    uiStore.getState().select(rootId);
    uiStore.getState().startAdd({ personId: rootId, kind: 'child', welcome: true });
  }, [welcome, treeId, rootId, hasRoot]);

  return welcome;
}

// Loaded only when someone exports: it brings jsPDF and html-to-image (NFR-PERF-05).
const ExportDialog = dynamic(() => import('@/features/export/ExportDialog'), { ssr: false });

// Each view is its own chunk, so a tree opens with only the view it shows (NFR-PERF-05,
// DESIGN §25). `useViewPreload` starts the download while the tree's data loads.
const VIEW_LOADERS = {
  tree: () => import('@/features/views/tree/TreeView').then((m) => m.TreeView),
  list: () => import('@/features/views/list/ListView').then((m) => m.ListView),
  circle: () => import('@/features/views/circle/CircleView').then((m) => m.CircleView),
  family: () => import('@/features/views/family/FamilyCardView').then((m) => m.FamilyCardView),
};

const viewLoading = () => (
  <Skeleton
    data-loading="view"
    className="mx-auto mt-6 h-40 w-[calc(100%-2rem)] max-w-2xl rounded-2xl"
  />
);
const TreeView = dynamic(VIEW_LOADERS.tree, { ssr: false, loading: viewLoading });
const ListView = dynamic(VIEW_LOADERS.list, { ssr: false, loading: viewLoading });
const CircleView = dynamic(VIEW_LOADERS.circle, { ssr: false, loading: viewLoading });
const FamilyCardView = dynamic(VIEW_LOADERS.family, { ssr: false, loading: viewLoading });

/**
 * Starts loading the current view's code right away, before the tree's data arrives. The other
 * views follow once the tree is on screen and the browser is idle, so they don't compete with
 * the tree's data on a slow connection and switching views later doesn't wait for a download.
 */
function useViewPreload(): void {
  const view = useUi((s) => s.view);
  const shown = useTree((s) => s.persons.size > 0);
  useEffect(() => {
    if (view in VIEW_LOADERS) void VIEW_LOADERS[view as keyof typeof VIEW_LOADERS]();
  }, [view]);
  useEffect(() => {
    if (!shown) return;
    return whenIdle(() => Object.values(VIEW_LOADERS).forEach((load) => void load()), 5000);
  }, [shown]);
}

/** Opens the UI state for this tree once its settings are known, and mirrors it in the URL. */
function useEditorUrlState(treeId: ID, defaultView: ViewKind | undefined): void {
  const opened = useUi((s) => s.treeId === treeId);
  const view = useUi((s) => s.view);
  const focusId = useUi((s) => s.focusId);
  const familyId = useUi((s) => s.familyId);

  useEffect(() => {
    if (!defaultView || uiStore.getState().treeId === treeId) return;
    const allowed = enabledViews();
    uiStore
      .getState()
      .openTree(treeId, defaultView, readEditorParams(window.location.search, allowed));
  }, [treeId, defaultView]);

  useEffect(() => () => uiStore.getState().closeTree(), [treeId]);

  // Back and Forward (the Family card pushes a history entry per family, FC-02): follow
  // the URL's view, focus and family.
  useEffect(() => {
    const onPop = () => {
      const {
        view: next,
        focusId: focus = null,
        familyId: family = null,
      } = readEditorParams(window.location.search, enabledViews());
      const ui = uiStore.getState();
      if (next && next !== ui.view) ui.setView(next);
      if (focus !== ui.focusId) ui.focus(focus);
      if (next === 'family' && family !== uiStore.getState().familyId) ui.openFamily(family);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (!opened) return;
    const search = editorSearch(window.location.search, view, focusId, familyId);
    if (search !== window.location.search) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${search}`);
    }
  }, [opened, view, focusId, familyId]);
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-16 text-center">
      {children}
    </div>
  );
}

function EditorSkeleton() {
  const t = useTranslations('editor');
  return (
    <div aria-busy="true" className="flex h-dvh flex-col">
      <span className="sr-only">{t('loading')}</span>
      <div className="flex h-14 items-center gap-3 border-b px-4">
        <Skeleton className="h-8 w-48" />
      </div>
      <div className="flex-1 p-6">
        <Skeleton className="mx-auto h-40 w-full max-w-2xl rounded-2xl" />
      </div>
    </div>
  );
}

/** The "More" sheet on phones: staged views when enabled, settings and statistics. */
function MoreSheet({
  open,
  onOpenChange,
  onSettings,
  onStatistics,
  onExport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSettings: () => void;
  onStatistics: () => void;
  onExport: () => void;
}) {
  const t = useTranslations();
  const extra = enabledViews().filter((view) => !PRIMARY_VIEWS.includes(view));
  const item = 'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-accent';
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle>{t('editor.more')}</DrawerTitle>
          <DrawerDescription className="sr-only">{t('editor.menu')}</DrawerDescription>
        </DrawerHeader>
        <div className="space-y-1 px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {extra.map((view) => {
            const Icon = VIEW_ICONS[view];
            return (
              <button
                key={view}
                type="button"
                className={item}
                onClick={() => {
                  uiStore.getState().setView(view);
                  onOpenChange(false);
                }}
              >
                <Icon className="size-5" aria-hidden /> {t(`views.name.${view}`)}
              </button>
            );
          })}
          <button type="button" className={item} onClick={onSettings}>
            <Settings2Icon className="size-5" aria-hidden /> {t('treeSettings.title')}
          </button>
          <button type="button" className={item} onClick={onStatistics}>
            <ChartColumnIcon className="size-5" aria-hidden /> {t('statistics.title')}
          </button>
          <button type="button" className={item} onClick={onExport}>
            <DownloadIcon className="size-5" aria-hidden /> {t('export.menu')}
          </button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function Shortcuts() {
  useEditorShortcuts();
  return null;
}

/** The view area: the empty-tree start, or the current view. */
function ViewArea() {
  const view = useUi((s) => s.view);
  const count = useTree((s) => s.persons.size);
  const expected = useTree((s) => s.tree?.personCount ?? 0);
  if (count === 0 && expected === 0) return <EmptyTree />;
  if (count === 0) return viewLoading();
  if (view === 'tree') return <TreeView />;
  if (view === 'list') return <ListView />;
  if (view === 'circle') return <CircleView />;
  if (view === 'family') return <FamilyCardView />;
  return <ViewPlaceholder view={view} />;
}

/**
 * The editor frame for one tree (P3-03): header, the current view, the details panel and,
 * on phones, the bottom bar. Views themselves arrive in P4 (Tree) and P6 (the others).
 */
export function EditorShell({ treeId }: { treeId: ID }) {
  const t = useTranslations();
  const { session } = useSession();
  const { status, errorCode } = useTreeSession(treeId);
  const tree = useTree((s) => s.tree);
  const [panel, setPanel] = useState<'settings' | 'statistics' | 'more' | 'export' | null>(null);
  useEditorUrlState(treeId, tree?.settings.defaultView);
  useViewPreload();
  useLeaveWarning();
  const welcome = useWelcome(treeId);
  const grown = useTreeGrowth(treeId);

  const name = tree?.name;
  useEffect(() => {
    if (name) document.title = `${name} · ${APP_NAME}`;
  }, [name]);

  if (!hasUser(session)) return null;
  const unavailable = status === 'missing' || errorCode === 'permission-denied';
  if (unavailable || (status === 'error' && !tree)) {
    return (
      <Centered>
        <TriangleAlertIcon className="size-8 text-muted-foreground" aria-hidden />
        <h1 className="text-xl font-semibold">
          {t(unavailable ? 'editor.missingTitle' : 'editor.errorTitle')}
        </h1>
        <p className="text-muted-foreground">
          {t(unavailable ? 'editor.missingBody' : 'editor.errorBody')}
        </p>
        <div className="flex gap-2">
          {!unavailable && (
            <Button variant="outline" onClick={() => window.location.reload()}>
              {t('common.retry')}
            </Button>
          )}
          <Button asChild>
            <Link href="/trees">{t('editor.allTrees')}</Link>
          </Button>
        </div>
      </Centered>
    );
  }
  if (!tree) return <EditorSkeleton />;

  const open = (next: typeof panel) => setPanel(next);
  const close = (isOpen: boolean) => {
    if (!isOpen) setPanel(null);
  };

  return (
    <EditorProvider actorId={session.user.uid}>
      <div className="flex h-dvh flex-col">
        <EditorHeader
          tree={tree}
          uid={session.user.uid}
          onSettings={() => open('settings')}
          onStatistics={() => open('statistics')}
          onExport={() => open('export')}
        />
        <div className="flex min-h-0 flex-1">
          <div className="relative flex min-w-0 flex-1">
            <main id="main" className="min-w-0 flex-1 overflow-y-auto">
              <ViewArea />
            </main>
            <div className="pointer-events-none absolute inset-x-3 top-3 *:pointer-events-auto sm:inset-x-auto sm:top-auto sm:right-4 sm:bottom-4 sm:w-96">
              <ViewTips tour={welcome} otherwise={<GuestUpgradePrompt grown={grown} />} />
            </div>
          </div>
          <DetailsContainer />
        </div>
        <SelectionBar className="lg:hidden" />
        <BottomNav className="lg:hidden" onMore={() => open('more')} />
      </div>

      <Shortcuts />
      <AddRelativeFlows />
      <DeletePersonFlow />
      <SearchDialog />
      <TreeSettingsDialog tree={tree} open={panel === 'settings'} onOpenChange={close} />
      <MoreSheet
        open={panel === 'more'}
        onOpenChange={close}
        onSettings={() => open('settings')}
        onStatistics={() => open('statistics')}
        onExport={() => open('export')}
      />
      {panel === 'export' && <ExportDialog tree={tree} open onOpenChange={close} />}
      <Drawer open={panel === 'statistics'} onOpenChange={close}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{t('statistics.title')}</DrawerTitle>
            <DrawerDescription className="sr-only">{tree.name}</DrawerDescription>
          </DrawerHeader>
          <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <StatisticsList />
          </div>
        </DrawerContent>
      </Drawer>
    </EditorProvider>
  );
}
